import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

/**
 * Trang thông tin tĩnh của sàn: Quy chế hoạt động, Điều khoản sử dụng, Chính sách bảo mật.
 * Nội dung mô tả đúng cách hệ thống đang chạy (số liệu lấy từ code: phí sàn, hạn trả hàng, hạn xác nhận...).
 * Vendaria là sản phẩm khóa luận tốt nghiệp, không phải doanh nghiệp đang kinh doanh.
 */
type Section = { heading: string; items: string[]; id?: string };
type Policy = { title: string; lead: string; sections: Section[] };

const POLICIES: Record<string, Policy> = {
  'quy-che': {
    title: 'Quy chế hoạt động',
    lead: 'Vendaria là sàn thương mại điện tử nhiều người bán, xây dựng trong khuôn khổ khóa luận tốt nghiệp. Quy chế này mô tả cách sàn vận hành giữa người mua, người bán và quản trị viên.',
    sections: [
      {
        heading: 'Các bên tham gia',
        items: [
          'Người mua: tìm, đặt mua sản phẩm, thanh toán, đánh giá và yêu cầu trả hàng.',
          'Người bán: tạo tài khoản bán hàng mới (hồ sơ được quản trị viên duyệt rồi mới bán) hoặc nâng cấp ngay từ tài khoản người mua đang hoạt động. Sản phẩm mới hoặc sửa nội dung phải được duyệt trước khi hiện cho người mua.',
          'Quản trị viên: duyệt người bán và sản phẩm, phân xử khiếu nại, duyệt rút tiền, đối soát tài chính.',
        ],
      },
      {
        heading: 'Đặt hàng và giao hàng',
        items: [
          'Giỏ có hàng của nhiều shop được tách thành mỗi shop một đơn, phí vận chuyển tính riêng theo khoảng cách và khối lượng.',
          'Shop phải xác nhận đơn trong 24 giờ; quá hạn, đơn tự hủy và tồn kho được cộng lại.',
          'Việc vận chuyển hiện dùng hãng vận chuyển mô phỏng của hệ thống; trạng thái và mốc vận chuyển cập nhật trên trang đơn hàng.',
        ],
      },
      {
        heading: 'Thanh toán',
        items: [
          'Hỗ trợ thanh toán khi nhận hàng (COD), VNPAY và chuyển khoản VietQR.',
          'Đơn thanh toán trực tuyến giữ hàng trong thời gian chờ thanh toán; hết hạn mà chưa trả, đơn tự hủy và trả lại tồn kho.',
        ],
      },
      {
        heading: 'Phí và tiền của người bán',
        items: [
          'Sàn thu phí 5% trên tiền hàng của đơn giao thành công.',
          'Doanh thu (đã trừ phí sàn) vào ví người bán khi đơn giao thành công, bị tạm giữ 7 ngày hoặc cho tới khi yêu cầu trả hàng của đơn đó kết thúc, sau đó mới rút được.',
          'Lệnh rút tiền do quản trị viên duyệt và chi; mọi biến động số dư đều có thông báo.',
        ],
      },
      {
        heading: 'Trả hàng và khiếu nại',
        items: [
          'Người mua gửi yêu cầu trả hàng trong 7 ngày kể từ khi nhận hàng, kèm lý do và ảnh hoặc video minh chứng.',
          'Shop phản hồi trong 48 giờ. Bị từ chối, người mua được khiếu nại lên sàn; quản trị viên xem hồ sơ của hai bên rồi phân xử.',
        ],
      },
      {
        id: 'cam-ket',
        heading: 'Cam kết khi mua hàng thủ công',
        items: [
          'Đồng kiểm: với đơn thanh toán khi nhận hàng (COD), người mua được mở hộp kiểm tra trước khi trả tiền. Hàng không đúng mô tả thì từ chối nhận, đơn được hoàn về shop và không mất phí.',
          'Đổi size miễn phí trong 7 ngày cho sản phẩm có phân loại kích cỡ (giày, quần áo, nhẫn, vòng tay) chưa qua sử dụng: gửi yêu cầu trả hàng trên trang đơn hàng, shop chịu phí vận chuyển hai chiều và gửi lại cỡ mới.',
          'Đồ da và giày thủ công được xưởng bảo hành da và đường khâu 2 năm, bảo dưỡng và làm sạch miễn phí trọn đời tại xưởng.',
          'Đồng hồ bảo hành bộ máy 24 tháng; trang sức bạc được đánh bóng, làm sáng miễn phí trọn đời; đồ gốm, nước hoa vỡ hoặc rò rỉ khi giao được đổi mới.',
          'Bảo hành và đổi trả cụ thể của từng sản phẩm ghi ở mục "Bảo hành & đổi trả" trong mô tả sản phẩm.',
        ],
      },
      {
        heading: 'Hành vi bị cấm',
        items: [
          'Đăng sản phẩm cấm kinh doanh, sai sự thật hoặc vi phạm bản quyền.',
          'Người bán tự mua hàng của chính shop mình để đẩy lượt bán (hệ thống chặn).',
          'Gian lận đánh giá, lạm dụng hủy đơn hoặc trả hàng. Tài khoản vi phạm có thể bị khóa.',
        ],
      },
    ],
  },
  'dieu-khoan': {
    title: 'Điều khoản sử dụng',
    lead: 'Khi tạo tài khoản hoặc đặt hàng trên Vendaria, bạn đồng ý với các điều khoản dưới đây.',
    sections: [
      {
        heading: 'Tài khoản',
        items: [
          'Bạn chịu trách nhiệm giữ bí mật mật khẩu và mã OTP. Nên bật xác thực hai lớp (2FA) trong trang hồ sơ.',
          'Đăng nhập sai nhiều lần liên tiếp sẽ bị tạm chặn trong vài phút để chống dò mật khẩu.',
        ],
      },
      {
        heading: 'Nội dung bạn đăng',
        items: [
          'Đánh giá, tin nhắn, ảnh minh chứng phải đúng sự thật và không xúc phạm người khác.',
          'Sàn có quyền ẩn nội dung vi phạm quy chế.',
        ],
      },
      {
        heading: 'Trợ lý AI',
        items: [
          'Câu trả lời của Trợ lý Vendaria chỉ mang tính tham khảo. Giá, tồn kho và thông số chính xác là thông tin trên trang chi tiết sản phẩm.',
          'Mỗi tài khoản dùng tối đa 20 lượt AI trong 10 phút.',
        ],
      },
      {
        heading: 'Giới hạn trách nhiệm',
        items: [
          'Vendaria là sản phẩm khóa luận tốt nghiệp dùng cho mục đích học tập và trình diễn. Dữ liệu sản phẩm, đơn hàng và giao dịch trên bản trình diễn là dữ liệu thử nghiệm.',
        ],
      },
    ],
  },
  'chinh-sach-bao-mat': {
    title: 'Chính sách bảo mật',
    lead: 'Chính sách này nói rõ Vendaria thu thập dữ liệu nào, dùng để làm gì và bảo vệ ra sao.',
    sections: [
      {
        heading: 'Dữ liệu thu thập',
        items: [
          'Tài khoản: họ tên, email, số điện thoại, ảnh đại diện, giới tính và ngày sinh (nếu bạn điền).',
          'Giao hàng: tên người nhận, số điện thoại, địa chỉ nhận hàng.',
          'Người bán: tên shop, địa chỉ kho, số CCCD (chỉ hiện dạng che, ví dụ ••••4518) để duyệt hồ sơ.',
          'Hoạt động: đơn hàng, đánh giá, tin nhắn với shop, lịch sử trả hàng.',
        ],
      },
      {
        heading: 'Mục đích sử dụng',
        items: [
          'Xử lý đơn hàng, giao hàng, thanh toán, hoàn tiền và giải quyết khiếu nại.',
          'Gửi email OTP, xác nhận đơn và thông báo trạng thái đơn.',
          'Thống kê cho người bán ở dạng tổng hợp; người bán chỉ thấy thông tin giao hàng của đơn thuộc shop mình.',
        ],
      },
      {
        heading: 'Bảo vệ dữ liệu',
        items: [
          'Mật khẩu được băm, không lưu dạng đọc được. Mã OTP không ghi ra nhật ký hệ thống.',
          'Trước khi gửi nội dung cho dịch vụ AI, hệ thống che email và số điện thoại.',
          'Trang xác minh nhãn vận đơn công khai che thông tin cá nhân của người nhận.',
          'Thao tác quan trọng của người bán và quản trị viên được ghi vào nhật ký thao tác.',
        ],
      },
      {
        heading: 'Quyền của bạn',
        items: [
          'Xem và sửa thông tin cá nhân, sổ địa chỉ trong trang hồ sơ.',
          'Yêu cầu khóa hoặc xóa tài khoản bằng cách liên hệ quản trị viên của sàn.',
        ],
      },
    ],
  },
};

export function PolicyPage() {
  const { pathname, hash } = useLocation();
  const slug = pathname.split('/').filter(Boolean).pop() ?? '';
  const policy = POLICIES[slug] ?? POLICIES['quy-che'];
  // Liên kết từ trang sản phẩm tới một mục cụ thể (vd. #cam-ket)
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [pathname, hash]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <nav className="mb-6 flex flex-wrap gap-2 text-sm" aria-label="Chính sách của sàn">
        {Object.entries(POLICIES).map(([key, p]) => (
          <Link
            key={key}
            to={`/chinh-sach/${key}`}
            className={
              key === slug
                ? 'rounded-full bg-accent px-3 py-1 font-semibold text-white'
                : 'rounded-full border border-line bg-white px-3 py-1 text-ink-soft hover:border-accent hover:text-accent'
            }
          >
            {p.title}
          </Link>
        ))}
      </nav>
      <h1 className="page-title">{policy.title}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{policy.lead}</p>
      {policy.sections.map((s) => (
        <section key={s.heading} id={s.id} className="mt-8 scroll-mt-28">
          <h2 className="text-lg font-bold text-ink">{s.heading}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
            {s.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
