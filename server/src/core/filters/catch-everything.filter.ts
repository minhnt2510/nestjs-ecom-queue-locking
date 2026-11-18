import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';

@Catch()
export class CatchEverythingFilter implements ExceptionFilter {
  private readonly logger = new Logger(CatchEverythingFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const body =
      exception instanceof HttpException
        ? exception.getResponse()
        : { statusCode: status, message: 'Internal server error' };

    if (status >= Number(HttpStatus.INTERNAL_SERVER_ERROR)) {
      this.logger.error(
        exception instanceof Error ? exception.stack : String(exception),
      );
      // Lỗi serialize response (nestjs-zod): in chi tiết field lệch để sửa DTO.
      const zodError = (
        exception as { getZodError?: () => unknown } | null
      )?.getZodError?.();
      if (zodError) this.logger.error(JSON.stringify(zodError));
    } else {
      this.logger.warn(`4xx Error: ${JSON.stringify(body)}`);
    }

    response.status(status).json(body);
  }
}
