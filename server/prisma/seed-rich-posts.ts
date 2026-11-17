import { PrismaClient, SellerPostType } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('✨ Đang bổ sung bài đăng phong phú cho 5 thương hiệu Việt...');

  // Tìm 5 seller
  const seller1 = await prisma.user.findFirst({
    where: { email: 'maison@atelier.com' },
    include: { createdProducts: true },
  });
  const seller2 = await prisma.user.findFirst({
    where: { email: 'heritage@oxford.com' },
    include: { createdProducts: true },
  });
  const seller3 = await prisma.user.findFirst({
    where: { email: 'chrono@heritage.com' },
    include: { createdProducts: true },
  });
  const seller4 = await prisma.user.findFirst({
    where: { email: 'larome@perfume.com' },
    include: { createdProducts: true },
  });
  const seller5 = await prisma.user.findFirst({
    where: { email: 'nordic@living.com' },
    include: { createdProducts: true },
  });

  if (!seller1 || !seller2 || !seller3 || !seller4 || !seller5) {
    console.error('Không tìm thấy đủ 5 seller!');
    return;
  }

  const richPosts = [
    // ── 1. Tiệm May Lụa An Nhiên ─────────────────────────────────────────────
    {
      sellerId: seller1.id,
      type: SellerPostType.NEW_PRODUCT,
      content:
        'Bộ sưu tập Áo Dài Tơ Tằm Hà Đông mùa mới đã hoàn thiện tại xưởng.\n\nSợi lụa được dệt từ kén tằm tự nhiên, nhuộm thủ công bằng vỏ cây rừng để đạt sắc màu đằm thắm. Tà áo rủ mềm, bay bổng theo từng bước đi của nàng thơ.',
      images: [
        '/uploads/products/fashion_silk/silk_05.jpg',
        '/uploads/products/fashion_silk/silk_01.jpg',
      ],
      productId: seller1.createdProducts[0]?.id || null,
      isPinned: true,
      likesCount: 38,
    },
    {
      sellerId: seller1.id,
      type: SellerPostType.STORY,
      content:
        'Hơn 40 giờ thêu tay hoa sen trên nền lụa tơ sống.\n\nNgười thợ thêu lành nghề tại An Nhiên phải giữ nhịp thở thật đều và tĩnh tâm, từng mũi kim giấu chỉ phải chuẩn xác đến từng milimet để cánh sen có độ chuyển màu óng ánh dưới ánh nắng mai.',
      images: [
        '/uploads/feed/artisan_stories/artisan_05.jpg',
        '/uploads/products/fashion_silk/silk_06.jpg',
      ],
      productId: null,
      isPinned: false,
      likesCount: 52,
    },
    {
      sellerId: seller1.id,
      type: SellerPostType.ANNOUNCEMENT,
      content:
        'Thông báo lịch may đo thiết kế riêng cho dịp lễ hội cuối năm.\n\nTiệm chỉ nhận giới hạn 10 đơn may đo theo số đo chuẩn cá nhân mỗi tuần để đảm bảo từng đường kim mũi chỉ hoàn mỹ nhất. Quý khách vui lòng nhắn tin trước để đặt lịch hẹn.',
      images: ['/uploads/products/fashion_silk/silk_07.jpg'],
      productId: seller1.createdProducts[1]?.id || null,
      isPinned: false,
      likesCount: 29,
    },

    // ── 2. Đồ Da Thủ Công Hồn Xưa ───────────────────────────────────────────
    {
      sellerId: seller2.id,
      type: SellerPostType.NEW_PRODUCT,
      content:
        'Túi Tote Da Bò Sáp Ngựa Điên (Crazy Horse Leather) hoàn thiện sáng nay.\n\nĐặc tính của da sáp là càng dùng càng bóng, vết xước nhẹ xoa tay là mờ và tự lưu lại dấu ấn cá nhân của người sử dụng theo thời gian. Quai xách may chỉ sáp tròn đan chéo chịu lực trên 20kg.',
      images: [
        '/uploads/products/leather_bespoke/leather_05.jpg',
        '/uploads/products/leather_bespoke/leather_06.jpg',
      ],
      productId: seller2.createdProducts[0]?.id || null,
      isPinned: true,
      likesCount: 47,
    },
    {
      sellerId: seller2.id,
      type: SellerPostType.STORY,
      content:
        'Nhật ký đục lỗ và khâu tay truyền thống Saddle Stitch.\n\nKhác với may máy sợi chỉ dễ tuột khi đứt, đường khâu tay hai kim bắt chéo của thợ thủ công Hồn Xưa đảm bảo dù có mòn một mắt chỉ thì cả đường may vẫn vững chãi bền bỉ hàng chục năm.',
      images: ['/uploads/feed/artisan_stories/artisan_07.jpg'],
      productId: null,
      isPinned: false,
      likesCount: 65,
    },
    {
      sellerId: seller2.id,
      type: SellerPostType.ANNOUNCEMENT,
      content:
        'Đặc quyền cho khách hàng: Khắc tên và lời nhắn cá nhân miễn phí trên tất cả sản phẩm ví và sổ da thủ công từ nay đến hết tháng.',
      images: ['/uploads/products/leather_bespoke/leather_09.jpg'],
      productId: seller2.createdProducts[1]?.id || null,
      isPinned: false,
      likesCount: 31,
    },

    // ── 3. Trang Sức Bạc Tinh Khôi ──────────────────────────────────────────
    {
      sellerId: seller3.id,
      type: SellerPostType.NEW_PRODUCT,
      content:
        'Mẫu nhẫn Bạc 925 đính Ngọc Trai Nước Ngọt tự nhiên.\n\nThân nhẫn được uốn lượn phỏng theo hình dáng cành liễu mùa xuân, bề mặt chải xước mờ satin tạo cảm giác cổ điển thanh lịch, không quá phô trương nhưng đầy khí chất.',
      images: [
        '/uploads/products/jewelry_watches/jewel_03.jpg',
        '/uploads/products/jewelry_watches/jewel_04.jpg',
      ],
      productId: seller3.createdProducts[0]?.id || null,
      isPinned: true,
      likesCount: 74,
    },
    {
      sellerId: seller3.id,
      type: SellerPostType.STORY,
      content:
        'Bạc Ý 925 qua bàn tay người thợ kim hoàn.\n\nTừ thanh bạc thô nung chảy, cán mỏng, uốn nắn đến khâu đánh bóng bằng bột đá tự nhiên. Mỗi món trang sức nhỏ bé là sự chắt chiu của lòng kiên nhẫn và tình yêu với cái đẹp vĩnh cửu.',
      images: ['/uploads/products/jewelry_watches/jewel_05.jpg'],
      productId: null,
      isPinned: false,
      likesCount: 41,
    },

    // ── 4. Trà Hương Việt Cổ Truyền ─────────────────────────────────────────
    {
      sellerId: seller4.id,
      type: SellerPostType.NEW_PRODUCT,
      content:
        'Mùa sen Bách Diệp Tây Hồ đã ngậm đủ sương sớm.\n\nTrà búp Shan Tuyết cổ thụ được ướp trực tiếp trong lòng bông sen Tây Hồ vừa chớm nở lúc 4 giờ sáng, sau đó bọc lá chuối tươi và ủ lạnh sâu để giữ nguyên vẹn vị ngọt hậu thanh tao quý giá.',
      images: [
        '/uploads/products/scent_tea/scent_07.jpg',
        '/uploads/products/scent_tea/scent_08.jpg',
      ],
      productId: seller4.createdProducts[0]?.id || null,
      isPinned: true,
      likesCount: 88,
    },
    {
      sellerId: seller4.id,
      type: SellerPostType.STORY,
      content:
        'Chuyến đi săn trà Shan Tuyết trên đỉnh Tây Côn Lĩnh (Hà Giang).\n\nNhững cây chè cổ thụ hơn 300 năm tuổi sống giữa mây mù quanh năm, thân phủ đầy rêu phong và địa y. Búp trà mập mạp phủ lớp lông tuyết trắng muốt, khi pha ra nước trà vàng óng như mật ong rừng.',
      images: ['/uploads/feed/artisan_stories/artisan_08.jpg'],
      productId: null,
      isPinned: false,
      likesCount: 63,
    },

    // ── 5. Gốm Mộc Sài Gòn ───────────────────────────────────────────────────
    {
      sellerId: seller5.id,
      type: SellerPostType.NEW_PRODUCT,
      content:
        'Bộ Ấm Chén Men Tro Hỏa Biến mộc mạc cho bàn trà chiều.\n\nMen được tạo ra từ tro vỏ trấu và đất sét phù sa sông Đồng Nai, nung củi liên tục 72 giờ trong lò bầu truyền thống. Màu men biến ảo ngẫu nhiên theo nhiệt độ ngọn lửa, không chiếc nào giống chiếc nào.',
      images: [
        '/uploads/products/decor_ceramics/decor_04.jpg',
        '/uploads/products/decor_ceramics/decor_05.jpg',
      ],
      productId: seller5.createdProducts[0]?.id || null,
      isPinned: true,
      likesCount: 95,
    },
    {
      sellerId: seller5.id,
      type: SellerPostType.STORY,
      content:
        'Bàn tay lấm lem đất sét và sự an yên sau cánh cửa xưởng gốm.\n\nGiữa phố xá tấp nập, ngồi bên bàn xoay vuốt từng khối đất tròn đều giúp tâm trí dịu lại. Mỗi chiếc đĩa, chiếc cốc gốm mộc không hoàn hảo bóng loáng nhưng có hồn và chứa chan hơi ấm tình người.',
      images: ['/uploads/feed/artisan_stories/artisan_09.jpg'],
      productId: null,
      isPinned: false,
      likesCount: 82,
    },
  ];

  await prisma.sellerPost.deleteMany();
  for (const post of richPosts) {
    await prisma.sellerPost.create({
      data: {
        ...post,
        publishedAt: new Date(),
        productIds: post.productId ? [post.productId] : [],
      },
    });
  }

  console.log(
    `✅ Đã tạo thành công ${richPosts.length} bài đăng giàu cảm xúc cho 5 gian hàng!`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
