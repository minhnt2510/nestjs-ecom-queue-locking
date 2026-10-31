import { Controller, Get, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { IsPublic } from './shared/decorators/is-public.decorator.js';
import { AppService } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @IsPublic()
  @Get('api/auth/google/callback')
  apiGoogleCallback(@Req() req: Request, @Res() res: Response) {
    const url = new URL(req.url, 'http://localhost:3000');
    return res.redirect(`/auth/google/callback${url.search}`);
  }
}
