import { Controller, Get, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { IsPublic } from '../../../core/decorators/is-public.decorator.js';

/** Google OAuth cũ trỏ về /api/auth/google/callback: chuyển tiếp sang /auth/google/callback. */
@Controller()
export class GoogleCallbackRedirectController {
  @IsPublic()
  @Get('api/auth/google/callback')
  apiGoogleCallback(@Req() req: Request, @Res() res: Response) {
    const url = new URL(req.url, 'http://localhost:3000');
    return res.redirect(`/auth/google/callback${url.search}`);
  }
}
