import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { VerificationCodeType } from '../../../../generated/prisma/client.js';
import { MessageService } from '../../../core/messages/messages.js';
import { rejectedSellerLoginMessage } from './seller-application-login.js';
import { ROLES } from '../../../common/constants/role.constants.js';
import { RefreshTokenRepository } from '../../../domain/repositories/refresh-token.repository.js';
import { UserRepository } from '../../../domain/repositories/user.repository.js';
import {
  AuthResponse,
  ChangePasswordDto,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
  RegisterSellerDto,
} from './dto/auth.dto.js';
import { EmailOtpLoginDto, ResetPasswordDto } from './dto/otp.dto.js';
import { HashingService } from './services/hashing.service.js';
import { GoogleProfile } from './services/google-auth.service.js';
import { OtpService } from './services/otp.service.js';
import { TokenService } from './services/token.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';

type UserWithShop = NonNullable<
  Awaited<ReturnType<UserRepository['findById']>>
>;

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: UserRepository,
    private readonly hashingService: HashingService,
    private readonly tokenService: TokenService,
    private readonly messageService: MessageService,
    private readonly otpService: OtpService,
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly notificationService: NotificationService,
  ) {}

  /** Cấp cặp access + refresh token cho user. */
  private async issueTokens(user: UserWithShop): Promise<AuthResponse> {
    const [accessToken, refreshToken] = await Promise.all([
      this.tokenService.generateAccessToken({
        sub: user.id,
        email: user.email,
        roleName: user.role,
        shopId: user.id,
      }),
      this.tokenService.generateRefreshToken(user.id),
    ]);
    const { password: _password, ...safe } = user;
    return { accessToken, refreshToken, user: safe };
  }

  async register(dto: RegisterDto): Promise<AuthResponse> {
    if (await this.authRepository.findByEmail(dto.email)) {
      throw new ConflictException(this.messageService.t('emailExists'));
    }
    const user = await this.authRepository.create({
      email: dto.email,
      name: dto.name,
      password: await this.hashingService.hash(dto.password),
      phone: dto.phoneNumber,
      role: 'BUYER',
    });
    return this.issueTokens(user);
  }

  /** Đăng ký SELLER: tài khoản bị khóa và hồ sơ shop chờ sàn duyệt. */
  async registerSeller(dto: RegisterSellerDto) {
    if (await this.authRepository.findByEmail(dto.email)) {
      throw new ConflictException(this.messageService.t('emailExists'));
    }
    const user = await this.authRepository.create({
      email: dto.email,
      name: dto.name,
      password: await this.hashingService.hash(dto.password),
      phone: dto.phoneNumber,
      role: 'SELLER',
      status: 'BLOCKED',
      shop: {
        create: {
          name: dto.shopName,
          citizenId: dto.citizenId,
          pickupAddress: dto.address,
          applicationStatus: 'PENDING',
        },
      },
    });

    // UC28: báo quản trị viên có hồ sơ mở shop mới cần duyệt
    void this.notificationService
      .broadcast(
        'ADMIN',
        'Hồ sơ mở shop mới',
        `"${dto.shopName}" (${dto.email}) vừa đăng ký mở shop, đang chờ duyệt.`,
        { referenceId: user.id, referenceType: 'SELLER_APPLICATION' },
      )
      .catch(() => undefined);

    return {
      success: true,
      message:
        'Đăng ký thành công. Vui lòng chờ quản trị viên phê duyệt tài khoản của bạn.',
    };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.authRepository.findByEmail(dto.email);
    if (
      !user ||
      !(await this.hashingService.compare(dto.password, user.password))
    ) {
      throw new UnauthorizedException(
        this.messageService.t('invalidCredentials'),
      );
    }
    this.assertActiveAccount(user);
    return this.issueTokens(user);
  }

  async refreshToken(dto: RefreshTokenDto): Promise<AuthResponse> {
    const payload = await this.tokenService.verifyRefreshToken(
      dto.refreshToken,
    );
    const user = await this.authRepository.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException(this.messageService.t('userNotFound'));
    }
    this.assertActiveAccount(user);
    // Không cấp refresh token mới cho tài khoản không còn hợp lệ.
    await this.refreshTokenRepository.deleteManyByToken(dto.refreshToken);
    return this.issueTokens(user);
  }

  async loginWithOtp(dto: EmailOtpLoginDto): Promise<AuthResponse> {
    const result = await this.otpService.verifyOtp(
      dto.email,
      dto.code,
      VerificationCodeType.LOGIN_OTP,
    );
    if (!result.valid) {
      throw new BadRequestException(this.messageService.t('invalidOtp'));
    }
    const existing = await this.authRepository.findByEmail(dto.email);
    if (existing) {
      this.assertActiveAccount(existing);
      return this.issueTokens(existing);
    }
    const user = await this.authRepository.create({
      email: dto.email,
      name: dto.email.split('@')[0],
      password: randomUUID(),
      phone: '0000000000',
      role: 'BUYER',
    });
    return this.issueTokens(user);
  }

  async googleLogin(profile: GoogleProfile): Promise<AuthResponse> {
    const existing = await this.authRepository.findByEmail(profile.email);
    if (existing) {
      this.assertActiveAccount(existing);
      if (!existing.googleId) {
        await this.authRepository.updateGoogleId(existing.id, profile.googleId);
      }
      return this.issueTokens(existing);
    }
    const user = await this.authRepository.create({
      email: profile.email,
      name: profile.name,
      password: randomUUID(),
      phone: '0000000000',
      googleId: profile.googleId,
      role: 'BUYER',
    });
    return this.issueTokens(user);
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const result = await this.otpService.verifyOtp(
      dto.email,
      dto.code,
      VerificationCodeType.PASSWORD_RESET,
    );
    if (!result.valid) {
      throw new BadRequestException(this.messageService.t('invalidOtp'));
    }
    const user = await this.authRepository.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException(this.messageService.t('userNotFound'));
    }
    await this.authRepository.updatePassword(
      user.id,
      await this.hashingService.hash(dto.password),
    );
    return { message: this.messageService.t('resetPasswordSuccess') };
  }

  /** Đổi mật khẩu khi đã đăng nhập — xác minh mật khẩu cũ, thu hồi mọi refresh token. */
  async changePassword(
    userId: number,
    dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    const user = await this.authRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedException(this.messageService.t('userNotFound'));
    }
    if (!(await this.hashingService.compare(dto.oldPassword, user.password))) {
      throw new UnauthorizedException(
        this.messageService.t('invalidCredentials'),
      );
    }
    await this.authRepository.updatePassword(
      userId,
      await this.hashingService.hash(dto.newPassword),
    );
    await this.refreshTokenRepository.deleteManyByUserId(userId);
    return { message: this.messageService.t('passwordChanged') };
  }

  /** Nâng cấp tài khoản BUYER thành SELLER — trả token mới với role mới. */
  async upgradeToSeller(userId: number) {
    const user = await this.authRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedException(this.messageService.t('userNotFound'));
    }
    if (user.role === ROLES.SELLER) {
      throw new BadRequestException(this.messageService.t('alreadySeller'));
    }
    if (user.role !== ROLES.USER) {
      throw new BadRequestException(
        'Chỉ tài khoản người mua được yêu cầu nâng cấp thành người bán.',
      );
    }
    await this.authRepository.upgradeBuyerToSeller(userId);
    const upgraded = await this.authRepository.findById(userId);
    const { accessToken, refreshToken } = await this.issueTokens(upgraded!);
    return {
      message: this.messageService.t('sellerUpgraded'),
      accessToken,
      refreshToken,
    };
  }

  async logout(dto: LogoutDto): Promise<{ message: string }> {
    await this.tokenService.deleteRefreshToken(dto.refreshToken);
    return { message: this.messageService.t('logoutSuccess') };
  }

  private assertActiveAccount(user: UserWithShop) {
    if (user.status === 'ACTIVE') return;
    // UC28: báo rõ tình trạng hồ sơ mở shop thay cho thông báo "tài khoản bị khóa" chung chung
    if (user.shop?.applicationStatus === 'PENDING') {
      throw new UnauthorizedException(
        'Hồ sơ mở shop của bạn đang chờ sàn duyệt. Bạn sẽ nhận email khi có kết quả.',
      );
    }
    if (user.shop?.applicationStatus === 'REJECTED') {
      throw new UnauthorizedException(
        rejectedSellerLoginMessage(user.shop.applicationNote),
      );
    }
    throw new UnauthorizedException(this.messageService.t('accountBlocked'));
  }
}
