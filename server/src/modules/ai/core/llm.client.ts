import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '../../../core/config/config.service.js';
import { redactPii } from '../../../common/utils/ai-safety.js';

/** Gọi mô hình ngôn ngữ (cấu hình, timeout, lỗi) và tách JSON khỏi câu trả lời. */
@Injectable()
export class LlmClient {
  private readonly logger = new Logger(LlmClient.name);
  private warnedMissingKey = false;

  constructor(private readonly configService: ConfigService) {}

  /** CKey only: one outbound attempt, no paid provider fallback or retry. */
  async queryLlm(
    systemPrompt: string,
    userPrompt: string,
    _legacyEngine?: 'ckey' | 'groq' | 'openai' | 'gemini',
    imageBase64?: string,
  ): Promise<{ text: string; model: string }> {
    const vision = !!imageBase64;
    const key = this.configService.get(
      vision ? 'CKEY_VISION_API_KEY' : 'CKEY_TEXT_API_KEY',
    );
    const base = this.configService.get(
      vision ? 'CKEY_VISION_BASE_URL' : 'CKEY_TEXT_BASE_URL',
    );
    const model = this.configService.get(
      vision ? 'CKEY_VISION_MODEL' : 'CKEY_TEXT_MODEL',
    );
    const timeout = this.configService.get(
      vision ? 'CKEY_VISION_TIMEOUT_MS' : 'CKEY_TEXT_TIMEOUT_MS',
    );
    const unavailable = { text: '', model: 'heuristic-engine-v1' };
    if (!key?.trim()) {
      if (!this.warnedMissingKey) {
        this.warnedMissingKey = true;
        this.logger.warn(
          `Thiếu ${vision ? 'CKEY_VISION_API_KEY' : 'CKEY_TEXT_API_KEY'} trong .env: các tính năng AI đang dùng luật dự phòng`,
        );
      }
      return unavailable;
    }
    if (vision && !this.configService.get('CKEY_VISION_VERIFIED'))
      return unavailable;
    try {
      const endpoint = new URL(base);
      if (
        endpoint.protocol !== 'https:' &&
        this.configService.get('NODE_ENV') !== 'test'
      )
        return unavailable;
      // Che email, số điện thoại trước khi gửi ra dịch vụ AI bên ngoài
      const safePrompt = redactPii(userPrompt);
      let content: string | Array<Record<string, unknown>> = safePrompt;
      if (imageBase64) {
        const imageUrl = imageBase64.startsWith('data:')
          ? imageBase64
          : 'data:image/jpeg;base64,' + imageBase64;
        const match =
          /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
            imageUrl,
          );
        if (!match || Buffer.from(match[2], 'base64').length > 5 * 1024 * 1024)
          return unavailable;
        content = [
          { type: 'text', text: safePrompt },
          { type: 'image_url', image_url: { url: imageUrl } },
        ];
      }
      const response = await fetch(
        endpoint.toString().replace(/\/$/, '') + '/chat/completions',
        {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(timeout),
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + key,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content },
            ],
          }),
        },
      );
      if (!response.ok) {
        const detail = (await response.text().catch(() => '')).slice(0, 200);
        this.logger.warn(
          'CKey request failed (' + model + '): HTTP ' + response.status + '; no retry ' + detail,
        );
        return unavailable;
      }
      const data = (await response.json()) as {
        choices?: { message?: { content?: unknown } }[];
      };
      const text = data.choices?.[0]?.message?.content;
      if (typeof text !== 'string' || !text.trim()) return unavailable;
      return { text, model: 'ckey/' + model };
    } catch {
      this.logger.warn('CKey unavailable or timed out; no retry');
      return unavailable;
    }
  }

  /**
   * Gọi mô hình văn bản cho module khác (trợ lý người bán…): một lần, không thử lại.
   * Trả text rỗng khi AI không khả dụng để nơi gọi dùng câu trả lời dự phòng.
   */
  complete(systemPrompt: string, userPrompt: string) {
    return this.queryLlm(systemPrompt, userPrompt);
  }

  /**
   * Helper parse JSON from LLM output (handles markdown code blocks and raw text)
   */
  extractJson(text: string): any {
    if (!text) return null;
    try {
      const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      const jsonString = match ? match[1] : text;
      return JSON.parse(jsonString.trim());
    } catch {
      // Try to find the first '{' and last '}'
      try {
        const first = text.indexOf('{');
        const last = text.lastIndexOf('}');
        if (first !== -1 && last !== -1 && last > first) {
          return JSON.parse(text.slice(first, last + 1));
        }
      } catch (err) {
        this.logger.warn(`JSON extraction failed: ${(err as Error).message}`);
      }
    }
    return null;
  }
}
