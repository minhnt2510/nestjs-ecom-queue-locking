import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';
import { google } from 'googleapis';
import { ConfigService } from '../../../../shared/config/config.service.js';
import { MessageService } from '../../../../shared/messages/index.js';

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  avatar: string | null;
}

@Injectable()
export class GoogleAuthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly messageService: MessageService,
  ) {}

  private getClient(): OAuth2Client {
    const clientId = this.configService.get('GOOGLE_CLIENT_ID');
    const clientSecret = this.configService.get('GOOGLE_CLIENT_SECRET');

    if (!clientId || !clientSecret) {
      throw new InternalServerErrorException(
        this.messageService.t('googleNotConfigured'),
      );
    }

    return new OAuth2Client(
      clientId,
      clientSecret,
      this.configService.get('GOOGLE_REDIRECT_URI'),
    );
  }

  generateAuthUrl(): string {
    return this.getClient().generateAuthUrl({
      scope: ['openid', 'email', 'profile'],
      access_type: 'offline',
      prompt: 'consent',
    });
  }

  async getProfile(code: string): Promise<GoogleProfile> {
    const { tokens } = await this.getClient().getToken(code);

    const oauth2Client = new OAuth2Client();
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data } = await oauth2.userinfo.get();

    return {
      googleId: data.id ?? '',
      email: data.email ?? '',
      name: data.name ?? '',
      avatar: data.picture ?? null,
    };
  }
}
