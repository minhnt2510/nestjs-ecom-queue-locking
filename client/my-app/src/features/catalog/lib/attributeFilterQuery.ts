import { publicCatalogControllerFilters } from '../../../api/hooks';

export const catalogFiltersQuery = (categoryId: number) => ({
  queryKey: ['/catalog/categories', categoryId, 'attributes'],
  queryFn: () => publicCatalogControllerFilters(categoryId).then((r) => r.data),
  staleTime: 600_000,
});
