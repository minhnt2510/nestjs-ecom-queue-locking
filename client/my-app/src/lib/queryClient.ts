import { QueryClient, type InvalidateOptions, type InvalidateQueryFilters, type QueryClientConfig } from '@tanstack/react-query';

/**
 * Khoá query do orval sinh là đường dẫn API đầy đủ: danh sách `['/seller/orders']`, chi tiết `['/seller/orders/334']`.
 * React Query so khớp khoá theo từng phần tử, nên `invalidateQueries({ queryKey: ['/seller/orders'] })` KHÔNG làm mới
 * trang chi tiết → phải tải lại trang mới thấy thay đổi.
 *
 * Client này coi khoá một phần tử dạng chuỗi là TIỀN TỐ ĐƯỜNG DẪN: làm mới `/seller/orders` thì làm mới cả
 * `/seller/orders/334`, `/seller/orders/search`, … (chỉ query đang hiển thị mới tải lại, nên không tốn thêm).
 */
export function createQueryClient(config?: QueryClientConfig) {
  const client = new QueryClient(config);
  const original = client.invalidateQueries.bind(client);
  client.invalidateQueries = ((filters?: InvalidateQueryFilters, options?: InvalidateOptions) => {
    const key = filters?.queryKey;
    if (filters && key && key.length === 1 && typeof key[0] === 'string' && !filters.exact && !filters.predicate) {
      const prefix = key[0].replace(/\/+$/, '');
      const { queryKey: _ignored, ...rest } = filters;
      return original(
        {
          ...rest,
          predicate: (q) => {
            const head = q.queryKey[0];
            return typeof head === 'string' && (head === prefix || head.startsWith(`${prefix}/`) || head.startsWith(`${prefix}?`));
          },
        },
        options,
      );
    }
    return original(filters, options);
  }) as QueryClient['invalidateQueries'];
  return client;
}
