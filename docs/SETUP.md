# Hướng dẫn Setup Dự án NestJS Ecommerce từ A đến Z

## Giới thiệu

Đây là tài liệu mô tả chi tiết cách setup dự án **nestjs-ecom-queue-locking_KhoaLuan** - một dự án NestJS được khởi tạo dựa trên cấu trúc đã học từ thư mục `learn-nestjs/crud`. Mục tiêu là xây dựng một nền tảng vững chắc cho một dự án ecommerce với các tính năng như queue, locking, và các module mở rộng sau này.

---

## I. Những Package Đã Cài Đặt

### 1. Dependencies (Production)

| Package | Version | Mục đích |
|---------|---------|----------|
| `@nestjs/common` | ^11.0.1 | Core NestJS: chứa decorators, guards, pipes, interceptors, modules |
| `@nestjs/core` | ^11.0.1 | Lõi của NestJS framework, xử lý IoC container, lifecycle |
| `@nestjs/platform-express` | ^11.0.1 | Tích hợp Express làm HTTP server mặc định |
| `@prisma/client` | ^7.9.0 | Prisma ORM client - query database type-safe |
| `dotenv` | ^16.4.7 | Load biến môi trường từ file `.env` |
| `reflect-metadata` | ^0.2.2 | Thư viện bắt buộc cho decorators trong TypeScript |
| `rxjs` | ^7.8.1 | Reactive extensions cho JavaScript - NestJS dùng cho xử lý bất đồng bộ |

### 2. Dev Dependencies

| Package | Version | Mục đích |
|---------|---------|----------|
| `@nestjs/cli` | ^11.0.0 | CLI để generate code, build, chạy dev server |
| `@nestjs/schematics` | ^11.0.0 | Blueprint cho CLI generate module/controller/service |
| `@nestjs/testing` | ^11.0.1 | Testing utilities cho unit test và e2e test |
| `prisma` | ^7.9.0 | Prisma CLI: migrate, generate, studio |
| `typescript` | ^5.7.3 | TypeScript compiler |
| `jest` | ^30.0.0 | Testing framework |
| `ts-jest` | ^29.2.5 | TypeScript transformer cho Jest |
| `eslint` | ^9.18.0 | Linter |
| `prettier` | ^3.4.2 | Formatter |
| Các `@types/*` | - | Type definitions cho TypeScript |

---

## II. Quy Trình Setup Từ A đến Z

### Bước 1: Khởi tạo NestJS Project

```bash
npx @nestjs/cli@11 new nestjs-ecom-queue-locking_KhoaLuan --package-manager npm --skip-git --language TypeScript
```

**Giải thích:**
- `@nestjs/cli@11`: Dùng NestJS CLI phiên bản 11
- `new`: Tạo project mới
- `--package-manager npm`: Dùng npm để quản lý package
- `--skip-git`: Bỏ qua init git (tự quản lý sau)
- `--language TypeScript`: Dùng TypeScript

CLI sẽ tự động tạo:
- Cấu trúc thư mục `src/`
- File config: `tsconfig.json`, `tsconfig.build.json`, `nest-cli.json`, `eslint.config.mjs`, `.prettierrc`
- `package.json` với đầy đủ dependencies
- Source mẫu: `main.ts`, `app.module.ts`, `app.controller.ts`, `app.service.ts`

### Bước 2: Cài đặt Prisma ORM

```bash
# Cài Prisma client (production)
npm install @prisma/client dotenv

# Cài Prisma CLI (dev)
npm install -D prisma

# Khởi tạo Prisma với SQLite
npx prisma init --datasource-provider sqlite
```

**Tại sao dùng Prisma?**
- **Type-safe**: Tự động sinh type từ schema database
- **Auto-completion**: IDE hỗ trợ đầy đủ khi query
- **Migration**: Quản lý schema database qua migration files
- **Flexible**: Hỗ trợ nhiều database (SQLite, PostgreSQL, MySQL,...)

**Tại sao dùng SQLite?**
- Dễ setup, không cần cài database server riêng
- Phù hợp cho development và học tập
- File `.db` được tạo tự động, dễ dàng xóa và tạo lại

### Bước 3: Cấu hình Prisma

File `prisma/schema.prisma` sau khi init:

```prisma
generator client {
  provider = "prisma-client"
  output   = "../generated/prisma"
}

datasource db {
  provider = "sqlite"
}

model User {
  id        Int       @id @default(autoincrement())
  email     String    @unique
  name      String?
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  posts     Post[]
}
```

**Lưu ý về Prisma v7:**
- Prisma v7 dùng cấu hình mới với `prisma.config.ts` thay vì `env()` trong schema
- Generator output: `../generated/prisma` - client được sinh ra ở thư mục `generated/prisma/`
- Import PrismaClient: `import { PrismaClient } from '../../../generated/prisma/client.js'`

### Bước 4: Generate Prisma Client & Push Database

```bash
# Generate Prisma client code
npx prisma generate

# Push schema lên database (tạo bảng)
npx prisma db push
```

Sau bước này, thư mục `generated/prisma/` sẽ chứa Prisma Client với đầy đủ type definitions cho models.

### Bước 5: Cấu hình TypeScript

File `tsconfig.json` được config sẵn bởi NestJS CLI. Một số option quan trọng:

```json
{
  "compilerOptions": {
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "target": "ES2023"
  }
}
```

- `emitDecoratorMetadata` + `experimentalDecorators`: **BẮT BUỘC** cho NestJS hoạt động (dependency injection qua decorators)
- `module: "nodenext"`: Cho phép import ESM và CJS linh hoạt

### Bước 6: Cấu trúc Thư mục Dự án

```
nestjs-ecom-queue-locking_KhoaLuan/
├── prisma/
│   ├── schema.prisma          # Schema database
│   ├── migrations/            # migration files (khi chạy prisma migrate)
│   └── dev.db                 # SQLite database file
├── prisma.config.ts           # Prisma config (load env, schema path)
├── generated/
│   └── prisma/               # Prisma client generated (đã ignore trong .gitignore)
├── src/
│   ├── main.ts                # Entry point
│   ├── app.module.ts          # Root module
│   ├── app.controller.ts      # Root controller
│   ├── app.service.ts         # Root service
│   ├── shared/                # SHARED MODULE (dùng chung toàn bộ app)
│   │   ├── shared.module.ts   # Shared module definition
│   │   ├── services/          # Shared services (PrismaService,...)
│   │   ├── constants/         # Hằng số
│   │   ├── decorators/        # Custom decorators
│   │   ├── guards/            # Guards (authentication, authorization)
│   │   ├── interceptor/       # Interceptors (logging, transform)
│   │   ├── models/            # Shared models/types
│   │   └── types/             # TypeScript type definitions
│   └── routes/                # Feature modules (theo tính năng)
│       └── posts/             # Ví dụ: posts module
│           ├── posts.module.ts
│           ├── posts.controller.ts
│           └── posts.service.ts
├── test/                      # E2E tests
├── .env                       # Biến môi trường (đã ignore)
├── .gitignore
├── .prettierrc
├── eslint.config.mjs
├── nest-cli.json
├── package.json
├── tsconfig.json
└── tsconfig.build.json
```

---

## III. Shared Module - Giải Thích Chi Tiết

### Shared Module là gì?

**Shared Module** là một module đặc biệt trong NestJS được đánh dấu `@Global()`, có nhiệm vụ:

1. **Cung cấp services dùng chung** cho toàn bộ ứng dụng
2. **Tránh duplicate code** - không cần import lại module ở mỗi feature module
3. **Quản lý tập trung** các kết nối, config, và tiện ích dùng chung

### Code của Shared Module

```typescript
// src/shared/shared.module.ts
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './services/prisma.service';

const sharedServices = [PrismaService];

@Global()
@Module({
  providers: sharedServices,
  exports: sharedServices,
})
export class SharedModule {}
```

**Giải thích:**
- `@Global()`: Biến module này thành **global module** - tất cả module khác đều có thể inject services từ đây mà không cần import
- `providers`: Đăng ký PrismaService vào NestJS IoC container
- `exports`: Chia sẻ PrismaService ra ngoài để module khác dùng được

### Code của PrismaService

```typescript
// src/shared/services/prisma.service.ts
import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '../../../generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  async onModuleInit() {
    await this.$connect();
  }
}
```

**Giải thích:**
- `extends PrismaClient`: Kế thừa toàn bộ khả năng query từ Prisma
- `implements OnModuleInit`: Hook lifecycle của NestJS - tự động kết nối database khi module khởi tạo
- `this.$connect()`: Mở kết nối đến database

### Tại sao cần Shared Module?

1. **PrismaService cần là Singleton**: Chỉ nên có 1 instance PrismaClient trong toàn app để quản lý connection pool hiệu quả. Shared Module + `@Global()` đảm bảo điều này.

2. **Mở rộng dễ dàng**: Sau này khi cần thêm services dùng chung (redis service, email service, s3 service...), chỉ cần thêm vào mảng `sharedServices` trong shared module.

3. **Clean architecture**: Các feature modules (auth, product, cart...) không cần quan tâm PrismaService được tạo thế nào, chỉ cần inject và dùng.

4. **Lifecycle management**: PrismaService có thể implement `OnModuleDestroy` để đóng kết nối khi app shutdown.

---

## IV. Cách Chạy Dự Án

```bash
# Development mode (watch mode)
npm run start:dev

# Production build
npm run build
npm run start:prod

# Prisma Studio (quản lý database qua GUI)
npx prisma studio

# Generate Prisma client sau khi thay đổi schema
npx prisma generate

# Tạo migration mới khi thay đổi model
npx prisma migrate dev --name ten_migration
```

---

## V. Kiến Trúc Module Trong NestJS

### Các Loại Module Trong Dự Án

```
AppModule (Root)
├── SharedModule (Global)
│   └── PrismaService (Injectable)
├── Routes (Feature Modules)
│   ├── AuthModule
│   ├── ProductModule
│   ├── CartModule
│   └── OrderModule
└── Other Modules
    ├── QueueModule (BullMQ)
    └── CacheModule (Redis)
```

### Nguyên Tắc

- **Feature Modules**: Gom theo tính năng nghiệp vụ (auth, product, cart, order...)
- **Shared Module**: Services, guards, decorators, pipes dùng chung
- **Mỗi route module** gồm: controller (API endpoints), service (business logic), module (NestJS module definition)

### Ví dụ cấu trúc một route module (posts):

```typescript
// src/routes/posts/posts.module.ts
import { Module } from '@nestjs/common';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';

@Module({
  controllers: [PostsController],
  providers: [PostsService],
})
export class PostsModule {}
```

```typescript
// src/routes/posts/posts.controller.ts
import { Controller, Get } from '@nestjs/common';
import { PostsService } from './posts.service';

@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @Get()
  async findAll() {
    return this.postsService.findAll();
  }
}
```

```typescript
// src/routes/posts/posts.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/services/prisma.service';

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.post.findMany();
  }
}
```

**Lưu ý**: Vì `SharedModule` là global nên `PrismaService` có thể được inject trực tiếp vào `PostsService` mà **không cần import SharedModule trong PostsModule**. Đây là lợi ích chính của `@Global()`.

---

## VI. Lộ Trình Phát Triển Dự Án

1. **Giai đoạn 1 - Foundation**: Setup project, Prisma, Shared Module ✅ **(ĐÃ XONG)**
2. **Giai đoạn 2 - Authentication**: Auth module với JWT, roles, permissions
3. **Giai đoạn 3 - Core Features**: Product, Category, Brand, Cart, Order
4. **Giai đoạn 4 - Nâng cao**: Queue (BullMQ), Locking (Redlock), Cache (Redis)
5. **Giai đoạn 5 - Hoàn thiện**: Testing, Deployment, Monitoring

---

## VII. Troubleshooting

### Lỗi: "Cannot find module '../../generated/prisma/client'"
```bash
# Giải pháp: Generate lại Prisma client
npx prisma generate
```

### Lỗi: "PrismaClientInitializationError"
```bash
# Kiểm tra DATABASE_URL trong .env
# Chạy db push để tạo database
npx prisma db push
```

### Lỗi khi build: "Experimental support for decorators"
```bash
# Kiểm tra trong tsconfig.json đã có:
# "experimentalDecorators": true
# "emitDecoratorMetadata": true
```
