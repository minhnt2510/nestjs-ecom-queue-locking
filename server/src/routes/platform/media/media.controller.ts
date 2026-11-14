import {
  Body,
  Controller,
  Post,
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { ApiZodBody } from '../../../shared/swagger/api-zod.decorators.js';
import { GetPresignedUrlDto } from './dto/media.dto.js';
import { EVIDENCE_MAX_VIDEO, MediaService } from './media.service.js';

const multerOptions = {
  storage: memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
};

/** Tải file lên: mọi endpoint đều cần đăng nhập (trước đây upload/uploads/presigned-url để công khai). */
@ApiTags('media')
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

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

  @Post('presigned-url')
  @ApiZodBody(GetPresignedUrlDto)
  getPresignedUrl(@Body() dto: GetPresignedUrlDto) {
    return this.mediaService.getPresignedUploadUrl(dto);
  }
}
