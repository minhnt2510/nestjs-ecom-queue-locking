import { BadRequestException, Injectable } from '@nestjs/common';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ConfigService } from '../../../../shared/config/config.service.js';
import { MessageService } from '../../../../shared/messages/index.js';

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
