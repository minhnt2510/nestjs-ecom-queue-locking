import { Body, Controller, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ZodSerializerDto } from 'nestjs-zod';
import { AuthService } from './auth.service.js';
import {
  AuthResponseDto,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
} from './dto/auth.dto.js';
import { SendOtpDto, VerifyOtpDto } from './dto/otp.dto.js';
import { OtpService } from './services/otp.service.js';
import { IsPublic } from '../../shared/decorators/is-public.decorator.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../shared/swagger/api-zod.decorators.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly otpService: OtpService,
  ) {}

  @IsPublic()
  @Post('login')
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
  @Post('register')
  @ApiZodBody(RegisterDto)
  @ApiZodOkResponse(AuthResponseDto)
  @ZodSerializerDto(AuthResponseDto)
  register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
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
  @ApiZodBody(SendOtpDto)
  sendOtp(@Body() dto: SendOtpDto) {
    return this.otpService.sendOtp(dto.email, dto.type);
  }

  @IsPublic()
  @Post('verify-otp')
  @ApiZodBody(VerifyOtpDto)
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.otpService.verifyOtp(dto.email, dto.code, dto.type);
  }
}
