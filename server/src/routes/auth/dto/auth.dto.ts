export class RegisterDto {
  email!: string;
  name!: string;
  password!: string;
  phoneNumber!: string;
}

export class LoginDto {
  email!: string;
  password!: string;
}

export class RefreshTokenDto {
  refreshToken!: string;
}

export class LogoutDto {
  refreshToken!: string;
}
