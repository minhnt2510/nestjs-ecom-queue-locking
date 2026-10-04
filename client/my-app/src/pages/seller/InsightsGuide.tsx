import { Link } from "react-router-dom";
import type { InsightOverview } from "../../api/insights";

const terms = [
  [
    "Đơn phát sinh",
    "Số đơn tạo trong kỳ, chưa xóa và xác định chắc thuộc shop. Một đơn được đếm một lần, dù có nhiều sản phẩm.",
    "Đơn phát sinh không có nghĩa là đã bán thành công.",
  ],
  [
    "Giá trị đơn hiện đã giao",
    "Cộng giá chụp tại lúc mua × số lượng của các dòng sản phẩm trong đơn tạo ở kỳ đã chọn, hiện có trạng thái Đã giao. Không trừ giảm giá lần nữa.",
    "Đây không phải tiền đã đối soát hoặc lợi nhuận. Đơn hủy/trả không tính vào giá trị đã giao.",
  ],
  [
    "Trung bình đơn đã giao",
    "Giá trị sản phẩm đã giao chia cho số đơn hiện đã giao. Không có đơn đã giao thì chưa có giá trị trung bình.",
    "Chỉ so sánh các kỳ có cùng cách tính; trung bình không nói lên lời/lỗ.",
  ],
  [
    "Tỷ lệ hủy / trả",
    "Số đơn đang ở trạng thái hủy hoặc trả chia tổng đơn phát sinh của kỳ. Luôn đọc cả tử số và mẫu số.",
    "Mẫu ít dễ làm tỷ lệ biến động. Tỷ lệ không chứng minh lỗi thuộc Seller hoặc Buyer.",
  ],
  [
    "Tồn kho hiện tại",
    "Tổng tồn SKU chưa xóa thuộc sản phẩm chưa xóa của shop, bao gồm sản phẩm đang ẩn.",
    "Đây là tồn lúc tải số liệu, không phải tồn trong kỳ lịch sử và không dự báo số ngày đủ bán.",
  ],
  [
    "So sánh hai kỳ",
    "Kỳ 7 hoặc 30 ngày đã kết thúc theo giờ Việt Nam, so với kỳ liền trước cùng độ dài. Mức thay đổi = (kỳ này − kỳ trước) / kỳ trước × 100%.",
    "Kỳ trước bằng 0 thì chưa có cơ sở so sánh phần trăm. Trạng thái đơn lấy tại thời điểm chụp.",
  ],
];

export function InsightsGuide({
  data,
  onAsk,
}: {
  data: InsightOverview;
  onAsk: (question: string) => void;
}) {
  return (
    <section className="rounded-xl border border-line bg-white p-4 md:p-5">
      <h2 className="font-semibold">Tôi mới bắt đầu — nên xem gì?</h2>
      <p className="mt-1 text-xs leading-5 text-ink-soft">
        Hướng dẫn và kiểm tra hệ thống, không gọi AI. Chọn hỏi AI chỉ điền câu
        hỏi; bạn xem lại rồi bấm gửi.
      </p>
      <details className="mt-4 rounded-lg border border-line p-3">
        <summary className="cursor-pointer text-sm font-medium">
          Giải thích chỉ số bằng ngôn ngữ dễ hiểu
        </summary>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {terms.map(([title, definition, limit]) => (
            <article key={title} className="rounded-lg bg-stone-50 p-3">
              <h3 className="text-sm font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6">{definition}</p>
              <p className="mt-2 text-xs leading-5 text-ink-soft">{limit}</p>
              <button
                className="mt-3 text-xs text-accent underline"
                onClick={() =>
                  onAsk(
                    `Giải thích dễ hiểu hơn về ${title.toLowerCase()} của shop tôi. Tôi cần kiểm tra gì trước?`,
                  )
                }
              >
                Nhờ AI giải thích riêng cho shop
              </button>
            </article>
          ))}
        </div>
      </details>
      <details className="mt-3 rounded-lg border border-line p-3">
        <summary className="cursor-pointer text-sm font-medium">
          Chuẩn bị mở bán · {data.readiness?.length ?? 0} sản phẩm cần kiểm tra
        </summary>
        <p className="mt-3 text-xs leading-5 text-ink-soft">
          Kiểm tra sự hiện diện của tên, mô tả, ảnh SKU, tồn và trạng thái đăng
          bán. Không đánh giá chất lượng ảnh, không xác nhận URL ảnh còn truy
          cập được. Sản phẩm đang ẩn có thể là lựa chọn chủ động, không mặc định
          là lỗi.
        </p>
        {data.readiness === undefined ? (
          <p className="mt-3 text-sm">Chưa có dữ liệu rà soát từ backend.</p>
        ) : data.readiness.length === 0 ? (
          <p className="mt-3 text-sm">
            Không phát hiện thiếu sót theo các kiểm tra này. Điều này không bảo
            đảm sản phẩm sẽ bán tốt.
          </p>
        ) : (
          <div className="mt-3 max-h-80 overflow-auto space-y-2">
            {data.readiness.map((p) => (
              <article key={p.productId} className="rounded-lg bg-stone-50 p-3">
                <Link
                  className="text-sm font-medium underline"
                  to={`/seller/products/${p.productId}/edit`}
                >
                  Sản phẩm #{p.productId}
                </Link>
                <ul className="mt-2 list-disc pl-5 text-xs leading-6">
                  {p.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          <Link className="text-accent underline" to="/seller/products">
            Mở quản lý sản phẩm
          </Link>
          <button
            className="text-accent underline"
            onClick={() =>
              onAsk(
                "Tôi mới bắt đầu bán hàng. Dựa vào dữ liệu catalog của shop, hướng dẫn tôi chuẩn bị mở bán từng bước, chỉ rõ điều gì chưa đủ dữ liệu.",
              )
            }
          >
            Nhờ AI hướng dẫn mở bán
          </button>
        </div>
      </details>
    </section>
  );
}
