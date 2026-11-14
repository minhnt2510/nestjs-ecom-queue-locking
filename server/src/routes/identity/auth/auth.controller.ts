import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  RateLimit,
  RateLimitGuard,
} from '../../../shared/guards/rate-limit.guard.js';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { ZodSerializerDto } from 'nestjs-zod';
import { ConfigService } from '../../../shared/config/config.service.js';
import { AuthService } from './auth.service.js';
import {
  Activate2faDto,
  AuthResponseDto,
  ChangePasswordDto,
  Disable2faDto,
  Enable2faResponseDto,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
  RegisterSellerDto,
  RegisterSellerResponseDto,
  UpgradeSellerResponseDto,
} from './dto/auth.dto.js';
import {
  EmailOtpLoginDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  SendOtpDto,
  VerifyOtpDto,
} from './dto/otp.dto.js';
import { GoogleAuthService } from './services/google-auth.service.js';
import { OtpService } from './services/otp.service.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { IsPublic } from '../../../shared/decorators/is-public.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';

@ApiTags('auth')
@Controller('auth')
@UseGuards(RateLimitGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly otpService: OtpService,
    private readonly googleAuthService: GoogleAuthService,
    private readonly configService: ConfigService,
  ) {}

  @IsPublic()
  @Post('login')
  @RateLimit({ limit: 10, windowSec: 300, byEmail: true })
  @ApiZodBody(LoginDto)
  @ApiZodOkResponse(AuthResponseDto)
  @ZodSerializerDto(AuthResponseDto)
  login(@Body() loginDto: LoginDto, @Req() req: Request) {
    return this.authService.login(
      loginDto,
      req.ip ?? '',
      req.headers['user-agent'] ?? '',
    );
  }

  @IsPublic()
  @Post('login-otp')
  @RateLimit({ limit: 10, windowSec: 300, byEmail: true })
  @ApiZodBody(EmailOtpLoginDto)
  @ApiZodOkResponse(AuthResponseDto)
  @ZodSerializerDto(AuthResponseDto)
  loginWithOtp(@Body() dto: EmailOtpLoginDto, @Req() req: Request) {
    return this.authService.loginWithOtp(
      dto,
      req.ip ?? '',
      req.headers['user-agent'] ?? '',
    );
  }

  @IsPublic()
  @Post('register')
  @RateLimit({ limit: 5, windowSec: 600 })
  @ApiZodBody(RegisterDto)
  @ApiZodOkResponse(AuthResponseDto)
  @ZodSerializerDto(AuthResponseDto)
  register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @IsPublic()
  @Post('register-seller')
  @RateLimit({ limit: 5, windowSec: 600 })
  @ApiZodBody(RegisterSellerDto)
  @ApiZodOkResponse(RegisterSellerResponseDto)
  @ZodSerializerDto(RegisterSellerResponseDto)
  registerSeller(@Body() registerSellerDto: RegisterSellerDto) {
    return this.authService.registerSeller(registerSellerDto);
  }

  @IsPublic()
  @Post('refresh-token')
  @ApiZodBody(RefreshTokenDto)
  @ApiZodOkResponse(AuthResponseDto)
  @ZodSerializerDto(AuthResponseDto)
  refreshToken(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refreshToken(refreshTokenDto);
  }

  @IsPublic()
  @Post('logout')
  @ApiZodBody(LogoutDto)
  logout(@Body() logoutDto: LogoutDto) {
    return this.authService.logout(logoutDto);
  }

  @IsPublic()
  @Post('send-otp')
  @RateLimit({ limit: 5, windowSec: 600, byEmail: true })
  @ApiZodBody(SendOtpDto)
  sendOtp(@Body() dto: SendOtpDto) {
    return this.otpService.sendOtp(dto.email, dto.type);
  }

  @IsPublic()
  @Post('verify-otp')
  @RateLimit({ limit: 10, windowSec: 600, byEmail: true })
  @ApiZodBody(VerifyOtpDto)
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.otpService.verifyOtp(dto.email, dto.code, dto.type);
  }

  @IsPublic()
  @Post('forgot-password')
  @RateLimit({ limit: 5, windowSec: 600, byEmail: true })
  @ApiZodBody(ForgotPasswordDto)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.otpService.sendOtp(dto.email, 'PASSWORD_RESET');
  }

  @IsPublic()
  @Post('reset-password')
  @RateLimit({ limit: 10, windowSec: 600 })
  @ApiZodBody(ResetPasswordDto)
  @ApiOkResponse({ description: 'Đặt lại mật khẩu thành công' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Post('change-password')
  @RateLimit({ limit: 10, windowSec: 600 })
  @ApiZodBody(ChangePasswordDto)
  @ApiOkResponse({ description: 'Đổi mật khẩu khi đã đăng nhập' })
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user.sub, dto);
  }

  @Post('upgrade-seller')
  @ApiZodOkResponse(UpgradeSellerResponseDto)
  @ZodSerializerDto(UpgradeSellerResponseDto)
  upgradeSeller(@CurrentUser() user: AuthUser) {
    return this.authService.upgradeToSeller(user.sub);
  }

  @Post('2fa/enable')
  @ApiZodOkResponse(Enable2faResponseDto)
  @ZodSerializerDto(Enable2faResponseDto)
  enable2fa(@CurrentUser() user: AuthUser) {
    return this.authService.enable2fa(user.sub, user.email);
  }

  @Post('2fa/activate')
  @ApiZodBody(Activate2faDto)
  @ApiOkResponse({ description: 'Kích hoạt 2FA' })
  activate2fa(@CurrentUser() user: AuthUser, @Body() dto: Activate2faDto) {
    return this.authService.activate2fa(user.sub, dto);
  }

  @Post('2fa/disable')
  @ApiZodBody(Disable2faDto)
  @ApiOkResponse({ description: 'Tắt 2FA' })
  disable2fa(@CurrentUser() user: AuthUser, @Body() dto: Disable2faDto) {
    return this.authService.disable2fa(user.sub, dto);
  }

  @IsPublic()
  @Get('google/authorize-url')
  @ApiOkResponse({ description: 'URL đăng nhập Google OAuth' })
  getGoogleAuthUrl() {
    return { url: this.googleAuthService.generateAuthUrl() };
  }

  @IsPublic()
  @Get('google/callback')
  async googleCallback(
    @Query('code') code: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const profile = await this.googleAuthService.getProfile(code);
    const result = await this.authService.googleLogin(
      profile,
      req.ip ?? '',
      req.headers['user-agent'] ?? '',
    );

    const params = new URLSearchParams({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      deviceToken: result.deviceToken ?? '',
    });
    return res.redirect(
      `${this.configService.get('FRONTEND_URL')}/auth/callback?${params}`,
    );
  }
}
