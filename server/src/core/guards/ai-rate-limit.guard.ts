import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  pruneRateStore,
  takeRateToken,
  type RateWindow,
} from '../../common/utils/ai-safety.js';
import type { AuthUser } from './auth.guard.js';

/** Mỗi tài khoản (hoặc IP nếu chưa đăng nhập) được gọi các API AI tối đa LIMIT lần trong WINDOW_MS. */
const LIMIT = 20;
const WINDOW_MS = 10 * 60_000;
const store = new Map<string, RateWindow>();
let lastPrune = 0;

@Injectable()
export class AiRateLimitGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser }>();
    const now = Date.now();
    if (now - lastPrune > WINDOW_MS) {
      pruneRateStore(store, now);
      lastPrune = now;
    }
    const key = req.user?.sub
      ? `u:${req.user.sub}`
      : `ip:${req.ip ?? 'unknown'}`;
    const wait = takeRateToken(store, key, now, LIMIT, WINDOW_MS);
    if (wait > 0) {
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: `Bạn dùng trợ lý AI hơi nhiều trong thời gian ngắn. Vui lòng thử lại sau ${wait} giây.`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }
}

/** Gắn giới hạn lượt gọi AI cho route hoặc controller. */
export const AiRateLimit = () => UseGuards(AiRateLimitGuard);
