import { BadRequestException, Injectable } from '@nestjs/common';
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ConfigService } from '../../../../core/config/config.service.js';
import { MessageService } from '../../../../core/messages/messages.js';

@Injectable()
export class S3Service {
  private client: S3Client | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly messageService: MessageService,
  ) {}

  get isConfigured(): boolean {
    return !!this.configService.get('AWS_BUCKET');
  }

  private getClient(): S3Client {
    if (!this.client) {
      const region = this.configService.get('AWS_REGION');
      const accessKeyId = this.configService.get('AWS_ACCESS_KEY_ID');
      const secretAccessKey = this.configService.get('AWS_SECRET_ACCESS_KEY');
      if (!region || !accessKeyId || !secretAccessKey) {
        throw new BadRequestException(this.messageService.t('s3NotConfigured'));
      }

      this.client = new S3Client({
        region,
        credentials: { accessKeyId, secretAccessKey },
      });
    }

    return this.client;
  }

  private get bucket(): string {
    return this.configService.get('AWS_BUCKET')!;
  }

  get bucketName(): string {
    return this.bucket;
  }

  /**
   * Đường dẫn công khai của file. Đặt AWS_PUBLIC_URL khi dùng CloudFront hoặc tên miền riêng;
   * bỏ trống thì dùng địa chỉ mặc định của bucket (bucket cần cho phép đọc công khai thư mục ảnh).
   */
  publicUrl(key: string): string {
    const base = this.configService.get('AWS_PUBLIC_URL');
    if (base) return `${base.replace(/\/+$/, '')}/${key}`;
    const region = this.configService.get('AWS_REGION');
    return `https://${this.bucket}.s3.${region}.amazonaws.com/${key}`;
  }

  async upload(key: string, body: Buffer, contentType: string) {
    await this.getClient().send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  }

  async delete(key: string) {
    await this.getClient().send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  async getUploadPresignedUrl(key: string, contentType: string) {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });
    return getSignedUrl(this.getClient(), command, { expiresIn: 300 });
  }
}
