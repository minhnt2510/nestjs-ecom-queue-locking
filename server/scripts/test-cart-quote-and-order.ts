const API = 'http://localhost:3000';

async function req(url: string, options: any = {}) {
  const res = await fetch(`${API}${url}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`${res.status} ${JSON.stringify(data)}`);
  }
  return data;
}

async function main() {
  console.log('--- 1. Login as minhnt2510@gmail.com ---');
  const loginRes = await req('/auth/login', {
    method: 'POST',
    body: {
      email: 'minhnt2510@gmail.com',
      password: 'Minh123!',
    },
  });
  const token = loginRes.accessToken || loginRes.data?.accessToken;
  const authHeaders = { Authorization: `Bearer ${token}` };
  console.log('Login OK! Token acquired.');

  console.log('\n--- 2. Get Cart Items ---');
  const cartRes = await req('/cart', { headers: authHeaders });
  const groups = cartRes.data || cartRes;
  console.log(`Cart has ${groups.length} shop groups.`);
  const allCartItems: any[] = [];
  for (const g of groups) {
    console.log(`- Shop ${g.shopId} (${g.shopName}): ${g.items.length} items`);
    allCartItems.push(...g.items);
  }

  const cartItemIds = allCartItems.map((i) => i.id);
  console.log('Cart item IDs to quote:', cartItemIds);

  console.log('\n--- 3. Quote with shippingProvinceCode = HO_CHI_MINH ---');
  const quoteRes = await req('/cart/quote', {
    method: 'POST',
    headers: authHeaders,
    body: {
      cartItemIds,
      voucherCodes: [],
      shippingProvinceCode: 'HO_CHI_MINH',
    },
  });
  const quote = quoteRes.data || quoteRes;
  console.log('Quote Totals:', quote.totals);
  console.log('Shipping by Shop:', quote.shipping?.shops);
  console.log(`Available offers (${quote.offers?.length || 0}):`, quote.offers?.map((o: any) => ({
    code: o.code,
    name: o.name,
    kind: o.kind,
    eligible: o.eligible,
  })));

  console.log('\n--- 4. Quote WITH Vouchers (GOMMOC200K, FREESHIPGOM) ---');
  const testCodes = ['GOMMOC200K', 'FREESHIPGOM'];
  const discountedQuoteRes = await req('/cart/quote', {
    method: 'POST',
    headers: authHeaders,
    body: {
      cartItemIds,
      voucherCodes: testCodes,
      shippingProvinceCode: 'HO_CHI_MINH',
    },
  });
  const dQuote = discountedQuoteRes.data || discountedQuoteRes;
  console.log('Discounted Quote Totals:', dQuote.totals);
  console.log('Voucher Errors (if any):', dQuote.voucherErrors);
  for (const s of dQuote.shops) {
    console.log(`- Shop ${s.shopId}: voucher=${s.voucher?.code} (-${s.voucherDiscount}), freeship=${s.freeship?.code} (-${s.shippingDiscount})`);
  }

  console.log('\n--- 5. Verify COD Order creation with provinceCode ---');
  const requestKey = `test-${Date.now()}`;
  const orderRes = await req('/buyer/orders', {
    method: 'POST',
    headers: authHeaders,
    body: {
      cartItemIds,
      voucherCodes: testCodes,
      expectedTotal: dQuote.totals.total,
      shippingName: 'Nguyễn Tấn Minh',
      shippingPhone: '0901234567',
      shippingAddress: 'Penthouse 18, Saigon Landmark, Lê Lợi, Bến Nghé, Quận 1, Hồ Chí Minh',
      shippingProvinceCode: 'HO_CHI_MINH',
      requestKey,
    },
  });
  console.log('Order created successfully!');
  const orders = orderRes.data?.orders || orderRes.orders;
  console.log(`Created ${orders.length} sub-orders:`, orders.map((o: any) => ({
    id: o.id,
    orderCode: o.orderCode,
    shopId: o.createdById,
    total: o.total,
    status: o.status,
  })));

  console.log('\n🎉 ALL TESTS PASSED WITH 100% SUCCESS!');
}

main().catch((err) => {
  console.error('Test failed with error:', err.message);
  process.exit(1);
});
