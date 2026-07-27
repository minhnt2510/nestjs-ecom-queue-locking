import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../shared/services/prisma.service.js';
import {
  AuthResponse,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
} from './dto/auth.dto.js';
import { HashingService } from './services/hashing.service.js';
import { RolesService } from './services/roles.service.js';
import { TokenService } from './services/token.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly hashingService: HashingService,
    private readonly tokenService: TokenService,
    private readonly rolesService: RolesService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.prismaService.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email already exists');
    }

    const roleId = await this.rolesService.getClientRoleId();
    const hashedPassword = await this.hashingService.hash(dto.password);

    const user = await this.prismaService.user.create({
      data: {
        email: dto.email,
        name: dto.name,
        password: hashedPassword,
        phoneNumber: dto.phoneNumber,
        roleId,
      },
    });

    const [accessToken, refreshToken] = await Promise.all([
      this.tokenService.generateAccessToken({
        sub: user.id,
        email: user.email,
        roleId: user.roleId,
      }),
      this.tokenService.generateRefreshToken(user.id),
    ]);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phoneNumber: user.phoneNumber,
        avatar: user.avatar,
        status: user.status,
        roleId: user.roleId,
      },
    };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.prismaService.user.findUnique({
      where: { email: dto.email },
    });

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

    const [accessToken, refreshToken] = await Promise.all([
      this.tokenService.generateAccessToken({
        sub: user.id,
        email: user.email,
        roleId: user.roleId,
      }),
      this.tokenService.generateRefreshToken(user.id),
    ]);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phoneNumber: user.phoneNumber,
        avatar: user.avatar,
        status: user.status,
        roleId: user.roleId,
      },
    };
  }

  async refreshToken(
    dto: RefreshTokenDto,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const payload = await this.tokenService.verifyRefreshToken(
      dto.refreshToken,
    );
    const newRefreshToken = await this.tokenService.rotateRefreshToken(
      dto.refreshToken,
      payload.sub,
    );

    const user = await this.prismaService.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const accessToken = await this.tokenService.generateAccessToken({
      sub: user.id,
      email: user.email,
      roleId: user.roleId,
    });

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(dto: LogoutDto): Promise<{ message: string }> {
    await this.tokenService.deleteRefreshToken(dto.refreshToken);
    return { message: 'Logged out successfully' };
  }
}
