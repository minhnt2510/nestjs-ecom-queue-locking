import { AsyncLocalStorage } from 'async_hooks';

export type Lang = 'vi' | 'en';

export const LanguageContext = new AsyncLocalStorage<Lang>();

export function getCurrentLang(): Lang {
  return LanguageContext.getStore() || 'vi';
}
