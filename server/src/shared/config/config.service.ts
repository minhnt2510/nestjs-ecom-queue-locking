import { Injectable, Logger } from '@nestjs/common';
import { envSchema, type Env } from './env.schema.js';

@Injectable()
export class ConfigService {
  private readonly env: Env;
  private readonly logger = new Logger(ConfigService.name);

  constructor() {
    const result = envSchema.safeParse(process.env);
    if (!result.success) {
      this.logger.error('Environment variable validation failed');
      for (const issue of result.error.issues) {
        this.logger.error(`  ${issue.path.join('.')}: ${issue.message}`);
      }
      throw new Error(`Environment validation failed: ${result.error.message}`);
    }
    this.env = result.data;
  }

  get<T extends keyof Env>(key: T): Env[T] {
    return this.env[key];
  }
}
