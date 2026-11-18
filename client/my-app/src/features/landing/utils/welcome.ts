const KEY = 'welcomeSeen';

/** Khách lần đầu vào trang chủ sẽ được đưa tới trang giới thiệu một lần. */
export function hasSeenWelcome(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true;
  }
}

export function markWelcomeSeen(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // trình duyệt chặn storage: bỏ qua
  }
}
