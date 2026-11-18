import { useState } from 'react';
import clsx from 'clsx';
import { QuickEditGrid } from "@/features/seller/components/products/catalog/QuickEditGrid";
import { ProductBulkTable } from "@/features/seller/components/products/catalog/ProductBulkTable";
import { ExcelPanel } from "@/features/seller/components/products/catalog/ExcelPanel";

type Tab = 'skus' | 'products' | 'excel';

/** Catalog quy mô lớn (GĐ5.3, 5.4, 5.7). */
export function SellerCatalogPage() {
  const [tab, setTab] = useState<Tab>('skus');
  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-12">
      <div className="border-b border-line pb-4">
        <h1 className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink">
          <span className="inline-block h-5 w-2 rounded-full bg-accent" />
          Catalog
        </h1>
        <p className="mt-1 text-xs text-ink-soft">Sửa nhanh giá, tồn cho nhiều SKU; ẩn/hiện, gắn danh mục, áp khuyến mãi hàng loạt; xem điểm hoàn thiện</p>
      </div>
      <div className="flex gap-1">
        {(
          [
            ['skus', 'Sửa nhanh giá & tồn'],
            ['products', 'Sản phẩm & điểm hoàn thiện'],
            ['excel', 'Nhập / Xuất Excel'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={clsx(
              'rounded-xl px-3 py-1.5 text-xs font-semibold',
              tab === id ? 'bg-accent text-white' : 'text-ink-soft hover:bg-white hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'skus' ? <QuickEditGrid /> : tab === 'products' ? <ProductBulkTable /> : <ExcelPanel />}
    </div>
  );
}
