# Luồng Dữ Liệu - Khoa Luận Tốt Nghiệp

## Cấu trúc thư mục

```
server/
├── prisma/schema.prisma            # Schema DB
├── src/
│   ├── main.ts                     # Entry point
│   ├── app.module.ts               # Root module
│   ├── app.controller.ts           # Health check
│   ├── app.service.ts
│   ├── shared/                     # Global infrastructure
│   │   ├── config/
│   │   │   ├── config.module.ts
│   │   │   ├── config.service.ts   # Env validation service
│   │   │   └── env.schema.ts       # Zod schema cho env
│   │   ├── services/
│   │   │   └── prisma.service.ts   # PrismaClient wrapper
│   │   ├── repositories/           # Data access layer
│   │   │   ├── base.repository.ts
│   │   │   ├── user.repository.ts
│   │   │   ├── role.repository.ts
│   │   │   ├── refresh-token.repository.ts
│   │   │   └── verification-code.repository.ts
│   │   ├── pipe/
│   │   │   └── custom-zod-validate.pipe.ts
│   │   ├── constants/
│   │   │   └── role.constants.ts
│   │   └── shared.module.ts
│   └── routes/auth/                # Feature module
│       ├── auth.module.ts
│       ├── auth.controller.ts      # Endpoints
│       ├── auth.service.ts         # Business logic
│       ├── dto/
│       │   ├── auth.dto.ts         # Register, Login, Token DTOs
│       │   └── otp.dto.ts          # OTP DTOs
│       └── services/
│           ├── hashing.service.ts   # bcrypt
│           ├── token.service.ts     # JWT
│           ├── roles.service.ts     # Role lookup
│           └── otp.service.ts       # OTP logic
```

---

## 1. Khởi động App

```
main.ts
│
├── import 'dotenv/config'          ─── Load .env vào process.env
├── NestFactory.create(AppModule)   ─── Khởi tạo NestJS container
│     └── AppModule
│           ├── SharedModule (Global)
│           │     ├── ConfigModule (Global)
│           │     │     └── ConfigService ─── validate env bằng Zod schema
│           │     ├── PrismaService  ─── connect DB
│           │     ├── UserRepository
│           │     ├── RoleRepository
│           │     ├── RefreshTokenRepository
│           │     └── VerificationCodeRepository
│           └── AuthModule
│                 ├── JwtModule
│                 ├── AuthController
│                 ├── AuthService, HashingService, TokenService, RolesService, OtpService
│                 ├── CustomZodValidatePipe (global)
│                 └── ZodSerializerInterceptor (global)
│
├── app.get(ConfigService)          ─── Lấy PORT từ config đã validate
└── app.listen(PORT)                ─── Start server
```

### env.schema.ts — Các biến môi trường

| Variable | Default | Ghi chú |
|---|---|---|
| `PORT` | 3000 | |
| `DATABASE_URL` | required | |
| `JWT_SECRET` | fallback dev | min 32 ký tự |
| `JWT_REFRESH_SECRET` | fallback dev | min 32 ký tự |
| `OTP_EXPIRES_IN` | 5m | |
| `JWT_EXPIRES_IN` | 15m | |
| `JWT_REFRESH_EXPIRES_IN` | 7d | |

---

## 2. Module Hierarchy

```
AppModule
├── SharedModule (Global)
│     ├── ConfigModule (Global) → ConfigService
│     ├── PrismaService
│     ├── UserRepository
│     ├── RoleRepository
│     ├── RefreshTokenRepository
│     └── VerificationCodeRepository
│
├── AuthModule
│     ├── JwtModule
│     ├── AuthController
│     ├── AuthService
│     │     ├── UserRepository
│     │     ├── HashingService
│     │     ├── TokenService
│     │     └── RolesService
│     ├── HashingService
│     │     └── bcrypt
│     ├── TokenService
│     │     ├── JwtService
│     │     └── RefreshTokenRepository
│     ├── RolesService
│     │     └── RoleRepository
│     ├── OtpService
│     │     ├── VerificationCodeRepository
│     │     └── ConfigService
│     ├── CustomZodValidatePipe (global)
│     └── ZodSerializerInterceptor (global)
│
└── AppController + AppService (GET /)
```

**Quan trọng:** `SharedModule` là `@Global()` → tất cả repository/service trong đó có sẵn toàn app, không cần import lại.

---

## 3. API Endpoints

### Auth — `/auth`

| Method | Path | DTO | Handler | Mục đích |
|---|---|---|---|---|
| POST | /auth/register | RegisterDto | authService.register() | Đăng ký |
| POST | /auth/login | LoginDto | authService.login() | Đăng nhập |
| POST | /auth/refresh-token | RefreshTokenDto | authService.refreshToken() | Refresh token |
| POST | /auth/logout | LogoutDto | authService.logout() | Đăng xuất |
| POST | /auth/send-otp | SendOtpDto | otpService.sendOtp() | Gửi mã OTP |
| POST | /auth/verify-otp | VerifyOtpDto | otpService.verifyOtp() | Xác thực OTP |

---

## 4. Luồng Đăng Ký (Register)

```mermaid
flowchart TD
    A["POST /auth/register<br/>{ email, name, password, confirmPassword, phoneNumber }"]
    B["CustomZodValidatePipe<br/>Validate RegisterDto"]
    C["AuthController.register()"]
    D["AuthService.register()"]
    E["UserRepository.findByEmail(email)"]
    F{"Email tồn tại?"}
    G["Throw ConflictException"]
    H["RolesService.getClientRoleId()"]
    I["RoleRepository.findByName('USER')"]
    J{"Tìm thấy role?"}
    K["Throw NotFoundException"]
    L["HashingService.hash(password)<br/>bcrypt, 10 rounds"]
    M["UserRepository.create({<br/>email, name, password, phoneNumber,<br/>role: { connect: { id } }<br/>})"]
    N["TokenService.generateAccessToken({ sub, email, roleId })<br/>→ JWT signAsync, expiresIn: 15m"]
    O["TokenService.generateRefreshToken(userId)<br/>→ JWT signAsync, expiresIn: 7d<br/>→ RefreshTokenRepository.create()"]
    P["ZodSerializerInterceptor<br/>Strip fields not in AuthResponseDto"]
    Q["200 OK<br/>{ accessToken, refreshToken, user }"]

    A --> B --> C --> D
    D --> E --> F
    F -- "Có" --> G
    F -- "Không" --> H
    H --> I --> J
    J -- "Không" --> K
    J -- "Có" --> L
    L --> M
    M --> N
    N --> O
    O --> P --> Q
```

### Chi tiết từng bước:

1. **Validate** — `CustomZodValidatePipe` kiểm tra `RegisterDto`: email format, password ≥ 6, confirmPassword phải khớp password, phoneNumber 10-15 ký tự, `.strict()` từ chối field lạ.

2. **Kiểm tra email** — `UserRepository.findByEmail()` → `prisma.user.findUnique`
   - Nếu đã tồn tại → `ConflictException('Email already exists')`

3. **Lấy role client** — `RolesService.getClientRoleId()` → `RoleRepository.findByName('USER')` → `prisma.role.findFirst`
   - Nếu không có role 'USER' trong DB (chưa seed) → `NotFoundException`

4. **Hash password** — `HashingService.hash()` → `bcrypt.hash(plain, 10)`

5. **Tạo user** — `UserRepository.create()` → `prisma.user.create`

6. **Tạo tokens:**
   - **Access token:** `JwtService.signAsync({ sub, email, roleId }, { expiresIn: '15m' })`
   - **Refresh token:** `JwtService.signAsync({ sub: userId }, { expiresIn: '7d' })` + lưu vào DB `RefreshToken` với `expiresAt = now + 7d`

7. **Serialize response** — `ZodSerializerInterceptor` tự động loại bỏ field không có trong `AuthResponseDto` (vd: `password`, `totpSecret`)

---

## 5. Luồng Đăng Nhập (Login)

```mermaid
flowchart TD
    A["POST /auth/login<br/>{ email, password }"]
    B["AuthController.login()"]
    C["AuthService.login()"]
    D["UserRepository.findByEmail(email)"]
    E{"Tìm thấy user?"}
    F["Throw UnauthorizedException<br/>'Invalid credentials'"]
    G["HashingService.compare(password, hash)<br/>bcrypt.compare()"]
    H{"Đúng password?"}
    I["Generate access token + refresh token<br/>(giống register)"]
    J["200 OK<br/>{ accessToken, refreshToken, user }"]

    A --> B --> C --> D --> E
    E -- "Không" --> F
    E -- "Có" --> G --> H
    H -- "Sai" --> F
    H -- "Đúng" --> I --> J
```

**Ghi chú:** `LoginDto` là plain class, không có Zod validation → có thể là gap (thiếu validate đầu vào).

---

## 6. Luồng Refresh Token

```mermaid
flowchart TD
    A["POST /auth/refresh-token<br/>{ refreshToken }"]
    B["AuthService.refreshToken()"]
    C["TokenService.verifyRefreshToken()"]
    D["RefreshTokenRepository.findByToken(token)"]
    E{"Token tồn tại<br/>và chưa hết hạn?"}
    F["Throw UnauthorizedException"]
    G["JwtService.verifyAsync(token)"]
    H["TokenService.rotateRefreshToken(oldToken, userId)"]
    I["RefreshTokenRepository.deleteByToken(oldToken)"]
    J["TokenService.generateRefreshToken(userId)<br/>→ JWT + lưu DB"]
    K["UserRepository.findById(sub)"]
    L{"User tồn tại?"}
    M["Throw UnauthorizedException<br/>'User not found'"]
    N["TokenService.generateAccessToken()"]
    O["200 OK<br/>{ accessToken, refreshToken: new, user }"]

    A --> B --> C --> D --> E
    E -- "Không" --> F
    E -- "Có" --> G --> H
    H --> I --> J --> K --> L
    L -- "Không" --> M
    L -- "Có" --> N --> O
```

**Lưu ý:** Old token bị xóa trước khi tạo mới → nếu tạo mới thất bại, user mất cả token cũ lẫn mới (atomicity issue).

---

## 7. Luồng Đăng Xuất (Logout)

```
POST /auth/logout { refreshToken }
  → AuthService.logout()
    → TokenService.deleteRefreshToken()
      → RefreshTokenRepository.deleteManyByToken()
        → prisma.refreshToken.deleteMany
  ← { message: 'Logged out successfully' }
```

---

## 8. Luồng OTP

### Gửi OTP

```mermaid
flowchart TD
    A["POST /auth/send-otp<br/>{ email, type: 'REGISTER' | 'PASSWORD_RESET' }"]
    B["CustomZodValidatePipe<br/>Validate SendOtpDto"]
    C["OtpService.sendOtp(email, type)"]
    D["VerificationCodeRepository<br/>.deleteByEmailAndType(email, type)<br/>→ Xóa code cũ"]
    E["generateCode()<br/>→ 6 chữ số ngẫu nhiên"]
    F["ConfigService.get('OTP_EXPIRES_IN')<br/>→ '5m'"]
    G["ms(expiresIn)<br/>→ parse string sang ms"]
    H["expiresAt = Date.now() + ms<br/>→ thời điểm hết hạn"]
    I["VerificationCodeRepository.create({<br/>email, code, type, expiresAt<br/>})"]
    J["Logger.log(`OTP: ${code}`)<br/>(chỉ log, chưa gửi email thật)"]
    K["200 OK<br/>{ message: 'OTP sent successfully' }"]

    A --> B --> C --> D --> E
    E --> F --> G --> H
    H --> I --> J --> K
```

### Xác thực OTP

```mermaid
flowchart TD
    A["POST /auth/verify-otp<br/>{ email, code, type }"]
    B["CustomZodValidatePipe<br/>Validate VerifyOtpDto"]
    C["OtpService.verifyOtp(email, code, type)"]
    D["VerificationCodeRepository<br/>.findValid(email, code, type)<br/>→ WHERE email=? AND code=? AND type=? AND expiresAt > NOW()"]
    E{"Tìm thấy code<br/>còn hạn?"}
    F["VerificationCodeRepository<br/>.deleteByEmailAndType(email, type)<br/>→ Xóa code (không cho reuse)"]
    G["200 OK<br/>{ valid: true }"]
    H["200 OK<br/>{ valid: false }"]

    A --> B --> C --> D --> E
    E -- "Có" --> F --> G
    E -- "Không" --> H
```

### Bảng VerificationCode (Prisma)

| Column | Type | Ghi chú |
|---|---|---|
| id | Int | PK, autoincrement |
| email | String | Email người dùng |
| code | String | Mã 6 số |
| type | VerificationCodeType | REGISTER / PASSWORD_RESET |
| expiresAt | DateTime | Thời điểm hết hạn |
| createdAt | DateTime | auto now() |

Index: `@@index([email, code, type])`

---

## 9. Repository Pattern

Tất cả repository đều kế thừa `BaseRepository`:

```
BaseRepository
  └─ constructor(protected prisma: PrismaService)
```

| Repository | Methods | Prisma Model |
|---|---|---|
| `UserRepository` | findByEmail, findById, create | user |
| `RoleRepository` | findByName | role |
| `RefreshTokenRepository` | create, findByToken, deleteByToken, deleteManyByToken | refreshToken |
| `VerificationCodeRepository` | create, findValid, deleteByEmailAndType | verificationCode |

---

## 10. Global Pipe & Interceptor

### CustomZodValidatePipe (APP_PIPE)
- Dùng `createZodValidationPipe` từ `nestjs-zod`
- Bắt lỗi Zod, trả về format: `{ message: 'Validation failed', errors: [{ field, message }] }`

### ZodSerializerInterceptor (APP_INTERCEPTOR)
- Dùng `ZodSerializerInterceptor` từ `nestjs-zod`
- Tự động strip field không có trong response DTO (vd: password, totpSecret)

Cả 2 được register ở `AuthModule` nhưng dùng `APP_PIPE` / `APP_INTERCEPTOR` → global scope.

---

## 11. Database Schema (các model chính)

### User
```
id, email (unique), name, password, phoneNumber,
avatar?, totpSecret?, status (ACTIVE/BLOCKED),
roleId → Role, createdById?, updatedById?, deletedAt?
```

### RefreshToken
```
token (unique), userId → User, expiresAt
```

### VerificationCode
```
email, code, type (REGISTER/PASSWORD_RESET), expiresAt
```

### Audit pattern
Hầu hết model đều có `createdById`, `updatedById`, `deletedAt` cho soft-delete và audit trail.

---

## 12. Lưu ý quan trọng

1. **LoginDto, RefreshTokenDto, LogoutDto không có Zod validation** — là plain class, `CustomZodValidatePipe` chỉ hoạt động với class extend `createZodDto()`
2. **OTP hiện chỉ log ra console** — chưa tích hợp gửi email/SMS
3. **Cần seed role 'USER'** trước khi đăng ký — `RolesService.getClientRoleId()` throw `NotFoundException` nếu chưa có
4. **Refresh token rotation** — old token bị xóa trước khi tạo mới, nếu tạo mới fail → mất token
5. **JWT secret** trong `AuthModule` dùng `process.env.JWT_SECRET` trực tiếp (không qua ConfigService)
