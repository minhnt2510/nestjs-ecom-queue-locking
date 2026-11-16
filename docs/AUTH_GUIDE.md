# NestJS Auth Module - Hướng dẫn luồng hoạt động & cách viết

## 1. Kiến trúc NestJS cơ bản

### Luồng request

```
Client → Controller → Service → PrismaService → Database
                ↓            ↓
              DTO (validate)  Response (return)
```

### Các thành phần chính

| Thành phần | Vai trò | Ví dụ |
|------------|---------|-------|
| **Module** | Đóng gói controller, service, provider thành 1 đơn vị | `AuthModule` |
| **Controller** | Nhận request, gọi service, trả response | `AuthController` |
| **Service** | Chứa business logic | `AuthService` |
| **DTO** | Định nghĩa shape của dữ liệu đầu vào | `RegisterDto` |
| **Provider** | Bất kỳ class nào có `@Injectable()`, được inject qua constructor | `HashingService` |

---

## 2. Thứ tự viết code cho 1 feature (Auth)

### Bước 1 - Khai báo DTO

```typescript
// dto/auth.dto.ts
export class RegisterDto {
  email: string;
  password: string;
  name: string;
  phoneNumber: string;
}
```

**Mục đích:** Định nghĩa kiểu dữ liệu đầu vào cho API. Controller dùng DTO để đọc body request.

### Bước 2 - Viết Service phụ trợ

Ví dụ `HashingService` — mỗi service là 1 class `@Injectable()`, chứa logic nhỏ, tái sử dụng.

```typescript
// services/hashing.service.ts
@Injectable()
export class HashingService {
  async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, 10);
  }
}
```

**Mục đích:** Tách riêng từng nghiệp vụ nhỏ (hash, token, roles) để dễ maintain, test, swap implementation.

### Bước 3 - Viết Business Logic (AuthService)

Service chính inject các service phụ qua constructor:

```typescript
@Injectable()
export class AuthService {
  constructor(
    private readonly hashingService: HashingService,
    private readonly tokenService: TokenService,
    // ... tự động inject, không cần new
  ) {}

  async register(dto: RegisterDto): Promise<{ accessToken: string }> {
    const hashed = await this.hashingService.hash(dto.password);
    // ... business logic
    return { accessToken: '...' };
  }
}
```

**Nguyên tắc:** Controller phải mỏng (thin), service chứa toàn bộ logic.

### Bước 4 - Viết Controller

```typescript
@Controller('auth')         // → prefix /auth
export class AuthController {
  constructor(
    private readonly authService: AuthService,  // inject service
  ) {}

  @Post('register')         // → POST /auth/register
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }
}
```

**Lưu ý:** Controller không chứa logic, chỉ routing + gọi service.

### Bước 5 - Gắn kết trong Module

```typescript
@Module({
  imports: [JwtModule.register({...})],    // import module khác
  controllers: [AuthController],           // đăng ký controller
  providers: [AuthService, HashingService, TokenService, RolesService],  // đăng ký service
})
export class AuthModule {}
```

### Bước 6 - Import vào AppModule (root)

```typescript
@Module({
  imports: [SharedModule, AuthModule],  // AuthModule được import ở đây
})
export class AppModule {}
```

---

## 3. Luồng hoạt động Auth (cụ thể)

### Đăng ký (Register)

```
Request POST /auth/register
  → Controller nhận body → RegisterDto
  → AuthService.register()
      → RolesService.getClientRoleId()    // lấy role USER từ DB
      → HashingService.hash(password)      // hash password
      → PrismaService.user.create()        // tạo user trong DB
      → TokenService.generateAccessToken() // tạo JWT access token
      → TokenService.generateRefreshToken()// tạo refresh token + lưu DB
  → Response { accessToken, refreshToken }
```

### Đăng nhập (Login)

```
Request POST /auth/login
  → Controller → LoginDto
  → AuthService.login()
      → PrismaService.user.findUnique()    // tìm user theo email
      → HashingService.compare()           // so sánh password
      → TokenService.generateAccessToken()
      → TokenService.generateRefreshToken()
  → Response { accessToken, refreshToken }
```

### Refresh Token

```
Request POST /auth/refresh-token
  → Controller → RefreshTokenDto
  → AuthService.refreshToken()
      → TokenService.verifyRefreshToken()  // kiểm tra token còn hạn trong DB
      → TokenService.rotateRefreshToken()  // xóa token cũ, tạo mới
      → TokenService.generateAccessToken() // tạo access token mới
  → Response { accessToken, refreshToken }
```

### Logout

```
Request POST /auth/logout
  → Controller → LogoutDto
  → AuthService.logout()
      → TokenService.deleteRefreshToken()  // xóa refresh token khỏi DB
  → Response { message: "Logged out successfully" }
```

---

## 4. Dependency Injection (DI) trong NestJS

```typescript
// 1. Đánh dấu class là Injectable
@Injectable()
export class HashingService {}

// 2. Inject qua constructor
@Injectable()
export class AuthService {
  constructor(
    private readonly hashingService: HashingService,
    // NestJS tự động tạo instance HashingService và inject vào
  ) {}
}

// 3. Đăng ký trong Module để Nest biết
@Module({
  providers: [AuthService, HashingService],  // tất cả injectable đều phải khai báo ở đây
})
```

**Không cần `new`** — NestJS quản lý vòng đời object. Service là **singleton** mặc định (1 instance cho toàn app).

---

## 5. Tóm tắt quy tắc

| Quy tắc | Giải thích |
|---------|-----------|
| **Module gom nhóm** | 1 feature = 1 module (controller + service + dto + providers) |
| **Controller mỏng** | Chỉ routing, ko logic |
| **Service dày** | Business logic ở đây |
| **DTO định nghĩa đầu vào** | Mỗi API endpoint có DTO riêng |
| **Import module gốc** | Feature module phải được import ở AppModule |
| **Provider phải khai báo** | Mọi class `@Injectable()` phải có trong `providers` của module |
| **Global module** | SharedModule là `@Global()` — ko cần import lại, auto có everywhere |

---

## 6. Luồng tạo 1 feature mới (checklist)

1. `dto/feature.dto.ts` — định nghĩa DTO
2. `services/*.service.ts` — service phụ trợ (nếu có)
3. `feature.service.ts` — business logic chính
4. `feature.controller.ts` — routing
5. `feature.module.ts` — module gom nhóm
6. Import feature module vào `app.module.ts`
