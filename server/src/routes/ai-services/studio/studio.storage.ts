import {
  BadRequestException,
  PayloadTooLargeException,
  Injectable,
} from '@nestjs/common';
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  GetObjectCommand,
  GetPublicAccessBlockCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { ConfigService } from '../../../shared/config/config.service.js';

@Injectable()
export class StudioStorage {
  private readonly root = join(process.cwd(), 'private-storage', 'studio');
  private readonly s3: S3Client | undefined;
  private privateBucket?: Promise<void>;
  constructor(private readonly config: ConfigService) {
    if (config.get('AWS_BUCKET'))
      this.s3 = new S3Client({
        region: config.get('AWS_REGION'),
        maxAttempts: 1,
        requestHandler: { connectionTimeout: 5000, requestTimeout: 20000 },
        credentials:
          config.get('AWS_ACCESS_KEY_ID') && config.get('AWS_SECRET_ACCESS_KEY')
            ? {
                accessKeyId: config.get('AWS_ACCESS_KEY_ID')!,
                secretAccessKey: config.get('AWS_SECRET_ACCESS_KEY')!,
              }
            : undefined,
      });
  }
  private async requirePrivateBucket() {
    if (!this.s3) return;
    this.privateBucket ??= this.s3
      .send(
        new GetPublicAccessBlockCommand({
          Bucket: this.config.get('AWS_BUCKET'),
        }),
      )
      .then((result) => {
        const block = result.PublicAccessBlockConfiguration;
        if (
          !block?.BlockPublicAcls ||
          !block.IgnorePublicAcls ||
          !block.BlockPublicPolicy ||
          !block.RestrictPublicBuckets
        )
          throw new Error(
            'Studio requires a private S3 bucket with all public access blocks enabled',
          );
      })
      .catch((error) => {
        this.privateBucket = undefined;
        throw error;
      });
    await this.privateBucket;
  }
  async save(input: Buffer, kind: string) {
    if (
      !input.length ||
      input.length >
        ([
          'GENERATED',
          'AI_EDIT_OUTPUT',
          'BANNER_EXPORT',
          'REVIEW_PREVIEW',
        ].includes(kind)
          ? 10
          : 5) *
          1024 *
          1024
    )
      throw new PayloadTooLargeException('Ảnh vượt dung lượng cho phép');
    try {
      const pipeline = sharp(input, {
        limitInputPixels: 20000000,
        animated: false,
        failOn: 'warning',
      });
      const meta = await pipeline.metadata();
      if (
        !['jpeg', 'png', 'webp'].includes(meta.format ?? '') ||
        (meta.pages ?? 1) > 1 ||
        !meta.width ||
        !meta.height
      )
        throw new Error('Invalid image');
      pipeline.rotate();
      if (kind === 'GENERATED') pipeline.resize(1024, 1024, { fit: 'cover' });
      if (kind === 'PRODUCT_CUTOUT') {
        if (meta.format !== 'png' || !meta.hasAlpha)
          throw new BadRequestException(
            'Cần PNG đã tách nền, có vùng trong suốt',
          );
        const { data: pixels, info } = await sharp(input)
          .ensureAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true });
        let transparent = false,
          visible = false;
        for (let i = 3; i < pixels.length; i += info.channels) {
          if (pixels[i] < 255) transparent = true;
          if (pixels[i] > 0) visible = true;
          if (transparent && visible) break;
        }
        if (!transparent || !visible)
          throw new BadRequestException(
            'PNG phải có cả sản phẩm và vùng trong suốt',
          );
      }
      const png = [
        'AI_EDIT_OUTPUT',
        'PRODUCT_CUTOUT',
        'BANNER_EXPORT',
        'REVIEW_PREVIEW',
      ].includes(kind);
      const { data, info } = await (
        png ? pipeline.png() : pipeline.webp({ quality: 95 })
      ).toBuffer({ resolveWithObject: true });
      if (data.length > 10 * 1024 * 1024) throw new Error('Output too large');
      const mime = png ? 'image/png' : 'image/webp';
      const storageKey = `studio/${randomUUID()}.${png ? 'png' : 'webp'}`;
      if (this.s3) {
        await this.requirePrivateBucket();
        await this.s3.send(
          new PutObjectCommand({
            Bucket: this.config.get('AWS_BUCKET'),
            Key: storageKey,
            Body: data,
            ContentType: mime,
          }),
        );
      } else {
        await mkdir(this.root, { recursive: true });
        await writeFile(join(this.root, storageKey.split('/')[1]), data, {
          flag: 'wx',
        });
      }
      return {
        storageKey,
        storage: this.s3 ? 'S3' : 'LOCAL',
        mime,
        width: info.width,
        height: info.height,
        bytes: data.length,
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException(
        'Không thể đọc/lưu ảnh JPEG, PNG hoặc WebP hợp lệ',
      );
    }
  }
  async read(asset: { storageKey: string; storage: string }) {
    if (!/^studio\/[a-f0-9-]+\.(webp|png)$/.test(asset.storageKey))
      throw new Error('Invalid storage key');
    if (asset.storage === 'S3') {
      if (!this.s3) throw new Error('S3 not configured');
      await this.requirePrivateBucket();
      const result = await this.s3.send(
        new GetObjectCommand({
          Bucket: this.config.get('AWS_BUCKET'),
          Key: asset.storageKey,
        }),
      );
      return Buffer.from(await result.Body!.transformToByteArray());
    }
    return readFile(join(this.root, asset.storageKey.split('/')[1]));
  }
}
