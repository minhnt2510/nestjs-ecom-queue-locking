import { BadRequestException, Injectable } from '@nestjs/common';
import { mkdir, writeFile, unlink } from 'fs/promises';
import { dirname, extname, join } from 'path';
import { randomUUID } from 'crypto';
import { ConfigService } from '../../shared/config/config.service.js';
import { MessageService } from '../../shared/messages/index.js';
import { S3Service } from './services/s3.service.js';

/**
 * Giới hạn upload — đặt ở đây để dễ tìm.
 * TODO: chuyển sang env var (UPLOAD_MAX_MB, UPLOAD_ALLOWED_TYPES) để
 *       thay đổi ở runtime mà không cần build lại. Khi S3 đã kết nối,
 *       có thể mở thêm type (video/mp4, application/pdf...) tuỳ nhu cầu.
 */
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'];
const ALLOWED_MIMETYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
];

@Injectable()
export class MediaService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly configService: ConfigService,
    private readonly messageService: MessageService,
  ) {}

  get maxFileSize(): number {
    return MAX_FILE_SIZE;
  }

  async uploadFile(file?: Express.Multer.File) {
    this.validateFile(file);

    const key = this.generateKey(file.originalname);
    if (this.s3Service.isConfigured) {
      await this.s3Service.upload(key, file.buffer, file.mimetype);
      return {
        url: `https://${this.s3Service.bucketName}.s3.${this.configService.get('AWS_REGION')}.amazonaws.com/${key}`,
        key,
      };
    }

    // Local fallback — lưu vào uploads/ khi chưa cấu hình S3.
    // Lưu ý: uploads/ phải được mount vào Docker volume để không bị mất
    // khi restart. Xem docker-compose.yml để biết thêm.
    const filePath = join(process.cwd(), 'uploads', key);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, file.buffer);
    return { url: `/uploads/${key}`, key };
  }

  async uploadFiles(files?: Express.Multer.File[]) {
    if (!files || files.length === 0) {
      throw new BadRequestException(this.messageService.t('fileRequired'));
    }

    const results: { url: string; key: string }[] = [];
    for (const file of files) {
      results.push(await this.uploadFile(file));
    }
    return { files: results };
  }

  async getPresignedUploadUrl(dto: { fileName: string; contentType: string }) {
    if (!this.s3Service.isConfigured) {
      throw new BadRequestException(this.messageService.t('s3NotConfigured'));
    }
    this.validatePresign(dto.fileName, dto.contentType);

    const key = this.generateKey(dto.fileName);
    const url = await this.s3Service.getUploadPresignedUrl(key, dto.contentType);
    return { url, key };
  }

  async deleteFile(key: string) {
    if (this.s3Service.isConfigured) {
      await this.s3Service.delete(key);
      return;
    }

    const filePath = join(process.cwd(), 'uploads', key);
    await unlink(filePath);
  }

  private validateFile(
    file: Express.Multer.File | undefined,
  ): asserts file is Express.Multer.File {
    if (!file) {
      throw new BadRequestException(this.messageService.t('fileRequired'));
    }
    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException(
        this.messageService.t('fileTooLarge') ?? `File quá lớn (tối đa ${MAX_FILE_SIZE / 1024 / 1024}MB)`,
      );
    }
    if (!ALLOWED_MIMETYPES.includes(file.mimetype)) {
      throw new BadRequestException(this.messageService.t('invalidFileType'));
    }
    if (!ALLOWED_EXTENSIONS.includes(extname(file.originalname).toLowerCase())) {
      throw new BadRequestException(this.messageService.t('invalidFileType'));
    }
  }

  private validatePresign(fileName: string, contentType: string) {
    if (!ALLOWED_MIMETYPES.includes(contentType)) {
      throw new BadRequestException(this.messageService.t('invalidFileType'));
    }
    if (!ALLOWED_EXTENSIONS.includes(extname(fileName).toLowerCase())) {
      throw new BadRequestException(this.messageService.t('invalidFileType'));
    }
  }

  private generateKey(fileName: string): string {
    const now = new Date();
    const folder = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;
    const ext = extname(fileName).toLowerCase();
    return `${folder}/${randomUUID()}${ext}`;
  }
}
