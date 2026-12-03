import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/locales/en.json';
import vi from '@/locales/vi.json';

export const LANGUAGES = ['vi', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

const STORAGE_KEY = 'language';

function initialLanguage(): Language {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === 'en' ? 'en' : 'vi';
}

void i18n.use(initReactI18next).init({
  resources: { vi: { translation: vi }, en: { translation: en } },
  lng: initialLanguage(),
  fallbackLng: 'vi',
  interpolation: { escapeValue: false },
  // Nạp đồng bộ để các hằng số cấp module (nhãn trạng thái, danh sách lựa chọn...) dịch được ngay khi import.
  initAsync: false,
});

i18n.on('languageChanged', (lng) => {
  localStorage.setItem(STORAGE_KEY, lng);
  document.documentElement.lang = lng;
});
document.documentElement.lang = i18n.language;

/**
 * Dịch theo khóa, dùng được cả trong component lẫn hằng số cấp module.
 * Đổi ngôn ngữ thì nạp lại trang (xem setLanguage) để mọi chuỗi đã dịch được tính lại.
 */
export function tr(key: string, options?: Record<string, unknown>): string {
  return options ? i18n.t(key, options) : i18n.t(key);
}

/** Đổi ngôn ngữ giao diện: lưu lựa chọn rồi nạp lại trang. */
export function setLanguage(lng: Language) {
  if (lng === i18n.language) return;
  localStorage.setItem(STORAGE_KEY, lng);
  window.location.reload();
}

export default i18n;
