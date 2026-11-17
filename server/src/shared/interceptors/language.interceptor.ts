import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { Request } from 'express';
import { Lang, LanguageContext } from '../language/language-context.js';

@Injectable()
export class LanguageInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<Request>();

    // Priority: query ?lang= -> header Accept-Language -> default 'vi'
    let lang: Lang = 'vi';

    if (
      request.query.lang &&
      (request.query.lang === 'vi' || request.query.lang === 'en')
    ) {
      lang = request.query.lang as Lang;
    } else {
      const acceptLanguage = request.headers['accept-language'];
      if (acceptLanguage && acceptLanguage.toLowerCase().startsWith('en')) {
        lang = 'en';
      }
    }

    return LanguageContext.run(lang, () => {
      return next.handle();
    });
  }
}
