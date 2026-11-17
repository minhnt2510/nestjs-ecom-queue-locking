import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

type Language = 'vi' | 'en';

interface I18nContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const translations: Record<Language, Record<string, string>> = {
  vi: {
    'nav.home': 'Trang chủ',
    'nav.products': 'Sản phẩm',
    'nav.orders': 'Đơn hàng',
    'nav.seller': 'Kênh bán',
    'nav.admin': 'Quản trị hệ thống',
    'nav.my_orders': 'Đơn hàng của tôi',
    'nav.help': 'Trợ Giúp',
    'nav.search_placeholder': 'Tìm kiếm sản phẩm, thương hiệu, nhà mốt thủ công...',
    'nav.search': 'Tìm kiếm',
    'nav.login': 'Đăng nhập',
    'nav.register': 'Đăng ký',
    'nav.logout': 'Đăng xuất',
    'nav.account': 'Tài khoản của tôi',
    'nav.wishlist': 'Sản phẩm yêu thích',
    'nav.my_reviews': 'Đánh giá của tôi',
    'nav.purchases': 'Đơn mua',
  },
  en: {
    'nav.home': 'Home',
    'nav.products': 'Products',
    'nav.orders': 'Orders',
    'nav.seller': 'Seller Centre',
    'nav.admin': 'Admin System',
    'nav.my_orders': 'My Orders',
    'nav.help': 'Help',
    'nav.search_placeholder': 'Search products, ateliers, handcrafted collections...',
    'nav.search': 'Search',
    'nav.login': 'Login',
    'nav.register': 'Register',
    'nav.logout': 'Logout',
    'nav.account': 'My Account',
    'nav.wishlist': 'Wishlist',
    'nav.my_reviews': 'My Reviews',
    'nav.purchases': 'My Purchases',
  }
};

const I18nContext = createContext<I18nContextType | undefined>(undefined);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem('language') as Language) || 'vi';
  });

  const setLanguage = (lang: Language) => {
    localStorage.setItem('language', lang);
    setLanguageState(lang);
    // Tùy chọn reload để fetch lại các data/thay đổi UI mạnh hơn nếu cần thiết
    // window.location.reload(); 
  };

  const t = (key: string) => {
    return translations[language][key] || translations['vi'][key] || key;
  };

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
}

const defaultContext: I18nContextType = {
  language: 'vi',
  setLanguage: () => {},
  t: (key: string) => translations['vi'][key] || key,
};

export function useTranslation() {
  const context = useContext(I18nContext);
  return context ?? defaultContext;
}
