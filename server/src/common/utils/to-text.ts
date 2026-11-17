/** Chuyển giá trị bất kỳ thành chuỗi hiển thị; object/mảng thành JSON thay vì "[object Object]". */
export function toText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  )
    return String(value);
  if (typeof value === 'object' && value !== null) return JSON.stringify(value);
  return '';
}
