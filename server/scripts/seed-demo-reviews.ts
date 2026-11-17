/**
 * DỮ LIỆU DEMO cho khóa luận: đánh giá mẫu (sao, nhận xét chi tiết, ảnh) cho 10 sản phẩm chủ lực.
 * Không dùng cho sàn đang kinh doanh thật — quy chế sàn cấm gian lận đánh giá.
 *
 *   - Người đánh giá là tài khoản demo email "@demo.vendaria.invalid" (tên miền dành riêng, không gửi được thư),
 *     mật khẩu ngẫu nhiên không ai biết nên không đăng nhập được.
 *   - Ảnh đánh giá được dựng từ chính ảnh sản phẩm (cận cảnh, đổi góc, ánh sáng ấm) vào uploads/reviews/demo.
 *   - Chỉ chọn sản phẩm có ảnh đúng với tên và phân loại để lời nhận xét khớp với ảnh.
 *
 *   npx tsx scripts/seed-demo-reviews.ts           # tạo lại toàn bộ đánh giá demo
 *   npx tsx scripts/seed-demo-reviews.ts --remove  # xóa sạch đánh giá, tài khoản và ảnh demo
 */
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import bcrypt from 'bcrypt';
import sharp from 'sharp';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env['DATABASE_URL'] }),
});

const DOMAIN = 'demo.vendaria.invalid';
const PHOTO_DIR = join(process.cwd(), 'uploads', 'reviews', 'demo');
const PHOTO_URL = '/uploads/reviews/demo';
/** Ngày catalog lên sàn — mốc tính ngày đánh giá (đánh giá sau khi nhận hàng vài ngày) */
const CATALOG_LAUNCH = new Date('2026-10-18T02:00:00Z');

type Photo = 'detail' | 'angle' | 'warm';

interface DemoReview {
  by: string;
  rating: number;
  /** Số ngày sau khi sản phẩm lên sàn */
  day: number;
  content: string;
  photos?: Photo[];
  reply?: string;
}

const REVIEWERS: Record<string, string> = {
  long: 'Lê Hoàng Long',
  khang: 'Nguyễn Minh Khang',
  huy: 'Trần Quốc Huy',
  thinh: 'Phạm Đức Thịnh',
  kiet: 'Võ Tuấn Kiệt',
  bao: 'Đặng Gia Bảo',
  dat: 'Bùi Thành Đạt',
  tuan: 'Dương Anh Tuấn',
  nhan: 'Ngô Trọng Nhân',
  dang: 'Lý Hải Đăng',
  phuc: 'Hồ Văn Phúc',
  ngocanh: 'Nguyễn Ngọc Anh',
  thuha: 'Trần Thu Hà',
  baotram: 'Lê Bảo Trâm',
  lanphuong: 'Phạm Lan Phương',
  maichi: 'Hoàng Mai Chi',
  haiyen: 'Võ Hải Yến',
  khanhlinh: 'Đỗ Khánh Linh',
  thaovy: 'Bùi Thảo Vy',
  minhchau: 'Huỳnh Minh Châu',
  phuongthao: 'Phan Phương Thảo',
  dieulinh: 'Trịnh Diệu Linh',
};

const REVIEWS: Record<number, DemoReview[]> = {
  // Giày Oxford Bespoke — Hồn Xưa
  137: [
    {
      by: 'long',
      rating: 5,
      day: 6,
      photos: ['detail', 'angle'],
      content:
        'Mua màu Đen Tuxedo size 42 để đi đám cưới. Chân mình dài 26,3 cm, hơi bè, đi vừa khít không cấn ngón út. Da Box Calf bóng đẹp hơn ảnh, đường khâu viền đều tăm tắp. Hộp sơn mài nặng tay, có cả đón gót đồng và cây giữ phom gỗ thơm mùi tuyết tùng.',
      reply:
        'Cảm ơn anh Long đã chọn Hồn Xưa cho ngày trọng đại. Anh nhớ đặt cây giữ phom sau mỗi lần mang để mũi giày luôn đứng dáng nhé!',
    },
    {
      by: 'khang',
      rating: 5,
      day: 9,
      content:
        'Đôi giày thủ công đầu tiên của mình. Mấy ngày đầu đế da hơi cứng và trơn trên sàn đá, sau một tuần thì mềm hẳn, đi cả ngày không mỏi. Xưởng gọi điện xác nhận size trước khi gửi, rất có tâm.',
    },
    {
      by: 'huy',
      rating: 4,
      day: 11,
      content:
        'Màu Nâu Cigar ngoài đời đậm và trầm hơn ảnh một chút nhưng lên patina rất đẹp. Trừ 1 sao vì giao chậm hơn dự kiến 1 ngày, còn chất lượng thì không có gì để chê.',
      reply:
        'Xưởng xin lỗi anh Huy vì đơn giao trễ do mưa lớn. Màu Nâu Cigar sẽ đẹp dần theo thời gian, anh ghé xưởng đánh xi miễn phí bất cứ lúc nào ạ.',
    },
    {
      by: 'thinh',
      rating: 5,
      day: 14,
      photos: ['warm'],
      content:
        'Đã đi Oxford khâu viền Goodyear của vài thương hiệu nước ngoài, đôi này hoàn thiện không thua kém mà giá chỉ bằng một nửa. Màu Đen Tuxedo lên đèn vàng buổi tối rất sang. Lót da dê mềm, không cần tất dày vẫn êm.',
    },
    {
      by: 'kiet',
      rating: 5,
      day: 17,
      photos: ['detail'],
      content:
        'Chụp kỹ phần hoàn thiện cho anh em tham khảo: khâu rãnh ẩn nên không thấy đường chỉ dưới đế, gót da xếp lớp có miếng cao su chống trơn. Mỗi chiếc giày một túi nhung riêng, đóng gói cực kỳ chỉn chu.',
    },
    {
      by: 'bao',
      rating: 4,
      day: 19,
      content:
        'Giày đẹp, da xịn. Mình mu bàn chân cao nên size 41 hơi chật phần mũi, đã đổi sang 42 trong 3 ngày, xưởng chịu phí ship hai chiều. Chân bè hoặc mu cao thì nên tăng 1 size như bảng hướng dẫn.',
      reply:
        'Cảm ơn anh Bảo đã chia sẻ kinh nghiệm chọn size. Lưu ý mu cao đã có trong bảng quy đổi để khách sau dễ chọn hơn ạ.',
    },
    {
      by: 'dat',
      rating: 5,
      day: 22,
      content:
        'Mua tặng bố dịp sinh nhật 60 tuổi. Bố khen da mềm, đi êm, hộp quà sang trọng nên làm quà rất được lòng. Sẽ quay lại mua đôi loafer.',
    },
    {
      by: 'tuan',
      rating: 5,
      day: 25,
      content:
        'Đế da Ý dày dặn, tiếng gót kêu nhẹ rất lịch lãm. Mình hỏi về thay đế sau này, shop giải thích chi tiết quy trình resole tại xưởng. Đáng từng đồng.',
    },
  ],
  // Đầm lụa dạ hội — An Nhiên
  134: [
    {
      by: 'ngocanh',
      rating: 5,
      day: 5,
      photos: ['warm', 'angle'],
      content:
        'Màu Champagne ánh ngọc trai lên người sang trọng y như ảnh, satin dày rủ chứ không mỏng bóng. Mình cao 1m60, nặng 52kg mặc size M vừa in, phần vai trễ ôm gọn không bị tuột.',
      reply:
        'Cảm ơn chị Ngọc Anh! Chị nhớ giặt tay nước mát và phơi trên móc gỗ để lụa giữ ánh nhé ạ.',
    },
    {
      by: 'thuha',
      rating: 5,
      day: 8,
      content:
        'Mặc đi tiệc tất niên công ty được hỏi mua ở đâu suốt buổi. Đường may cuốn mép kỹ, lót lụa mát, không hằn nội y. Hộp giấy mỹ thuật kèm thiệp viết tay rất dễ thương.',
    },
    {
      by: 'baotram',
      rating: 4,
      day: 12,
      content:
        'Váy đẹp, chất lụa xịn. Mình 47kg mặc size S nhưng eo hơi rộng 1–2 cm, may là dáng đầm vẫn rủ đẹp. Trừ 1 sao vì lụa dễ nhăn khi ngồi lâu.',
      reply:
        'Lụa tơ tằm tự nhiên sẽ có nếp khi ngồi lâu, chị treo đầm trong phòng tắm có hơi nước 10 phút là nếp tự giãn ạ. Tiệm cũng đã báo thợ rà lại rập eo size S.',
    },
    {
      by: 'lanphuong',
      rating: 5,
      day: 15,
      photos: ['detail'],
      content:
        'Chụp cận chất vải cho mọi người xem: mặt lụa mịn, ánh ngọc trai rất nhẹ, sờ vào mát tay. Mua thêm màu Navy cho mẹ thì mẹ cũng rất thích.',
    },
    {
      by: 'maichi',
      rating: 5,
      day: 18,
      content:
        'Đặt gấp để đi đám cưới bạn thân, shop hỗ trợ giao nhanh trong 2 ngày ra Đà Nẵng. Đóng gói giấy pelure không một nếp nhăn.',
    },
    {
      by: 'haiyen',
      rating: 5,
      day: 21,
      content:
        'Lần thứ hai mua đồ lụa ở An Nhiên. Lụa Bảo Lộc mặc rất mát, không bí, dáng đầm che khuyết điểm bụng tốt.',
    },
    {
      by: 'khanhlinh',
      rating: 4,
      day: 24,
      content:
        'Đầm đẹp nhưng giá hơi cao với túi tiền sinh viên. Bù lại hoàn thiện rất tốt, mặc được nhiều dịp.',
    },
  ],
  // Đồng hồ cơ Automatic — Tinh Khôi
  140: [
    {
      by: 'nhan',
      rating: 5,
      day: 6,
      photos: ['detail'],
      content:
        'Chọn mặt đen dây thép, đeo một tuần sai số chỉ khoảng +6 giây mỗi ngày, rất ổn với máy cơ. Kính sapphire trong vắt, kim dạ quang sáng rõ khi tắt đèn.',
      reply:
        'Cảm ơn anh Nhân. Anh nhớ đeo đều hoặc lên cót tay khi để lâu để máy chạy ổn định nhé!',
    },
    {
      by: 'dang',
      rating: 5,
      day: 10,
      content:
        'Hộp gỗ sơn mài lót nhung rất sang, có sổ bảo hành theo số seri. Xưởng chỉnh dây vừa cổ tay trước khi gửi nên nhận là đeo luôn.',
    },
    {
      by: 'phuc',
      rating: 4,
      day: 13,
      content:
        'Đồng hồ đẹp, máy chạy êm. Dây thép hơi nặng với cổ tay nhỏ của mình, chắc sẽ mua thêm dây da.',
      reply:
        'Xưởng có sẵn dây da cá sấu nâu cùng cỡ, anh nhắn shop để được lắp miễn phí ạ.',
    },
    {
      by: 'huy',
      rating: 5,
      day: 16,
      content:
        'Mặt số phối vàng nhìn ngoài sang hơn ảnh. Đeo đi làm hay đi tiệc đều hợp.',
    },
    {
      by: 'dat',
      rating: 5,
      day: 20,
      photos: ['angle'],
      content:
        'Kim giây quét mượt đúng chất máy cơ, nhìn rất đã mắt. Giao hàng được đồng kiểm nên rất yên tâm khi trả tiền.',
    },
    {
      by: 'khang',
      rating: 4,
      day: 23,
      content:
        'Đẹp và chắc tay. Trừ 1 sao vì khóa bấm dây hơi cứng mấy ngày đầu.',
    },
  ],
  // Kính Aviator titanium — Tinh Khôi
  141: [
    {
      by: 'tuan',
      rating: 5,
      day: 7,
      photos: ['warm'],
      content:
        'Lấy tròng Xanh Rêu Polarized, lái xe buổi trưa giảm chói rõ rệt. Gọng titanium nhẹ, đeo cả ngày không đau sống mũi.',
    },
    {
      by: 'baotram',
      rating: 5,
      day: 11,
      content:
        'Mua tặng người yêu, gọng mạ vàng nhìn sang mà không chói. Hộp da cứng rất chắc chắn.',
    },
    {
      by: 'kiet',
      rating: 4,
      day: 14,
      content:
        'Kính đẹp, tròng trong. Càng kính hơi chật với mặt to của mình, gửi về xưởng chỉnh lại thì vừa ngay.',
      reply:
        'Xưởng chỉnh càng, siết ốc miễn phí trọn đời, anh cứ gửi kính về bất cứ lúc nào ạ.',
    },
    {
      by: 'maichi',
      rating: 5,
      day: 18,
      content:
        'Đi biển Nha Trang mấy hôm, chống chói tốt mà màu sắc nhìn qua vẫn tự nhiên.',
    },
    {
      by: 'thinh',
      rating: 5,
      day: 22,
      photos: ['detail'],
      content:
        'Thử bằng thẻ kiểm tra tròng phân cực đi kèm: xoay kính là thấy chữ ẩn hiện, đúng tròng polarized thật.',
    },
    {
      by: 'bao',
      rating: 4,
      day: 25,
      content:
        'Chất lượng tốt, giá hơi cao. Mong shop có thêm màu tròng nâu trà.',
    },
  ],
  // Nước hoa Santal & Amberwood — Hương Việt
  143: [
    {
      by: 'thuha',
      rating: 5,
      day: 5,
      photos: ['angle'],
      content:
        'Mùi gỗ đàn hương ấm áp, lúc đầu hơi cay tiêu hồng, 30 phút sau ngọt dịu hổ phách. Xịt 2 nhát buổi sáng còn thơm đến tối.',
    },
    {
      by: 'dang',
      rating: 5,
      day: 9,
      content:
        'Mua chai 100ml Fullbox, hộp in nhũ rất sang, chai thủy tinh đáy dày nặng tay. Mùi unisex nên hai vợ chồng dùng chung.',
    },
    {
      by: 'phuongthao',
      rating: 4,
      day: 12,
      content:
        'Hương đẹp, lưu hương tốt nhưng độ tỏa hơi gần, phải đứng gần mới ngửi thấy. Hợp đi làm văn phòng.',
      reply:
        'Dòng Extrait bám da hơn là tỏa xa ạ. Chị thử xịt thêm lên khăn choàng để hương lan rộng hơn nhé.',
    },
    {
      by: 'ngocanh',
      rating: 5,
      day: 16,
      content:
        'Mua chai mini 10ml dùng thử trước, thích quá nên đặt luôn chai 50ml. Mùi không hề hắc, rất sạch.',
    },
    {
      by: 'nhan',
      rating: 5,
      day: 20,
      photos: ['detail'],
      content:
        'Màng co và tem niêm phong còn nguyên, kèm túi nhung và thiệp viết tay. Rất đáng tiền so với nước hoa niche nhập khẩu.',
    },
    {
      by: 'dieulinh',
      rating: 5,
      day: 24,
      content:
        'Mùi gỗ trầm ấm hợp thời tiết se lạnh. Đã giới thiệu cho mấy bạn cùng phòng.',
    },
    {
      by: 'phuc',
      rating: 3,
      day: 26,
      content:
        'Mùi thơm nhưng mình thích hương tươi mát hơn, chai này hơi trầm với mình. Chất lượng thì không có gì sai.',
      reply:
        'Cảm ơn anh Phúc đã góp ý thẳng thắn. Nếu thích hương tươi mát, anh thử dòng Hoa Bưởi & Trà Xanh của xưởng ạ.',
    },
  ],
  // Serum vàng 24K — Hương Việt
  144: [
    {
      by: 'minhchau',
      rating: 5,
      day: 6,
      photos: ['detail'],
      content:
        'Serum dạng gel lỏng, thấm nhanh không bết. Dùng 3 tuần thấy da sáng và mịn hơn, sáng dậy không còn xỉn màu.',
    },
    {
      by: 'thaovy',
      rating: 4,
      day: 10,
      content:
        'Kết cấu dễ chịu, mùi nhẹ. Da mình hỗn hợp thiên dầu dùng ban ngày hơi bóng, dùng buổi tối thì ổn.',
      reply:
        'Với da dầu chị dùng 2–3 giọt buổi tối là đủ, ban ngày ưu tiên lớp mỏng và kem chống nắng ạ.',
    },
    {
      by: 'haiyen',
      rating: 5,
      day: 14,
      content:
        'Chai thủy tinh tối màu, ống nhỏ giọt tiện. Da mình nhạy cảm dùng không kích ứng, đã thử sau tai trước như hướng dẫn.',
    },
    {
      by: 'thuha',
      rating: 5,
      day: 19,
      content:
        'Mua làm quà cho mẹ, hộp đẹp, thành phần ghi rõ ràng. Mẹ dùng thấy da căng hơn.',
    },
    {
      by: 'lanphuong',
      rating: 4,
      day: 23,
      content:
        'Cấp ẩm tốt, còn sáng da thì cần dùng lâu hơn mới thấy rõ. Giá hơi cao.',
    },
    {
      by: 'khanhlinh',
      rating: 5,
      day: 26,
      content:
        'Đã dùng hết chai đầu, đang mua chai thứ hai. Da đều màu hơn hẳn.',
    },
  ],
  // Bình gốm Wabi-Sabi — Gốm Mộc
  147: [
    {
      by: 'phuongthao',
      rating: 5,
      day: 7,
      photos: ['warm', 'detail'],
      content:
        'Mình lấy bản Men Tro cao 32cm, men loang ngoài đời đẹp hơn ảnh, mỗi góc nhìn một sắc. Cắm cành khô góc phòng khách rất có không khí.',
    },
    {
      by: 'long',
      rating: 5,
      day: 10,
      content:
        'Đóng gói 5 lớp, xốp hơi dày, thùng không móp chút nào. Ship vào Sài Gòn an toàn.',
    },
    {
      by: 'minhchau',
      rating: 4,
      day: 13,
      content: 'Bình đẹp nhưng đáy hơi ráp, đặt lên bàn gỗ phải lót thêm nỉ.',
      reply:
        'Đáy bình để mộc cho thoát ẩm khi nung ạ. Chị lót một miếng nỉ là bảo vệ được mặt bàn, cảm ơn chị đã tinh ý!',
    },
    {
      by: 'dieulinh',
      rating: 5,
      day: 17,
      content:
        'Đúng chất wabi-sabi, men rạn tự nhiên nhìn rất thiền. Mua bản 26cm để bàn làm việc.',
    },
    {
      by: 'bao',
      rating: 5,
      day: 21,
      content:
        'Mua tặng sếp dịp khai trương văn phòng, sếp khen quà tinh tế. Hộp kraft in logo xưởng mộc mạc mà sang.',
    },
    {
      by: 'thaovy',
      rating: 5,
      day: 25,
      content:
        'Mỗi bình một kiểu loang men, shop gửi ảnh thật để mình chọn trước khi gửi, rất chu đáo.',
    },
  ],
  // Áo thun cotton compact — An Nhiên
  149: [
    {
      by: 'nhan',
      rating: 5,
      day: 8,
      photos: ['angle'],
      content:
        'Áo Trắng Ngà size L, mình cao 1m75 nặng 72kg mặc vừa đẹp, không bó. Vải compact dày dặn, giặt máy 5 lần chưa xù hay bai cổ.',
    },
    {
      by: 'huy',
      rating: 5,
      day: 11,
      content:
        'Cổ bo rib chắc chắn, đường may chần đều. Áo trắng không bị lộ, mặc trong vest rất ổn.',
    },
    {
      by: 'dat',
      rating: 4,
      day: 14,
      content:
        'Chất áo tốt nhưng màu Xám Tiêu hơi khác ảnh, ngả xanh nhẹ. Vẫn hài lòng.',
    },
    {
      by: 'dang',
      rating: 5,
      day: 17,
      content:
        'Mua đủ 3 màu, giá cao hơn áo thun thường nhưng mặc là thấy khác. Phơi xong mặc luôn, không cần ủi.',
    },
    {
      by: 'phuc',
      rating: 5,
      day: 21,
      content:
        'Size chuẩn theo bảng: cao 1m68 nặng 64kg lấy M vừa khít. Shop đóng túi kraft gọn gàng.',
    },
    {
      by: 'khang',
      rating: 4,
      day: 24,
      content:
        'Áo tốt, nhưng trời nóng mặc hơi dày một chút, hợp thời tiết mát hơn.',
      reply:
        'Cảm ơn anh Khang. Mùa nóng anh có thể tham khảo áo cotton Pima mỏng nhẹ hơn của tiệm ạ.',
    },
  ],
  // Quần tây xếp ly — An Nhiên
  151: [
    {
      by: 'tuan',
      rating: 5,
      day: 7,
      photos: ['detail'],
      content:
        'Lấy màu Xám Tro Than size 31, eo 81cm vừa chuẩn. Ly trước giữ nếp rất tốt, ngồi văn phòng cả ngày vẫn thẳng ly.',
    },
    {
      by: 'kiet',
      rating: 5,
      day: 10,
      content:
        'Tiệm sửa lai miễn phí theo chiều cao, gửi số đo qua chat là xong. Vải mát, không bí.',
    },
    {
      by: 'bao',
      rating: 4,
      day: 14,
      content:
        'Quần đẹp, phom chuẩn. Vải hơi dễ bám lông thú cưng nhà mình, phải dùng cây lăn bụi.',
      reply:
        'Chất wool blend có bề mặt mềm nên dễ bám lông ạ, anh chải xuôi thớ vải bằng bàn chải lông mềm là sạch.',
    },
    {
      by: 'long',
      rating: 5,
      day: 18,
      content:
        'Phối với sơ mi Oxford của tiệm rất hợp. Cạp có lót chống trượt áo nên ngồi đứng không tuột áo.',
    },
    {
      by: 'thinh',
      rating: 5,
      day: 22,
      photos: ['angle'],
      content:
        'Đường may tinh tế, nhìn đúng chất sartorial. Đã mua thêm màu Nâu Be.',
    },
  ],
  // Bình hoa gốm mộc — Gốm Mộc
  283: [
    {
      by: 'ngocanh',
      rating: 5,
      day: 6,
      photos: ['warm'],
      content:
        'Bình tạo hình lạ mắt, men loang xanh ngọc pha nâu đất rất đẹp. Đặt ở kệ sách là điểm nhấn của cả phòng.',
    },
    {
      by: 'maichi',
      rating: 5,
      day: 9,
      content:
        'Hàng thủ công nên mỗi bình một nét, mình thích những vết rạn men tự nhiên. Đóng gói chống sốc rất kỹ.',
    },
    {
      by: 'minhchau',
      rating: 4,
      day: 13,
      content:
        'Bình đẹp nhưng nặng hơn mình nghĩ, nên cân nhắc khi để trên kệ mỏng.',
      reply:
        'Gốm sa thạch nung cao nên khá đặc và nặng ạ, chị đặt trên mặt phẳng chắc chắn giúp xưởng nhé.',
    },
    {
      by: 'dieulinh',
      rating: 5,
      day: 18,
      content:
        'Mua bản cao 38cm cắm cành lá khô, nhìn như đồ trưng bày bảo tàng. Rất đáng tiền.',
    },
    {
      by: 'haiyen',
      rating: 5,
      day: 23,
      photos: ['detail'],
      content:
        'Chụp cận men cho mọi người xem: lớp men dày, sờ vào có độ sần nhẹ rất thật tay.',
    },
  ],
};

/** Ảnh "người mua chụp" dựng từ ảnh sản phẩm: cận cảnh, nghiêng góc máy, hoặc ánh đèn ấm có viền tối. */
async function derivePhoto(
  src: string,
  out: string,
  kind: Photo,
  seed: number,
) {
  const meta = await sharp(src).metadata();
  const w = meta.width ?? 900;
  const h = meta.height ?? 1200;
  let pipeline: ReturnType<typeof sharp>;
  if (kind === 'detail') {
    const cw = Math.round(w * 0.55);
    const ch = Math.round(h * 0.55);
    const left = Math.round((w - cw) * (0.3 + 0.1 * (seed % 5)));
    const top = Math.round((h - ch) * (0.35 + 0.15 * (seed % 3)));
    pipeline = sharp(src)
      .extract({ left, top, width: cw, height: ch })
      .resize({ width: 900 })
      .modulate({ brightness: 1.05, saturation: 0.92 })
      .sharpen();
  } else if (kind === 'angle') {
    const rotated = await sharp(src)
      .rotate(seed % 2 ? 5 : -5, { background: '#efe9df' })
      .jpeg()
      .toBuffer({ resolveWithObject: true });
    const cw = Math.round(rotated.info.width * 0.78);
    const ch = Math.round(rotated.info.height * 0.78);
    pipeline = sharp(rotated.data)
      .extract({
        left: Math.round((rotated.info.width - cw) / 2),
        top: Math.round((rotated.info.height - ch) / 2),
        width: cw,
        height: ch,
      })
      .resize({ width: 900 })
      .modulate({ brightness: 0.98, saturation: 1.05 });
  } else {
    const vignette = Buffer.from(
      `<svg width="${w}" height="${h}"><defs><radialGradient id="g" cx="50%" cy="45%" r="75%"><stop offset="55%" stop-color="#ffffff"/><stop offset="100%" stop-color="#b9a98f"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
    );
    const warmed = await sharp(src)
      .composite([{ input: vignette, blend: 'multiply' }])
      .jpeg()
      .toBuffer();
    pipeline = sharp(warmed)
      .modulate({ brightness: 1.03, saturation: 1.08, hue: 8 })
      .resize({ width: 900 });
  }
  await pipeline.jpeg({ quality: 76, mozjpeg: true }).toFile(out);
}

async function removeDemo() {
  const users = await prisma.user.findMany({
    where: { email: { endsWith: `@${DOMAIN}` } },
    select: { id: true },
  });
  const ids = users.map((u) => u.id);
  const reviews = await prisma.review.deleteMany({
    where: { userId: { in: ids } },
  });
  await prisma.refreshToken
    .deleteMany({ where: { userId: { in: ids } } })
    .catch(() => undefined);
  const deleted = await prisma.user.deleteMany({ where: { id: { in: ids } } });
  if (existsSync(PHOTO_DIR))
    rmSync(PHOTO_DIR, { recursive: true, force: true });
  console.log(
    `  ✓ Đã xóa ${reviews.count} đánh giá demo, ${deleted.count} tài khoản demo và thư mục ảnh demo`,
  );
}

async function main() {
  if (process.argv.includes('--remove')) {
    await removeDemo();
    return;
  }
  // Tạo lại từ đầu để nội dung luôn khớp script
  await removeDemo();
  mkdirSync(PHOTO_DIR, { recursive: true });

  const role = await prisma.role.findFirstOrThrow({
    where: { name: 'USER', deletedAt: null },
  });
  const unusablePassword = await bcrypt.hash(randomUUID(), 10);
  const userIds: Record<string, number> = {};
  let n = 0;
  for (const [key, name] of Object.entries(REVIEWERS)) {
    n++;
    const user = await prisma.user.create({
      data: {
        email: `${key}@${DOMAIN}`,
        name,
        password: unusablePassword,
        phoneNumber: `09${String(10000000 + n * 7919).slice(-8)}`,
        roleId: role.id,
        status: 'ACTIVE',
        createdAt: new Date(CATALOG_LAUNCH.getTime() - 30 * 86_400_000),
      },
    });
    userIds[key] = user.id;
  }

  let total = 0;
  let withPhotos = 0;
  for (const [pid, list] of Object.entries(REVIEWS)) {
    const productId = Number(pid);
    const product = await prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: {
        id: true,
        createdAt: true,
        skus: {
          where: { deletedAt: null },
          select: { images: true },
          orderBy: { id: 'asc' },
          take: 1,
        },
      },
    });
    if (!product) {
      console.warn(`  ! Bỏ qua #${productId}: không có sản phẩm`);
      continue;
    }
    // Sản phẩm thêm vào catalog sau (11/11) được đưa về cùng ngày lên sàn với lô đầu để ngày đánh giá hợp lý
    if (product.createdAt > CATALOG_LAUNCH) {
      await prisma.product.update({
        where: { id: productId },
        data: { createdAt: CATALOG_LAUNCH },
      });
    }
    const image = (product.skus[0]?.images as string[] | undefined)?.[0];
    const source = image ? join(process.cwd(), image.replace(/^\//, '')) : null;
    for (const [i, r] of list.entries()) {
      const createdAt = new Date(
        CATALOG_LAUNCH.getTime() +
          r.day * 86_400_000 +
          ((i * 5 + 9) % 13) * 3_600_000,
      );
      const photos: string[] = [];
      if (r.photos && source && existsSync(source)) {
        for (const [k, kind] of r.photos.entries()) {
          const file = `p${productId}-r${i + 1}-${kind}.jpg`;
          await derivePhoto(
            source,
            join(PHOTO_DIR, file),
            kind,
            productId + i + k,
          );
          photos.push(`${PHOTO_URL}/${file}`);
        }
      }
      await prisma.review.create({
        data: {
          productId,
          userId: userIds[r.by],
          rating: r.rating,
          content: r.content,
          images: photos,
          createdAt,
          ...(r.reply
            ? {
                replyContent: r.reply,
                repliedAt: new Date(createdAt.getTime() + 20 * 3_600_000),
              }
            : {}),
        },
      });
      total++;
      if (photos.length) withPhotos++;
    }
    const avg = list.reduce((s, r) => s + r.rating, 0) / list.length;
    console.log(
      `  ✓ #${productId}: ${list.length} đánh giá, trung bình ${avg.toFixed(1)}★`,
    );
  }
  console.log(
    `  ✓ Tổng ${total} đánh giá (${withPhotos} có ảnh) từ ${Object.keys(REVIEWERS).length} tài khoản demo`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
