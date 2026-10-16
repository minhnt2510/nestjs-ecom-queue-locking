import type { FulfillmentControllerPrint200 } from '../../api/hooks';
import { formatDateTime, formatVND } from '../../lib/format';

type Area = { code: string; name: string };

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const BASE_CSS = `body{font-family:Arial,sans-serif;margin:16px;color:#000}
@media print{.noprint{display:none}}
.bar{margin-bottom:12px;font-size:13px}`;

/**
 * GĐ4.2: nhãn của nhiều đơn trong một trang in (mỗi nhãn một trang giấy) — chọn "Lưu dưới dạng PDF"
 * trong hộp in để được một file PDF. Đơn chưa có mã vận đơn vẫn in, ghi "Shop tự giao".
 */
export function printLabels(data: FulfillmentControllerPrint200, areas: Area[]) {
  const area = (c?: string | null) => areas.find((a) => a.code === c)?.name ?? c ?? '';
  const labels = data.orders
    .map((o) => {
      const s = o.shipment;
      const cod = s ? s.codAmount : o.paymentMethod === 'COD' ? o.totalAmount : 0;
      return `<section class="label">
<div class="head"><small>${s?.trackingCode ? 'Hãng vận chuyển mô phỏng (SIM)' : 'Shop tự giao'}</small>
<h1>${esc(s?.trackingCode ?? `ĐƠN #${o.id}`)}</h1></div>
<div class="row"><small>Đơn hàng</small><div class="big">#${o.id}</div><small>${esc(formatDateTime(o.createdAt))}</small></div>
<div class="row"><small>Người nhận</small><div class="big">${esc(o.shippingName)} — ${esc(o.shippingPhone)}</div>
<div>${esc(o.shippingAddress)}</div><div><b>${esc(area(s?.toProvinceCode ?? o.shippingProvinceCode))}</b></div></div>
${s ? `<div class="row"><small>Lấy hàng tại</small> ${esc(area(s.fromProvinceCode))} &nbsp; <small>Khối lượng</small> ${s.weightGram} g</div>` : ''}
<div class="row"><small>Hàng</small>${o.items.map((i) => `<div>${esc(i.productName)} — ${esc(i.skuValue)} × ${i.quantity}</div>`).join('')}</div>
<div class="row"><small>Thu hộ (COD)</small> <span class="big">${esc(formatVND(cod))}</span></div>
</section>`;
    })
    .join('');
  openPrint(
    `Nhãn ${data.orders.length} đơn`,
    `${BASE_CSS}
.label{border:2px solid #000;padding:12px;max-width:420px;margin:0 auto 16px;page-break-after:always;break-after:page}
.label:last-child{page-break-after:auto;break-after:auto}
h1{font-size:22px;margin:2px 0;font-family:monospace;letter-spacing:2px}
.row{border-top:1px dashed #000;padding:6px 0}.big{font-size:17px;font-weight:bold}small{color:#333}`,
    labels,
    data.missing,
  );
}

/** GĐ4.3: danh sách soạn hàng gộp theo SKU cho các đơn đã chọn. */
export function printPickList(data: FulfillmentControllerPrint200) {
  const total = data.pickList.reduce((n, r) => n + r.quantity, 0);
  const rows = data.pickList
    .map(
      (r, i) => `<tr><td>${i + 1}</td><td>${esc(r.productName)}</td><td>${esc(r.skuValue)}</td>
<td class="num">${r.quantity}</td><td>${r.orderIds.map((id) => `#${id}`).join(', ')}</td><td class="box"></td></tr>`,
    )
    .join('');
  openPrint(
    'Danh sách soạn hàng',
    `${BASE_CSS}
table{border-collapse:collapse;width:100%;font-size:13px}th,td{border:1px solid #000;padding:6px;text-align:left;vertical-align:top}
.num{text-align:right;font-weight:bold}.box{width:28px}h1{font-size:18px}`,
    `<h1>Danh sách soạn hàng — ${data.orders.length} đơn, ${total} món</h1>
<p>In lúc ${esc(formatDateTime(new Date().toISOString()))}. Đơn: ${data.orders.map((o) => `#${o.id}`).join(', ')}</p>
<table><thead><tr><th>#</th><th>Sản phẩm</th><th>Phân loại</th><th>SL</th><th>Đơn</th><th>✓</th></tr></thead><tbody>${rows}</tbody></table>`,
    data.missing,
  );
}

function openPrint(title: string, css: string, body: string, missing: number[]) {
  const w = window.open('', '_blank', 'width=820,height=900');
  if (!w) return false;
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style>
<div class="bar noprint"><button onclick="window.print()">In / Lưu PDF</button>
${missing.length ? ` &nbsp; Bỏ qua (không thuộc shop): ${missing.map((id) => `#${id}`).join(', ')}` : ''}</div>
${body}<script>window.onload=()=>window.print()</script>`);
  w.document.close();
  return true;
}
