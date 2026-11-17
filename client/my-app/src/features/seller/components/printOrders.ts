import type { FulfillmentControllerPrint200 } from '../../../api/hooks';
import { code128Svg } from '../../../shared/lib/barcode';
import { formatDateTime, formatVND } from '../../../shared/lib/format';
import { qrSvg } from '../../../shared/lib/qr';

type Area = { code: string; name: string };

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const BASE_CSS = `body{font-family:Arial,sans-serif;margin:16px;color:#000}
@media print{.noprint{display:none}}
.bar{margin-bottom:12px;font-size:13px}`;

/**
 * GĐ4.2: nhãn vận đơn khổ A6 (100 × 150 mm), mỗi đơn một trang — chọn "Lưu dưới dạng PDF" trong hộp in để lấy file.
 * Gồm: mã vạch Code 128 của mã vận đơn, tuyến giao, người gửi / người nhận, nội dung hàng, tiền thu hộ,
 * và mã QR xác minh (quét để đối chiếu kiện hàng với đơn trên hệ thống). Đơn chưa có vận đơn in mã "DH" + số đơn.
 */
export function printLabels(data: FulfillmentControllerPrint200, areas: Area[]) {
  const area = (c?: string | null) => areas.find((a) => a.code === c)?.name ?? c ?? '—';
  const printedAt = formatDateTime(new Date().toISOString());
  const origin = window.location.origin;
  const labels = data.orders
    .map((o) => {
      const s = o.shipment;
      const code = s?.trackingCode ?? `DH${String(o.id).padStart(8, '0')}`;
      const carrier = s?.trackingCode ? 'Hãng vận chuyển mô phỏng (SIM)' : 'Shop tự giao';
      const cod = s ? s.codAmount : o.paymentMethod === 'COD' ? o.totalAmount : 0;
      const fromProvince = s?.fromProvinceCode ?? o.sender.provinceCode;
      const toProvince = s?.toProvinceCode ?? o.shippingProvinceCode;
      const qty = o.items.reduce((n, i) => n + i.quantity, 0);
      const shown = o.items.slice(0, 6);
      const verifyUrl = `${origin}/verify/order/${o.id}?c=${encodeURIComponent(o.verifyCode)}`;
      const rows = shown
        .map(
          (i, idx) => `<tr><td class="c">${idx + 1}</td><td>${esc(i.productName)}<div class="muted">${esc(i.skuValue)}${i.sellerSku ? ` · SKU ${esc(i.sellerSku)}` : ''}</div></td><td class="c b">${i.quantity}</td></tr>`,
        )
        .join('');
      const more = o.items.length > shown.length ? `<tr><td colspan="3" class="muted">… và ${o.items.length - shown.length} dòng hàng khác</td></tr>` : '';
      return `<section class="label">
  <header class="top">
    <div class="brand"><div class="logo">Vendaria</div><div class="muted">${esc(carrier)}</div></div>
    <div class="track">
      <div class="barcode">${code128Svg(code, { height: 46, module: 2, quiet: 4 })}</div>
      <div class="code">${esc(code)}</div>
    </div>
  </header>
  <div class="route">
    <div class="sort"><span>${esc(area(fromProvince))}</span><b>→</b><span class="to">${esc(area(toProvince))}</span></div>
    <div class="cod ${cod > 0 ? '' : 'paid'}"><div class="muted">${cod > 0 ? 'THU HỘ (COD)' : 'ĐÃ THANH TOÁN'}</div><div class="amount">${cod > 0 ? esc(formatVND(cod)) : 'KHÔNG THU TIỀN'}</div></div>
  </div>
  <div class="parties">
    <div class="party"><div class="tag">TỪ · NGƯỜI GỬI</div>
      <div class="name">${esc(o.sender.shopName)}</div>
      <div>${esc(o.sender.phone ?? '')}</div>
      <div class="addr">${esc(o.sender.address ?? 'Chưa khai báo địa chỉ lấy hàng')}</div>
      <div class="b">${esc(area(o.sender.provinceCode))}</div>
    </div>
    <div class="party to"><div class="tag">ĐẾN · NGƯỜI NHẬN</div>
      <div class="name big">${esc(o.shippingName ?? '')}</div>
      <div class="b">${esc(o.shippingPhone ?? '')}</div>
      <div class="addr">${esc(o.shippingAddress ?? '')}</div>
      <div class="b">${esc(area(o.shippingProvinceCode))}</div>
    </div>
  </div>
  <table class="items"><thead><tr><th class="c">#</th><th>Nội dung hàng (${o.items.length} dòng · ${qty} món)</th><th class="c">SL</th></tr></thead><tbody>${rows}${more}</tbody></table>
  <div class="meta">
    <div><span class="muted">Mã đơn</span> <b>#${o.id}</b></div>
    <div><span class="muted">Ngày đặt</span> ${esc(formatDateTime(o.createdAt))}</div>
    <div><span class="muted">Thanh toán</span> ${o.paymentMethod === 'COD' ? 'Tiền mặt khi nhận (COD)' : esc(o.paymentMethod)}</div>
    ${s ? `<div><span class="muted">Khối lượng</span> ${s.weightGram} g</div>` : ''}
    <div><span class="muted">Tiền hàng</span> ${esc(formatVND(o.subtotal))} · <span class="muted">Phí ship</span> ${esc(formatVND(o.shippingFee))}</div>
  </div>
  <footer class="bottom">
    <div class="qr">${qrSvg(verifyUrl, { size: 92, margin: 2, ecc: 'M' })}<div class="muted">Quét để xác minh</div><div class="vcode">${esc(o.verifyCode)}</div></div>
    <div class="notes">
      <div>• Được đồng kiểm: cho xem hàng, không cho thử.</div>
      <div>• Đối chiếu sản phẩm và số lượng trước khi ký nhận.</div>
      <div class="sign">Chữ ký người nhận<br/><span class="muted">(Ghi rõ họ tên)</span></div>
    </div>
  </footer>
  <div class="printed muted">In lúc ${esc(printedAt)}</div>
</section>`;
    })
    .join('');
  openPrint(
    `Nhãn ${data.orders.length} đơn`,
    `${BASE_CSS}
@page{size:100mm 150mm;margin:3mm}
body{margin:0;background:#eee}
@media print{body{background:#fff}}
.bar{padding:8px;text-align:center}
.label{box-sizing:border-box;width:94mm;min-height:142mm;margin:4mm auto;background:#fff;border:1.5px solid #000;font-size:9.5pt;line-height:1.25;display:flex;flex-direction:column;page-break-after:always;break-after:page}
@media print{.label{margin:0 auto;border-width:1.5px}}
.label:last-child{page-break-after:auto;break-after:auto}
.muted{color:#444;font-size:7.5pt}
.b{font-weight:bold}.c{text-align:center}.big{font-size:12pt}
.top{display:flex;align-items:center;gap:6px;padding:4px 6px;border-bottom:1.5px solid #000}
.brand{width:28mm}.logo{font-size:12pt;font-weight:900;letter-spacing:-.3px}.logo span{color:#000}
.track{flex:1;text-align:center}.barcode svg{width:100%;height:12mm}
.code{font-family:'Courier New',monospace;font-weight:bold;font-size:12pt;letter-spacing:2px}
.route{display:flex;border-bottom:1.5px solid #000}
.sort{flex:1;display:flex;align-items:center;gap:6px;padding:4px 6px;font-weight:bold;font-size:10pt}
.sort .to{font-size:13pt}
.cod{width:36mm;border-left:1.5px solid #000;padding:3px 6px;text-align:center;background:#000;color:#fff}
.cod .muted{color:#ddd}.cod .amount{font-size:13pt;font-weight:900}
.cod.paid{background:#fff;color:#000}.cod.paid .muted{color:#444}.cod.paid .amount{font-size:10pt}
.parties{display:flex;border-bottom:1.5px solid #000}
.party{flex:1;padding:4px 6px}.party.to{border-left:1px dashed #000}
.tag{font-size:7pt;font-weight:bold;letter-spacing:.5px;background:#000;color:#fff;display:inline-block;padding:1px 4px;margin-bottom:2px}
.name{font-weight:bold}.addr{font-size:8.5pt}
.items{width:100%;border-collapse:collapse;font-size:8.5pt}
.items th{border-bottom:1px solid #000;font-size:7.5pt;text-align:left;padding:2px 4px}
.items td{border-bottom:1px dotted #999;padding:2px 4px;vertical-align:top}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:1px 8px;padding:4px 6px;border-top:1.5px solid #000;font-size:8pt;margin-top:auto}
.bottom{display:flex;gap:6px;padding:4px 6px;border-top:1.5px solid #000}
.qr{text-align:center;width:26mm}.qr svg{width:24mm;height:24mm}.vcode{font-family:'Courier New',monospace;font-size:7pt}
.notes{flex:1;font-size:8pt;display:flex;flex-direction:column;gap:2px}
.sign{margin-top:auto;border:1px solid #000;height:15mm;padding:2px 4px;font-size:7.5pt}
.printed{text-align:right;padding:0 6px 2px}`,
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
