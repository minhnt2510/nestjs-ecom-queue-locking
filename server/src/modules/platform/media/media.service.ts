import { BadRequestException, Injectable } from '@nestjs/common';
import { mkdir, writeFile, unlink } from 'fs/promises';
import { dirname, extname, join } from 'path';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';
import { MessageService } from '../../../core/messages/messages.js';
import { S3Service } from './services/s3.service.js';

/**
 * Giới hạn upload — đặt ở đây để dễ tìm.
 * TODO: chuyển sang env var (UPLOAD_MAX_MB, UPLOAD_ALLOWED_TYPES) để
 *       thay đổi ở runtime mà không cần build lại. Khi S3 đã kết nối,
 *       có thể mở thêm type (video/mp4, application/pdf...) tuỳ nhu cầu.
 */
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
// Không nhận SVG: SVG có thể chứa <script>, mở trực tiếp file trên cùng tên miền là chạy được mã (XSS lưu trữ).
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
const ALLOWED_MIMETYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
];

/** Bằng chứng (trả hàng, khiếu nại): ảnh tối đa 5 MB, video tối đa 30 MB. */
export const EVIDENCE_MAX_VIDEO = 30 * 1024 * 1024;
const EVIDENCE_IMAGE_TYPES: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/heic': ['.heic'],
};
const EVIDENCE_VIDEO_TYPES: Record<string, string[]> = {
  'video/mp4': ['.mp4'],
  'video/webm': ['.webm'],
  'video/quicktime': ['.mov'],
};

@Injectable()
export class MediaService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly messageService: MessageService,
  ) {}

  get maxFileSize(): number {
    return MAX_FILE_SIZE;
  }

  async uploadFile(file?: Express.Multer.File) {
    this.validateFile(file);

    const key = this.generateKey(file.originalname);
    const url = await this.store(key, file.buffer, file.mimetype);
    return { url, key };
  }

  /**
   * Lưu file mới tải lên: có cấu hình S3 (AWS_BUCKET...) thì đẩy lên S3, không thì ghi vào
   * thư mục uploads/ của server (cần mount volume khi chạy Docker).
   * Ảnh/video demo có sẵn nằm ở client/public/uploads và không đi qua hàm này.
   */
  private async store(key: string, body: Buffer, contentType: string) {
    if (this.s3Service.isConfigured) {
      await this.s3Service.upload(key, body, contentType);
      return this.s3Service.publicUrl(key);
    }
    const filePath = join(process.cwd(), 'uploads', key);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, body);
    return `/uploads/${key}`;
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

  /** Upload ảnh/video làm bằng chứng (cần đăng nhập). Không nhận SVG để tránh nhúng script. */
  async uploadEvidence(files?: Express.Multer.File[]) {
    if (!files || files.length === 0)
      throw new BadRequestException(this.messageService.t('fileRequired'));
    const results: { url: string; key: string; kind: 'image' | 'video' }[] = [];
    for (const file of files) {
      const ext = extname(file.originalname).toLowerCase();
      const img = EVIDENCE_IMAGE_TYPES[file.mimetype];
      const vid = EVIDENCE_VIDEO_TYPES[file.mimetype];
      if (!(img?.includes(ext) || vid?.includes(ext))) {
        throw new BadRequestException(
          `"${file.originalname}": chỉ nhận ảnh JPG/PNG/WEBP/HEIC hoặc video MP4/WEBM/MOV.`,
        );
      }
      const limit = vid ? EVIDENCE_MAX_VIDEO : MAX_FILE_SIZE;
      if (file.size > limit) {
        throw new BadRequestException(
          `"${file.originalname}" quá lớn (tối đa ${limit / 1024 / 1024} MB cho ${vid ? 'video' : 'ảnh'}).`,
        );
      }
      const key = `evidence/${this.generateKey(file.originalname)}`;
      const url = await this.store(key, file.buffer, file.mimetype);
      results.push({ url, key, kind: vid ? 'video' : 'image' });
    }
    return { files: results };
  }

  /**
   * Đọc file người dùng đã tải lên S3. Chỉ nhận khóa do hệ thống sinh ra
   * (năm/tháng/uuid.ext hoặc evidence/năm/tháng/uuid.ext), không cho đọc tùy ý trong bucket.
   */
  async readFile(key: string) {
    if (!/^(evidence\/)?\d{4}\/\d{2}\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/.test(key))
      return null;
    if (!this.s3Service.isConfigured) return null;
    try {
      const obj = await this.s3Service.getObject(key);
      if (!obj.Body) return null;
      return {
        body: obj.Body as Readable,
        contentType: obj.ContentType ?? 'application/octet-stream',
        contentLength: obj.ContentLength,
      };
    } catch {
      return null;
    }
  }

  async deleteFile(key: string) {
    const filePath = join(process.cwd(), 'uploads', key);
    // File cũ lưu local (trước khi bật S3) vẫn xóa được ở local.
    const isLocal = await unlink(filePath).then(
      () => true,
      () => false,
    );
    if (!isLocal && this.s3Service.isConfigured) {
      await this.s3Service.delete(key);
    }
  }

  private validateFile(
    file: Express.Multer.File | undefined,
  ): asserts file is Express.Multer.File {
    if (!file) {
      throw new BadRequestException(this.messageService.t('fileRequired'));
    }
    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException(
        this.messageService.t('fileTooLarge') ??
          `File quá lớn (tối đa ${MAX_FILE_SIZE / 1024 / 1024}MB)`,
      );
    }
    if (!ALLOWED_MIMETYPES.includes(file.mimetype)) {
      throw new BadRequestException(this.messageService.t('invalidFileType'));
    }
    if (
      !ALLOWED_EXTENSIONS.includes(extname(file.originalname).toLowerCase())
    ) {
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
