import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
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

  @Post('login')
  @ApiZodBody(LoginDto)
  @ApiZodOkResponse(AuthResponseDto)
  @ZodSerializerDto(AuthResponseDto)
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Post('register')
  @ApiZodBody(RegisterDto)
  @ApiZodOkResponse(AuthResponseDto)
  @ZodSerializerDto(AuthResponseDto)
  register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('refresh-token')
  @ApiZodBody(RefreshTokenDto)
  @ApiZodOkResponse(AuthResponseDto)
  @ZodSerializerDto(AuthResponseDto)
  refreshToken(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refreshToken(refreshTokenDto);
  }

  @Post('logout')
  @ApiZodBody(LogoutDto)
  logout(@Body() logoutDto: LogoutDto) {
    return this.authService.logout(logoutDto);
  }

  @Post('send-otp')
  @ApiZodBody(SendOtpDto)
  sendOtp(@Body() dto: SendOtpDto) {
    return this.otpService.sendOtp(dto.email, dto.type);
  }

  @Post('verify-otp')
  @ApiZodBody(VerifyOtpDto)
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.otpService.verifyOtp(dto.email, dto.code, dto.type);
  }
}
