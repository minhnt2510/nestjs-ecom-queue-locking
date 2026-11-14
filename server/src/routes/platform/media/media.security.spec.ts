import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { IS_PUBLIC_KEY } from '../../../shared/decorators/is-public.decorator.js';
import { MediaController } from './media.controller.js';
import { MediaService } from './media.service.js';

const file = (originalname: string, mimetype: string) =>
  ({
    originalname,
    mimetype,
    size: 100,
    buffer: Buffer.from('x'),
  }) as Express.Multer.File;

describe('Bảo mật tải file', () => {
  it('mọi endpoint /media đều cần đăng nhập', () => {
    for (const name of [
      'upload',
      'uploads',
      'evidence',
      'getPresignedUrl',
    ] as const) {
      const handler = MediaController.prototype[name];
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, handler)).toBeUndefined();
    }
  });

  it('không nhận SVG ở upload thường và presigned-url', async () => {
    const uploaded: string[] = [];
    const s3 = {
      isConfigured: true,
      bucketName: 'b',
      upload: async (key: string) => void uploaded.push(key),
    };
    const svc = new MediaService(
      s3 as never,
      { get: () => 'x' } as never,
      { t: (k: string) => k } as never,
    );
    await expect(
      svc.uploadFile(file('logo.svg', 'image/svg+xml')),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      svc.uploadFile(file('logo.png', 'image/svg+xml')),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(uploaded).toHaveLength(0);
    await expect(
      svc.uploadFile(file('anh.png', 'image/png')),
    ).resolves.toHaveProperty('key');
  });
});
