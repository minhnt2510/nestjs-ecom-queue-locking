import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { DeviceRepository } from '../../shared/repositories/device.repository.js';
import { UserRepository } from '../../shared/repositories/user.repository.js';
import {
  AuthResponse,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
} from './dto/auth.dto.js';
import { HashingService } from './services/hashing.service.js';
import { GoogleProfile } from './services/google-auth.service.js';
import { RolesService } from './services/roles.service.js';
import { TokenService } from './services/token.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: UserRepository,
    private readonly hashingService: HashingService,
    private readonly tokenService: TokenService,
    private readonly rolesService: RolesService,
    private readonly deviceRepository: DeviceRepository,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.authRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already exists');
    }

    const roleId = await this.rolesService.getClientRoleId();
    const hashedPassword = await this.hashingService.hash(dto.password);

    const user = await this.authRepository.create({
      email: dto.email,
      name: dto.name,
      password: hashedPassword,
      phoneNumber: dto.phoneNumber,
      role: { connect: { id: roleId } },
    });

    const [accessToken, refreshToken] = await Promise.all([
      this.tokenService.generateAccessToken({
        sub: user.id,
        email: user.email,
        roleId: user.roleId,
      }),
      this.tokenService.generateRefreshToken(user.id),
    ]);

    return { accessToken, refreshToken, user };
  }

  async login(
    dto: LoginDto,
    ip: string,
    userAgent: string,
  ): Promise<AuthResponse> {
    const user = await this.authRepository.findByEmail(dto.email);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isValid = await this.hashingService.compare(
      dto.password,
      user.password,
    );
    if (!isValid) {
      throw new UnauthorizedException('Invalid credentials');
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
      }),
      this.tokenService.generateRefreshToken(user.id),
    ]);

    return { accessToken, refreshToken, deviceToken, user };
  }

  async refreshToken(dto: RefreshTokenDto): Promise<AuthResponse> {
    const payload = await this.tokenService.verifyRefreshToken(
      dto.refreshToken,
    );
    const newRefreshToken = await this.tokenService.rotateRefreshToken(
      dto.refreshToken,
      payload.sub,
    );

    const user = await this.authRepository.findById(payload.sub);

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const accessToken = await this.tokenService.generateAccessToken({
      sub: user.id,
      email: user.email,
      roleId: user.roleId,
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

  async googleLogin(
    profile: GoogleProfile,
    ip: string,
    userAgent: string,
  ): Promise<AuthResponse> {
    let user = await this.authRepository.findByEmail(profile.email);

    if (!user) {
      const roleId = await this.rolesService.getClientRoleId();
      user = await this.authRepository.create({
        email: profile.email,
        name: profile.name,
        password: randomUUID(),
        phoneNumber: '0000000000',
        googleId: profile.googleId,
        role: { connect: { id: roleId } },
      });
    } else if (!user.googleId) {
      user = await this.authRepository.updateGoogleId(user.id, profile.googleId);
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
      }),
      this.tokenService.generateRefreshToken(user.id),
    ]);

    return { accessToken, refreshToken, deviceToken, user };
  }

  async logout(dto: LogoutDto): Promise<{ message: string }> {
    await this.tokenService.deleteRefreshToken(dto.refreshToken);
    return { message: 'Logged out successfully' };
  }
}
