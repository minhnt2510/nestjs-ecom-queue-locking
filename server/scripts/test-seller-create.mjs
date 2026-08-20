/* Test nhanh luồng tạo sản phẩm seller với payload giống form FE. */
const BASE = 'http://localhost:3000';

async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function main() {
  const login = await api('/auth/login', {
    method: 'POST',
    body: { email: 'seller@test.com', password: '123456' },
  });
  const token = login.data.accessToken;

  const langs = await api('/languages');
  const vi = langs.data.find((l) => l.code === 'vi') ?? langs.data[0];
  console.log('languages array:', Array.isArray(langs.data), 'vi id =', vi?.id);

  const cats = await api('/categories');
  const cat = cats.data.find((c) => c.translations[0]?.name === 'Bàn phím') ?? cats.data[0];
  console.log('category id =', cat?.id);

  const body = {
    basePrice: 1500000,
    virtualPrice: 1200000,
    brandId: 6,
    isPublic: true,
    translations: [
      { languageId: vi.id, name: 'Bàn phím cơ Test RGB', description: 'Bàn phím cơ 60%, switch red, RGB.' },
    ],
    categoryIds: [cat.id],
    variants: [
      { name: 'Màu sắc', options: [{ value: 'Đen' }, { value: 'Trắng' }] },
    ],
    skus: [
      { value: 'Đen', price: 1200000, stock: 5, images: ['https://picsum.photos/seed/kb1/640/640'], optionRefs: [{ variantIndex: 0, optionIndex: 0 }] },
      { value: 'Trắng', price: 1250000, stock: 8, images: ['https://picsum.photos/seed/kb2/640/640'], optionRefs: [{ variantIndex: 0, optionIndex: 1 }] },
    ],
  };

  const created = await api('/manage/products', { method: 'POST', body, token });
  if (created.status !== 201 && created.status !== 200) {
    console.log('CREATE FAILED', created.status, JSON.stringify(created.data));
    return;
  }
  const p = created.data;
  console.log('CREATED #' + p.id, p.sku, '| variants=' + p.variants.length, 'skus=' + p.skus.length);
  console.log('  sku0:', p.skus[0].value, p.skus[0].price, p.skus[0].stock, p.skus[0].images[0]);
  console.log('  sku0 option:', JSON.stringify(p.skus[0].variantOptions));

  // Sửa sản phẩm — đổi giá + thêm stock
  const upd = await api(`/manage/products/${p.id}`, {
    method: 'PATCH',
    token,
    body: {
      basePrice: 1500000,
      virtualPrice: 1100000,
      brandId: 6,
      isPublic: true,
      translations: [{ languageId: vi.id, name: 'Bàn phím cơ Test RGB 2', description: 'Đã cập nhật.' }],
      categoryIds: [cat.id],
      variants: [{ name: 'Màu sắc', options: [{ value: 'Đen' }, { value: 'Trắng' }] }],
      skus: [
        { value: 'Đen', price: 1100000, stock: 10, images: ['https://picsum.photos/seed/kb1/640/640'], optionRefs: [{ variantIndex: 0, optionIndex: 0 }] },
        { value: 'Trắng', price: 1150000, stock: 12, images: ['https://picsum.photos/seed/kb2/640/640'], optionRefs: [{ variantIndex: 0, optionIndex: 1 }] },
      ],
    },
  });
  console.log('UPDATED status:', upd.status, '| name:', upd.data.translations?.[0]?.name, '| stock0:', upd.data.skus?.[0]?.stock);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
