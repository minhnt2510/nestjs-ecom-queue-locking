import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { isIP } from 'node:net';
import { ConfigService } from '../../../shared/config/config.service.js';

export class StudioProviderError extends Error {
  constructor(
    public readonly code: string,
    public readonly uncertain: boolean,
    public readonly requestId?: string,
    public readonly billed = false,
    public readonly usage?: Record<string, unknown>,
  ) {
    super(code);
  }
}
const MAX_RESULT = 10 * 1024 * 1024;
export function publicAddress(address: string) {
  if (isIP(address) !== 4) return false; // IPv6 is deliberately denied until a vetted allowlist is available.
  const [a, b] = address.split('.').map(Number);
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) ||
    (a === 203 && b === 0)
  );
}

@Injectable()
export class StudioProvider {
  constructor(private readonly config: ConfigService) {}
  // Kie handles source-image editing only; generation/text remain on CKey.
  async edit(
    prompt: string,
    model: string,
    source: { data: Buffer; mime: string },
  ): Promise<{
    image: Buffer;
    requestId?: string;
    usage?: Record<string, unknown>;
  }> {
    const key = this.config.get('KIE_IMAGE_EDIT_API_KEY')?.trim();
    if (!key) throw new StudioProviderError('KIE_EDIT_NOT_CONFIGURED', false);
    const signal = AbortSignal.timeout(
      this.config.get('KIE_IMAGE_EDIT_TIMEOUT_MS'),
    );
    let submitted = false;
    let requestId: string | undefined;
    let usage: Record<string, unknown> | undefined;
    const call = async (url: string, body?: unknown) => {
      const response = await fetch(url, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        redirect: 'error',
        signal,
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new StudioProviderError(
          `KIE_HTTP_${response.status}`,
          submitted && ![400, 401, 402, 403, 429].includes(response.status),
          requestId,
        );
      }
      return JSON.parse(
        (
          await this.readBody(
            response,
            this.config.get('KIE_IMAGE_EDIT_TIMEOUT_MS'),
          )
        ).toString(),
      );
    };
    try {
      const upload = await call(
        'https://kieai.redpandaai.co/api/file-base64-upload',
        {
          base64Data: `data:${source.mime};base64,${source.data.toString('base64')}`,
          uploadPath: 'images/seller-studio',
          fileName: `source-${randomUUID()}.png`,
        },
      );
      if (upload.code !== 200 || typeof upload.data?.downloadUrl !== 'string')
        throw new StudioProviderError('KIE_UPLOAD_FAILED', false);
      const sourceUrl = new URL(upload.data.downloadUrl);
      if (
        sourceUrl.protocol !== 'https:' ||
        sourceUrl.hostname !== 'tempfile.redpandaai.co' ||
        sourceUrl.username ||
        sourceUrl.password
      )
        throw new StudioProviderError('KIE_INVALID_UPLOAD_URL', false);
      // Exactly one createTask. Never retry a possibly billed submission.
      submitted = true;
      const created = await call('https://api.kie.ai/api/v1/jobs/createTask', {
        model,
        input: {
          prompt,
          input_urls: [sourceUrl.toString()],
          aspect_ratio: '1:1',
          resolution: '1K',
          background: 'opaque',
        },
      });
      if (created.code !== 200) {
        throw new StudioProviderError(
          `KIE_API_${Number(created.code) || 'INVALID'}`,
          ![400, 401, 402, 403, 429].includes(created.code),
        );
      }
      if (
        typeof created.data?.taskId !== 'string' ||
        !/^[a-zA-Z0-9_-]{1,200}$/.test(created.data.taskId)
      )
        throw new StudioProviderError('KIE_INVALID_TASK', true);
      requestId = created.data.taskId;
      while (!signal.aborted) {
        const record = await call(
          `https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(requestId!)}`,
        );
        if (record.code !== 200 || !record.data)
          throw new StudioProviderError('KIE_STATUS_FAILED', true, requestId);
        const data = record.data;
        usage = {
          creditsConsumed: data.creditsConsumed,
          costTime: data.costTime,
        };
        if (data.state === 'success') {
          const urls = JSON.parse(data.resultJson).resultUrls;
          if (
            !Array.isArray(urls) ||
            urls.length !== 1 ||
            typeof urls[0] !== 'string'
          )
            throw new StudioProviderError(
              'KIE_INVALID_RESULT',
              true,
              requestId,
            );
          const image = await this.downloadEditResult(
            urls[0],
            requestId!,
            usage,
          );
          return { image, requestId, usage };
        }
        if (data.state === 'fail' || data.state === 'failed')
          throw new StudioProviderError(
            'KIE_TASK_FAILED',
            false,
            requestId,
            Number(data.creditsConsumed) > 0,
            usage,
          );
        await new Promise<void>((resolve) => setTimeout(resolve, 3000));
      }
      throw new StudioProviderError('KIE_TIMEOUT', true, requestId);
    } catch (error) {
      if (error instanceof StudioProviderError) throw error;
      throw new StudioProviderError(
        'KIE_NETWORK_OR_INVALID_RESULT',
        submitted,
        requestId,
        false,
        usage,
      );
    }
  }
  private async downloadEditResult(
    url: string,
    requestId: string,
    usage?: Record<string, unknown>,
  ) {
    try {
      return await this.download(url, [
        'tempfile.aiquickdraw.com',
        'tempfile.redpandaai.co',
      ]);
    } catch {
      throw new StudioProviderError(
        'KIE_RESULT_DOWNLOAD_FAILED',
        true,
        requestId,
        true,
        usage,
      );
    }
  }
  // Read an existing task only. This path never uploads or creates a paid task.
  async recoverEdit(requestId: string) {
    if (!/^[a-zA-Z0-9_-]{1,200}$/.test(requestId))
      throw new StudioProviderError('KIE_INVALID_TASK', true);
    const key = this.config.get('KIE_IMAGE_EDIT_API_KEY')?.trim();
    if (!key)
      throw new StudioProviderError('KIE_EDIT_NOT_CONFIGURED', true, requestId);
    const response = await fetch(
      `https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(requestId)}`,
      {
        headers: { Authorization: `Bearer ${key}` },
        redirect: 'error',
        signal: AbortSignal.timeout(
          this.config.get('KIE_IMAGE_EDIT_TIMEOUT_MS'),
        ),
      },
    );
    if (!response.ok) {
      await response.body?.cancel();
      throw new StudioProviderError('KIE_STATUS_FAILED', true, requestId);
    }
    const record = JSON.parse((await this.readBody(response)).toString());
    if (record.code !== 200 || record.data?.taskId !== requestId)
      throw new StudioProviderError('KIE_STATUS_FAILED', true, requestId);
    const data = record.data;
    if (data.state !== 'success')
      throw new StudioProviderError(
        data.state === 'fail' || data.state === 'failed'
          ? 'KIE_TASK_FAILED'
          : 'KIE_TASK_PENDING',
        true,
        requestId,
      );
    const urls = JSON.parse(data.resultJson).resultUrls;
    if (
      !Array.isArray(urls) ||
      urls.length !== 1 ||
      typeof urls[0] !== 'string'
    )
      throw new StudioProviderError('KIE_INVALID_RESULT', true, requestId);
    const usage = {
      creditsConsumed: data.creditsConsumed,
      costTime: data.costTime,
    };
    return {
      image: await this.downloadEditResult(urls[0], requestId, usage),
      requestId,
      usage,
    };
  }
  async generate(
    prompt: string,
    model: string,
  ): Promise<{
    image: Buffer;
    requestId?: string;
    usage?: Record<string, unknown>;
  }> {
    const base = new URL(this.config.get('CKEY_IMAGE_BASE_URL'));
    if (base.protocol !== 'https:' && this.config.get('NODE_ENV') !== 'test')
      throw new StudioProviderError('INVALID_PROVIDER_CONFIG', false);
    let response: Response;
    try {
      response = await fetch(
        `${base.toString().replace(/\/$/, '')}/images/generations`,
        {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(this.config.get('CKEY_IMAGE_TIMEOUT_MS')),
          headers: {
            Authorization: `Bearer ${this.config.get('CKEY_IMAGE_API_KEY')}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ model, prompt, n: 1, size: '1024x1024' }),
        },
      );
    } catch {
      throw new StudioProviderError('NETWORK_OR_TIMEOUT', true);
    }
    let requestId = response.headers.get('x-request-id')?.slice(0, 200);
    if (!response.ok) {
      await response.body?.cancel();
      throw new StudioProviderError(
        `PROVIDER_HTTP_${response.status}`,
        ![400, 401, 403, 402, 429].includes(response.status),
        requestId,
      );
    }
    try {
      const raw = await this.readBody(response);
      const parsed = JSON.parse(raw.toString()) as {
        data?: { b64_json?: string; url?: string }[];
        id?: string;
        usage?: Record<string, unknown>;
      };
      if (typeof parsed.id === 'string') requestId = parsed.id.slice(0, 200);
      if (!parsed.data || parsed.data.length !== 1)
        throw new Error('Invalid output');
      const item = parsed.data[0];
      let image: Buffer;
      if (item.b64_json && /^[A-Za-z0-9+/]*={0,2}$/.test(item.b64_json)) {
        image = Buffer.from(item.b64_json, 'base64');
      } else if (item.url) image = await this.download(item.url);
      else throw new Error('Missing image');
      if (!image.length || image.length > MAX_RESULT)
        throw new Error('Image size');
      return {
        image,
        requestId,
        usage: parsed.usage,
      };
    } catch {
      throw new StudioProviderError(
        'INVALID_OR_UNSAFE_RESULT',
        true,
        requestId,
      );
    }
  }
  async text(
    system: string,
    prompt: string,
    vision: boolean,
    model: string,
    image?: Buffer,
  ) {
    const base = new URL(
      this.config.get(vision ? 'CKEY_VISION_BASE_URL' : 'CKEY_TEXT_BASE_URL'),
    );
    if (base.protocol !== 'https:' && this.config.get('NODE_ENV') !== 'test')
      throw new StudioProviderError('INVALID_PROVIDER_CONFIG', false);
    const content = image
      ? [
          { type: 'text', text: prompt },
          {
            type: 'image_url',
            image_url: {
              url: `data:image/jpeg;base64,${image.toString('base64')}`,
            },
          },
        ]
      : prompt;
    const timeout = this.config.get(
      vision ? 'CKEY_VISION_TIMEOUT_MS' : 'CKEY_TEXT_TIMEOUT_MS',
    );
    const signal = AbortSignal.timeout(timeout);
    let response: Response;
    try {
      response = await fetch(
        `${base.toString().replace(/\/$/, '')}/chat/completions`,
        {
          method: 'POST',
          redirect: 'error',
          signal,
          headers: {
            Authorization: `Bearer ${this.config.get(vision ? 'CKEY_VISION_API_KEY' : 'CKEY_TEXT_API_KEY')}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: system },
              { role: 'user', content },
            ],
            max_tokens: 1800,
          }),
        },
      );
    } catch {
      throw new StudioProviderError('NETWORK_OR_TIMEOUT', true);
    }
    const requestId = response.headers.get('x-request-id')?.slice(0, 200);
    if (!response.ok) {
      await response.body?.cancel();
      throw new StudioProviderError(
        `PROVIDER_HTTP_${response.status}`,
        ![400, 401, 402, 403, 429].includes(response.status),
        requestId,
      );
    }
    let usage: Record<string, unknown> | undefined;
    try {
      const raw = await this.readBody(response, timeout);
      if (raw.length > 1024 * 1024) throw new Error('Response too large');
      const data = JSON.parse(raw.toString());
      usage =
        data.usage && typeof data.usage === 'object' ? data.usage : undefined;
      const text = data.choices?.[0]?.message?.content;
      if (
        data.choices?.[0]?.finish_reason !== 'stop' ||
        typeof text !== 'string' ||
        text.length > 20000 ||
        data.choices?.[0]?.message?.tool_calls?.length
      )
        throw new Error('Invalid completion');
      return { result: JSON.parse(text), requestId, usage } as {
        result: unknown;
        requestId?: string;
        usage?: Record<string, unknown>;
      };
    } catch (error) {
      if (
        signal.aborted ||
        (error instanceof Error && error.message === 'Body timeout')
      )
        throw new StudioProviderError('NETWORK_OR_TIMEOUT', true, requestId);
      throw new StudioProviderError(
        'INVALID_JSON_RESULT',
        false,
        requestId,
        true,
        usage,
      );
    }
  }
  private async readBody(
    response: Response,
    timeout = this.config.get('CKEY_IMAGE_TIMEOUT_MS'),
  ) {
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Missing body');
    const chunks: Buffer[] = [];
    let size = 0;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      void reader.cancel();
    }, timeout);
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.length;
        if (size > MAX_RESULT * 1.4) throw new Error('Response too large');
        chunks.push(Buffer.from(part.value));
      }
      if (timedOut) throw new Error('Body timeout');
      return Buffer.concat(chunks);
    } finally {
      clearTimeout(timer);
      await reader.cancel().catch(() => {});
    }
  }
  async download(value: string, outputHosts?: string[]) {
    const url = new URL(value);
    const allowed =
      outputHosts ??
      this.config
        .get('CKEY_IMAGE_OUTPUT_HOSTS')
        .split(',')
        .map((x) => x.trim().toLowerCase())
        .filter(Boolean);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      (url.port && url.port !== '443') ||
      isIP(url.hostname) ||
      !allowed.includes(url.hostname.toLowerCase())
    )
      throw new Error('Host not allowed');
    // This downloader intentionally uses IPv4. Do not reject an otherwise valid
    // CDN merely because DNS also publishes public IPv6 (AAAA) records.
    const addresses = await lookup(url.hostname, { all: true, family: 4 });
    if (!addresses.length || addresses.some((x) => !publicAddress(x.address)))
      throw new Error('Private network denied');
    const chosen = addresses[0];
    return new Promise<Buffer>((resolve, reject) => {
      const req = request(
        url,
        {
          // Pin IPv4 explicitly: Node's automatic dual-stack lookup otherwise
          // requests an address array, incompatible with this single-IP callback.
          family: chosen.family,
          lookup: (_host, _options, callback) =>
            callback(null, chosen.address, chosen.family),
        },
        (res) => {
          if (
            res.statusCode !== 200 ||
            Number(res.headers['content-length'] ?? 0) > MAX_RESULT
          ) {
            res.destroy();
            reject(new Error('Invalid response'));
            return;
          }
          let bytes = 0;
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => {
            bytes += chunk.length;
            if (bytes > MAX_RESULT) {
              res.destroy(new Error('Too large'));
              return;
            }
            chunks.push(chunk);
          });
          res.on('error', reject);
          res.on('end', () => resolve(Buffer.concat(chunks)));
        },
      );
      req.setTimeout(this.config.get('CKEY_IMAGE_TIMEOUT_MS'), () =>
        req.destroy(new Error('Timeout')),
      );
      const deadline = setTimeout(
        () => req.destroy(new Error('Total download timeout')),
        this.config.get('CKEY_IMAGE_TIMEOUT_MS'),
      );
      req.on('close', () => clearTimeout(deadline));
      req.on('error', reject);
      req.end();
    });
  }
}
