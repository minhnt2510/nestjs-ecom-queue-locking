import { BadRequestException, Injectable } from '@nestjs/common';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { ConfigService } from '../../../../core/config/config.service.js';
import { MessageService } from '../../../../core/messages/messages.js';

@Injectable()
export class S3Service {
  private client: S3Client | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly messageService: MessageService,
  ) {}

  /** Bật khi có tên bucket và USE_S3 không đặt là false. */
  get isConfigured(): boolean {
    const flag = this.configService.get('USE_S3')?.trim().toLowerCase();
    return flag !== 'false' && flag !== '0' && !!this.bucketOrNull;
  }

  private get bucketOrNull(): string | undefined {
    return (
      this.configService.get('AWS_BUCKET') ||
      this.configService.get('S3_BUCKET_NAME')
    );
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
    return this.bucketOrNull!;
  }

  get bucketName(): string {
    return this.bucket;
  }

  /**
   * Đường dẫn công khai của file. Đặt AWS_PUBLIC_URL khi dùng CloudFront hoặc tên miền riêng;
   * để trống thì dùng địa chỉ mặc định của bucket (bucket cần cho phép đọc công khai thư mục ảnh).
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

  /** Đọc file từ bucket để server trả lại cho trình duyệt (bucket không cần mở công khai). */
  async getObject(key: string) {
    return this.getClient().send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  async delete(key: string) {
    await this.getClient().send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }
}
