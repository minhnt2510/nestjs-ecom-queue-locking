import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

/**
 * Giới hạn số lần gọi API nhạy cảm (đăng nhập, đăng ký, OTP, quên mật khẩu) để chống dò mật khẩu và spam email.
 * Bộ đếm cửa sổ cố định, lưu trong bộ nhớ của tiến trình — đủ cho một máy chủ; triển khai nhiều máy cần chuyển sang Redis.
 */
export interface RateLimitOptions {
  /** Số lần tối đa trong một cửa sổ */
  limit: number;
  /** Độ dài cửa sổ (giây) */
  windowSec: number;
  /** Đếm thêm theo email trong body (chống dò mật khẩu một tài khoản từ nhiều IP) */
  byEmail?: boolean;
}

export const RATE_LIMIT_KEY = 'rateLimit';
export const RateLimit = (options: RateLimitOptions) =>
  SetMetadata(RATE_LIMIT_KEY, options);

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
const MAX_KEYS = 50_000;

function hit(key: string, windowMs: number, now: number): Bucket {
  let b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    if (buckets.size >= MAX_KEYS) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
      if (buckets.size >= MAX_KEYS) buckets.clear();
    }
    b = { count: 0, resetAt: now + windowMs };
    buckets.set(key, b);
  }
  b.count += 1;
  return b;
}

/** Chỉ dùng cho kiểm thử */
export function resetRateLimits() {
  buckets.clear();
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const opts = this.reflector.get<RateLimitOptions | undefined>(
      RATE_LIMIT_KEY,
      context.getHandler(),
    );
    if (!opts) return true;
    const req = context.switchToHttp().getRequest<Request>();
    const route = `${req.method}:${req.route?.path ?? req.path}`;
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const windowMs = opts.windowSec * 1000;

    // Theo email: đúng `limit`. Theo IP: nới gấp 3 khi có giới hạn theo email (nhiều người dùng chung mạng/NAT).
    const keys: Array<[string, number]> = [
      [`${route}|ip:${ip}`, opts.byEmail ? opts.limit * 3 : opts.limit],
    ];
    const email = (req.body as { email?: unknown } | undefined)?.email;
    if (opts.byEmail && typeof email === 'string' && email)
      keys.push([`${route}|email:${email.trim().toLowerCase()}`, opts.limit]);

    for (const [key, limit] of keys) {
      const b = hit(key, windowMs, now);
      if (b.count > limit) {
        const wait = Math.max(1, Math.ceil((b.resetAt - now) / 1000));
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            message: `Bạn thao tác quá nhiều lần, vui lòng thử lại sau ${wait} giây.`,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
    return true;
  }
}
