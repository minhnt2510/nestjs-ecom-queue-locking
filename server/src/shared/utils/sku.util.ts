export function normalizeCode(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function generateSku(
  brandName: string,
  categoryName: string,
  productId: number,
): string {
  const brandCode = normalizeCode(brandName).slice(0, 3) || 'BR';
  const categoryCode = normalizeCode(categoryName).slice(0, 6) || 'GEN';
  return `${brandCode}-${categoryCode}-${String(productId).padStart(6, '0')}`;
}
