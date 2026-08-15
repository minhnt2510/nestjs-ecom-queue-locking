import { Module } from '@nestjs/common';
import { MediaController } from './media.controller.js';
import { MediaService } from './media.service.js';
import { S3Service } from './services/s3.service.js';

@Module({
  controllers: [MediaController],
  providers: [MediaService, S3Service],
})
export class MediaModule {}
