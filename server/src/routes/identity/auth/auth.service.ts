import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import {
  User,
  VerificationCodeType,
} from '../../../../generated/prisma/client.js';
import { MessageService } from '../../../shared/messages/index.js';
import { rejectedSellerLoginMessage } from './seller-application-login.js';
import { PermissionCacheService } from '../../../shared/services/permission-cache.service.js';
import {
  ROLES,
  SELLER_PERMISSIONS,
} from '../../../shared/constants/role.constants.js';
import { DeviceRepository } from '../../../shared/repositories/device.repository.js';
import { RefreshTokenRepository } from '../../../shared/repositories/refresh-token.repository.js';
import { RoleRepository } from '../../../shared/repositories/role.repository.js';
import { UserRepository } from '../../../shared/repositories/user.repository.js';
import {
  Activate2faDto,
  AuthResponse,
  ChangePasswordDto,
  Disable2faDto,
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
import { RolesService } from './services/roles.service.js';
import { TokenService } from './services/token.service.js';
import { TwoFactorService } from './services/two-factor.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: UserRepository,
    private readonly hashingService: HashingService,
    private readonly tokenService: TokenService,
    private readonly rolesService: RolesService,
    private readonly deviceRepository: DeviceRepository,
    private readonly messageService: MessageService,
    private readonly otpService: OtpService,
    private readonly twoFactorService: TwoFactorService,
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly roleRepository: RoleRepository,
    private readonly permissionCache: PermissionCacheService,
    private readonly notificationService: NotificationService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.authRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException(this.messageService.t('emailExists'));
    }

    const role = await this.rolesService.getClientRole();
    const hashedPassword = await this.hashingService.hash(dto.password);

    const user = await this.authRepository.create({
      email: dto.email,
      name: dto.name,
      password: hashedPassword,
      phoneNumber: dto.phoneNumber,
      role: { connect: { id: role.id } },
    });

    const [accessToken, refreshToken] = await Promise.all([
      this.tokenService.generateAccessToken({
        sub: user.id,
        email: user.email,
        roleId: user.roleId,
        roleName: role.name,
        shopId: user.parentSellerId || user.id,
      }),
      this.tokenService.generateRefreshToken(user.id),
    ]);

    return { accessToken, refreshToken, user };
  }

  /** Đăng ký tài khoản SELLER ngay — kèm thông tin xác minh chống lừa đảo. */
  async registerSeller(dto: RegisterSellerDto) {
    const existing = await this.authRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException(this.messageService.t('emailExists'));
    }

    const role = await this.roleRepository.findByName(ROLES.SELLER);
    if (!role || !role.isActive) {
      throw new BadRequestException(this.messageService.t('roleNotFound'));
    }

    const hashedPassword = await this.hashingService.hash(dto.password);
    const user = await this.authRepository.create({
      email: dto.email,
      name: dto.name,
      password: hashedPassword,
      phoneNumber: dto.phoneNumber,
      shopName: dto.shopName,
      citizenId: dto.citizenId,
      address: dto.address,
      // UC28: tài khoản bị khóa cho tới khi sàn duyệt hồ sơ mở shop
      status: 'BLOCKED',
      sellerApplicationStatus: 'PENDING',
      sellerAppliedAt: new Date(),
      role: { connect: { id: role.id } },
    });

    await this.roleRepository.assignPermissionsByName(role.id, [
      ...SELLER_PERMISSIONS,
    ]);
    this.permissionCache.invalidateRole(role.id);

    // UC28: báo quản trị viên có hồ sơ mở shop mới cần duyệt
    void this.notificationService
      .broadcast(
        'ADMIN',
        'Hồ sơ mở shop mới',
        `"${dto.shopName}" (${dto.email}) vừa đăng ký mở shop, đang chờ duyệt.`,
        {
          referenceId: user.id,
          referenceType: 'SELLER_APPLICATION',
        },
      )
      .catch(() => undefined);

    return {
      success: true,
      message:
        'Đăng ký thành công. Vui lòng chờ quản trị viên phê duyệt tài khoản của bạn.',
    };
  }

  async login(
    dto: LoginDto,
    ip: string,
    userAgent: string,
  ): Promise<AuthResponse> {
    const user = await this.authRepository.findByEmail(dto.email);

    if (!user) {
      throw new UnauthorizedException(
        this.messageService.t('invalidCredentials'),
      );
    }

    const isValid = await this.hashingService.compare(
      dto.password,
      user.password,
    );
    if (!isValid) {
      throw new UnauthorizedException(
        this.messageService.t('invalidCredentials'),
      );
    }

    this.assertActiveAccount(user);

    if (user.totpSecret) {
      if (!dto.totpCode) {
        throw new BadRequestException(this.messageService.t('totpRequired'));
      }
      if (!this.twoFactorService.verify(dto.totpCode, user.totpSecret)) {
        throw new UnauthorizedException(this.messageService.t('totpInvalid'));
      }
    }

    const deviceToken = dto.deviceToken ?? randomUUID();
    await this.deviceRepository.upsertByToken(deviceToken, {
      ip,
      userAgent,
      user: { connect: { id: user.id } },
    });

    const [accessToken, refreshToken] = await Promise.all([
      this.tokenService.generateAccessToken({
        sub: user.id,
        email: user.email,
        roleId: user.roleId,
        roleName: user.role.name,
        shopId: user.parentSellerId || user.id,
      }),
      this.tokenService.generateRefreshToken(user.id),
    ]);

    return { accessToken, refreshToken, deviceToken, user };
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
    // Do not issue/store a replacement refresh token for an ineligible account.
    const newRefreshToken = await this.tokenService.rotateRefreshToken(
      dto.refreshToken,
      payload.sub,
    );

    const accessToken = await this.tokenService.generateAccessToken({
      sub: user.id,
      email: user.email,
      roleId: user.roleId,
      roleName: user.role.name,
      shopId: user.parentSellerId || user.id,
    });

    if (dto.deviceToken) {
      await this.deviceRepository.updateLastActiveAt(dto.deviceToken);
    }

    return {
      accessToken,
      refreshToken: newRefreshToken,
      deviceToken: dto.deviceToken,
      user,
    };
  }

  async loginWithOtp(
    dto: EmailOtpLoginDto,
    ip: string,
    userAgent: string,
  ): Promise<AuthResponse> {
    const result = await this.otpService.verifyOtp(
      dto.email,
      dto.code,
      VerificationCodeType.LOGIN_OTP,
    );

    if (!result.valid) {
      throw new BadRequestException(this.messageService.t('invalidOtp'));
    }

    const existing = await this.authRepository.findByEmail(dto.email);
    let user: User | null = existing;
    let roleName: string;

    if (existing) {
      this.assertActiveAccount(existing);
      roleName = existing.role.name;
    } else {
      const role = await this.rolesService.getClientRole();
      user = await this.authRepository.create({
        email: dto.email,
        name: dto.email.split('@')[0],
        password: randomUUID(),
        phoneNumber: '0000000000',
        role: { connect: { id: role.id } },
      });
      roleName = role.name;
    }

    if (!user) {
      throw new UnauthorizedException(this.messageService.t('userNotFound'));
    }

    const deviceToken = dto.deviceToken ?? randomUUID();
    await this.deviceRepository.upsertByToken(deviceToken, {
      ip,
      userAgent,
      user: { connect: { id: user.id } },
    });

    const [accessToken, refreshToken] = await Promise.all([
      this.tokenService.generateAccessToken({
        sub: user.id,
        email: user.email,
        roleId: user.roleId,
        roleName,
        shopId: user.parentSellerId || user.id,
      }),
      this.tokenService.generateRefreshToken(user.id),
    ]);

    return { accessToken, refreshToken, deviceToken, user };
  }

  async googleLogin(
    profile: GoogleProfile,
    ip: string,
    userAgent: string,
  ): Promise<AuthResponse> {
    const existing = await this.authRepository.findByEmail(profile.email);
    let user: User | null = existing;
    let roleName: string;

    if (existing) {
      this.assertActiveAccount(existing);
      roleName = existing.role.name;
      if (!existing.googleId) {
        await this.authRepository.updateGoogleId(existing.id, profile.googleId);
      }
    } else {
      const role = await this.rolesService.getClientRole();
      user = await this.authRepository.create({
        email: profile.email,
        name: profile.name,
        password: randomUUID(),
        phoneNumber: '0000000000',
        googleId: profile.googleId,
        role: { connect: { id: role.id } },
      });
      roleName = role.name;
    }

    if (!user) {
      throw new UnauthorizedException(this.messageService.t('userNotFound'));
    }

    const deviceToken = randomUUID();
    await this.deviceRepository.upsertByToken(deviceToken, {
      ip,
      userAgent,
      user: { connect: { id: user.id } },
    });

    const [accessToken, refreshToken] = await Promise.all([
      this.tokenService.generateAccessToken({
        sub: user.id,
        email: user.email,
        roleId: user.roleId,
        roleName,
        shopId: user.parentSellerId || user.id,
      }),
      this.tokenService.generateRefreshToken(user.id),
    ]);

    return { accessToken, refreshToken, deviceToken, user };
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

    const hashedPassword = await this.hashingService.hash(dto.password);
    await this.authRepository.updatePassword(user.id, hashedPassword);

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

    const isValid = await this.hashingService.compare(
      dto.oldPassword,
      user.password,
    );
    if (!isValid) {
      throw new UnauthorizedException(
        this.messageService.t('invalidCredentials'),
      );
    }

    const hashedPassword = await this.hashingService.hash(dto.newPassword);
    await this.authRepository.updatePassword(userId, hashedPassword);
    await this.refreshTokenRepository.deleteManyByUserId(userId);

    return { message: this.messageService.t('passwordChanged') };
  }

  /** Nâng cấp tài khoản USER thành SELLER — trả token mới với role mới. */
  async upgradeToSeller(userId: number) {
    const user = await this.authRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedException(this.messageService.t('userNotFound'));
    }
    if (user.role.name === ROLES.SELLER) {
      throw new BadRequestException(this.messageService.t('alreadySeller'));
    }
    if (user.role.name !== ROLES.USER || user.parentSellerId !== null) {
      throw new BadRequestException(
        'Chỉ tài khoản người mua được yêu cầu nâng cấp thành người bán.',
      );
    }

    const sellerRole = await this.roleRepository.findByName(ROLES.SELLER);
    if (!sellerRole || !sellerRole.isActive) {
      throw new BadRequestException(this.messageService.t('roleNotFound'));
    }

    await this.authRepository.upgradeBuyerToSeller(userId, sellerRole.id);

    const [accessToken, refreshToken] = await Promise.all([
      this.tokenService.generateAccessToken({
        sub: user.id,
        email: user.email,
        roleId: sellerRole.id,
        roleName: sellerRole.name,
        shopId: user.parentSellerId || user.id,
      }),
      this.tokenService.generateRefreshToken(user.id),
    ]);

    return {
      message: this.messageService.t('sellerUpgraded'),
      accessToken,
      refreshToken,
    };
  }

  async enable2fa(userId: number, email: string) {
    const secret = this.twoFactorService.generateSecret();

    return {
      secret,
      otpauthUrl: this.twoFactorService.generateOtpAuthUrl(email, secret),
    };
  }

  async activate2fa(userId: number, dto: Activate2faDto) {
    if (!this.twoFactorService.verify(dto.code, dto.secret)) {
      throw new BadRequestException(this.messageService.t('totpInvalid'));
    }

    await this.authRepository.updateTotpSecret(userId, dto.secret);
    return { message: this.messageService.t('totpActivated') };
  }

  async disable2fa(userId: number, dto: Disable2faDto) {
    const user = await this.authRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedException(this.messageService.t('userNotFound'));
    }

    if (!user.totpSecret) {
      throw new BadRequestException(this.messageService.t('totpNotEnabled'));
    }

    if (!this.twoFactorService.verify(dto.code, user.totpSecret)) {
      throw new BadRequestException(this.messageService.t('totpInvalid'));
    }

    await this.authRepository.updateTotpSecret(userId, null);
    return { message: this.messageService.t('totpDisabled') };
  }

  async logout(dto: LogoutDto): Promise<{ message: string }> {
    await this.tokenService.deleteRefreshToken(dto.refreshToken);
    return { message: this.messageService.t('logoutSuccess') };
  }

  private assertActiveAccount(
    user: NonNullable<Awaited<ReturnType<UserRepository['findById']>>>,
  ) {
    if (user.deletedAt || user.role.deletedAt || !user.role.isActive) {
      throw new UnauthorizedException(
        this.messageService.t('invalidCredentials'),
      );
    }
    if (user.status !== 'ACTIVE') {
      // UC28: báo rõ tình trạng hồ sơ mở shop thay cho thông báo "tài khoản bị khóa" chung chung
      if (user.sellerApplicationStatus === 'PENDING') {
        throw new UnauthorizedException(
          'Hồ sơ mở shop của bạn đang chờ sàn duyệt. Bạn sẽ nhận email khi có kết quả.',
        );
      }
      if (user.sellerApplicationStatus === 'REJECTED') {
        throw new UnauthorizedException(
          rejectedSellerLoginMessage(user.sellerApplicationNote),
        );
      }
      throw new UnauthorizedException(this.messageService.t('accountBlocked'));
    }
  }
}
