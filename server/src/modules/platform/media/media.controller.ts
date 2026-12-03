import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Res,
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { IsPublic } from '../../../core/decorators/is-public.decorator.js';
import { EVIDENCE_MAX_VIDEO, MediaService } from './media.service.js';

const multerOptions = {
  storage: memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
};

/** Tải file lên: mọi endpoint đều cần đăng nhập (trước đây upload/uploads để công khai). */
@ApiTags('media')
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  /**
   * Trả file đã lưu trên S3 qua server, để bucket giữ ở chế độ riêng tư.
   * Dùng khi AWS_PUBLIC_URL trỏ về <địa chỉ API>/media/file.
   */
  @IsPublic()
  @ApiExcludeEndpoint()
  @Get('file/*path')
  async file(
    @Param('path') path: string | string[],
    @Res() res: Response,
  ): Promise<void> {
    const key = Array.isArray(path) ? path.join('/') : path;
    const file = await this.mediaService.readFile(key);
    if (!file) throw new NotFoundException('Không tìm thấy file');
    res.setHeader('Content-Type', file.contentType);
    if (file.contentLength) res.setHeader('Content-Length', file.contentLength);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    file.body.pipe(res);
  }

  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', multerOptions))
  upload(@UploadedFile() file?: Express.Multer.File) {
    return this.mediaService.uploadFile(file);
  }

  @Post('uploads')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('files', 10, multerOptions))
  uploads(@UploadedFiles() files?: Express.Multer.File[]) {
    return this.mediaService.uploadFiles(files);
  }

  /** Ảnh/video bằng chứng cho trả hàng, khiếu nại — cần đăng nhập, tối đa 6 file */
  @Post('evidence')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FilesInterceptor('files', 6, {
      storage: memoryStorage(),
      limits: { fileSize: EVIDENCE_MAX_VIDEO },
    }),
  )
  evidence(@UploadedFiles() files?: Express.Multer.File[]) {
    return this.mediaService.uploadEvidence(files);
  }
}
