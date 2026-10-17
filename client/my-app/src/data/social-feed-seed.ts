import type { SocialFeedItem } from '../types/social-feed-extended';
import { getArtisanProductById } from './artisan-products';

// Helper tạo pinned product từ từ điển duy nhất
function makePinned(id: number) {
  const p = getArtisanProductById(id);
  if (!p) return undefined;
  return {
    id: p.id,
    skuId: p.skuId,
    name: p.name,
    price: p.basePrice,
    originalPrice: p.virtualPrice,
    discountPercent: p.discountPercent,
    image: p.image,
    rating: p.rating,
    soldCount: p.soldCount,
    shopName: p.shopName,
    shopId: p.shopId,
    categoryName: p.categoryName,
    commissionRate: Math.round(p.affiliateRate * 100),
  };
}

export const SOCIAL_FEED_SEED_ITEMS: SocialFeedItem[] = [
  // ── 1. SHORT_VIDEO: Phóng sự xưởng may Lụa An Nhiên (Đầm Lụa Satin Silk) ─────────────────────
  {
    id: 'vid-1',
    type: 'SHORT_VIDEO',
    author: {
      id: 38,
      name: 'Tiệm May Lụa An Nhiên',
      shopName: 'Tiệm May Lụa An Nhiên',
      handle: '@annhien_silk',
      avatar: 'https://images.unsplash.com/photo-1544441893-675973e31985?w=400&q=80',
      isMall: true,
      isVerified: true,
      badgeText: 'Xưởng May Bảo Lộc',
      followersCount: 18400,
      isFollowing: false,
      location: 'Bảo Lộc, Lâm Đồng',
    },
    content:
      'Thước phim xưởng may: 48 giờ dệt sợi tơ tằm Mulberry Bảo Lộc và quy trình khâu giấu chỉ thủ công cho chiếc đầm dạ hội satin silk. Cảm nhận độ rủ tự nhiên mềm mại của lụa tơ tằm qua từng đường cắt may đo chuẩn xác.',
    hashtags: ['LAtelier', 'LuaBaoLoc', 'DamLuaDaHoi', 'ThoiTrangThietKe', 'MulberrySilk'],
    mentions: ['@annhien_silk'],
    createdAt: '2 giờ trước',
    likesCount: 1840,
    commentsCount: 76,
    sharesCount: 34,
    savesCount: 210,
    viewsCount: 14200,
    videoData: {
      videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-fashion-model-in-a-red-dress-9807-large.mp4',
      posterUrl: 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=800&q=80',
      soundTitle: 'Tiếng thoi đưa dệt lụa Bảo Lộc · Giai điệu mộc An Nhiên',
      soundAuthor: 'Tiệm May Lụa An Nhiên',
      duration: '0:45',
    },
    pinnedProduct: makePinned(118),
    comments: [
      {
        id: 'c1-1',
        userName: 'Ngọc Lan',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&q=80',
        content: 'Chất lụa này rủ phom đẹp quá, mặc đi tiệc tối có bị nhăn nhiều ở phần hông không shop?',
        createdAt: '1 giờ trước',
        likesCount: 18,
        isVerifiedBuyer: true,
        badge: 'Đã mua hàng',
        creatorReply: {
          creatorName: 'Tiệm May Lụa An Nhiên',
          content: 'Dạ lụa satin dệt mật độ cao nên giữ nếp rất tốt, chỉ cần treo móc gỗ phẳng phiu là luôn mượt mà nha nàng!',
          createdAt: '45 phút trước',
        },
      },
      {
        id: 'c1-2',
        userName: 'Phương Thảo',
        userAvatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=120&q=80',
        content: 'Mình 1m60 nặng 50kg thì mặc size S hay M vừa người nhất ạ?',
        createdAt: '30 phút trước',
        likesCount: 6,
      },
    ],
  },

  // ── 2. KOC_REVIEW: Mai Anh Stylist (Áo Dài Lụa Tơ Tằm Thêu Sen) ──────────────────────────
  {
    id: 'rev-1',
    type: 'KOC_REVIEW',
    author: {
      id: 15,
      name: 'Mai Anh Stylist',
      handle: '@maianh_stylist',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80',
      isVerified: true,
      badgeText: 'Curator Thời Trang',
      followersCount: 86400,
      isFollowing: true,
      location: 'Hà Nội',
    },
    content:
      'Trải nghiệm chiếc áo dài lụa tơ tằm thêu sen tay từ Tiệm May An Nhiên. Chất lụa mát lịm, hoa sen thêu chỉ tơ bóng rất thanh thoát khi ra nắng. Điểm trừ nhỏ: vì là lụa tự nhiên 100% nên nếu ngồi xe lâu sẽ có nếp gấp nhẹ ở tà, cần là hơi nước nhẹ là phẳng lại ngay. Đáng từng xu cho một tác phẩm may đo thủ công.',
    hashtags: ['LAtelier', 'AoDaiLua', 'LuaBaoLoc', 'TheuTayThuCong', 'OOTD'],
    mentions: ['@annhien_silk'],
    createdAt: '4 giờ trước',
    likesCount: 960,
    commentsCount: 42,
    sharesCount: 19,
    savesCount: 135,
    viewsCount: 8900,
    reviewData: {
      rating: 4.9,
      verifiedOrder: true,
      boughtProductName: 'Áo Dài Lụa Tơ Tằm Bảo Lộc Dáng Suông Thêu Hoa Sen',
      fitFeedback: 'Cao 1m63, nặng 51kg mặc size M dáng suông vừa vặn, tà áo thướt tha cách mặt đất 15cm khi đi guốc 5cm.',
      photos: [
        'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&q=80',
        'https://images.unsplash.com/photo-1550614000-4895a10e1bfd?w=800&q=80',
      ],
    },
    pinnedProduct: makePinned(121),
    comments: [
      {
        id: 'c2-1',
        userName: 'Hồng Vân',
        userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120&q=80',
        content: 'Chị Mai Anh phối cùng quần lụa trắng hay màu be ngà vậy chị ơi?',
        createdAt: '3 giờ trước',
        likesCount: 12,
        creatorReply: {
          creatorName: 'Mai Anh Stylist',
          content: 'Chị phối quần màu be ngà cùng chất lụa dệt mờ cho tổng thể thanh lịch và nền nã nha em!',
          createdAt: '2 giờ trước',
        },
      },
    ],
  },

  // ── 3. SHORT_VIDEO: Nghệ nhân Tuấn Hưng (Giày Da Oxford Bespoke) ─────────────────────────
  {
    id: 'vid-2',
    type: 'SHORT_VIDEO',
    author: {
      id: 39,
      name: 'Tuấn Hưng Leathercraft',
      shopName: 'Đồ Da Thủ Công Hồn Xưa',
      handle: '@tuanhung_leather',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&q=80',
      isMall: true,
      isVerified: true,
      badgeText: 'Nghệ Nhân Đồ Da',
      followersCount: 42100,
      isFollowing: false,
      location: 'Quận 1, TP. HCM',
    },
    content:
      'Hơn 40 giờ khâu tay đôi giày Oxford Bespoke da Box Calf Pháp. Từng mũi chỉ sáp cấu trúc Goodyear Welted được siết chắc chắn để đôi giày có thể đồng hành 10-15 năm và dễ dàng thay đế khi mòn. Da mộc càng đi càng ôm sát lòng bàn chân.',
    hashtags: ['LAtelier', 'DoDaBespoke', 'GiayOxford', 'GoodyearWelted', 'ThuCongViet'],
    createdAt: 'Hôm qua lúc 14:15',
    likesCount: 2450,
    commentsCount: 118,
    sharesCount: 52,
    savesCount: 380,
    viewsCount: 22400,
    videoData: {
      videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-hands-working-with-leather-material-43093-large.mp4',
      posterUrl: 'https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?w=800&q=80',
      soundTitle: 'Tuấn Hưng · Nhịp búa & khâu da chỉ sáp (Leather ASMR)',
      soundAuthor: 'Tuấn Hưng Leathercraft',
      duration: '0:58',
    },
    pinnedProduct: makePinned(122),
    comments: [
      {
        id: 'c3-1',
        userName: 'Đức Cường',
        userAvatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120&q=80',
        content: 'Chân bè mu bàn chân cao thì đi form Oxford này có bị tức chân không anh?',
        createdAt: 'Hôm qua lúc 16:30',
        likesCount: 14,
        creatorReply: {
          creatorName: 'Tuấn Hưng Leathercraft',
          content: 'Dạ xưởng có hỗ trợ điều chỉnh độ rộng mu bàn chân trên phom last gỗ miễn phí trước khi khâu đế nha anh!',
          createdAt: 'Hôm qua lúc 17:00',
        },
      },
    ],
  },

  // ── 4. KOC_REVIEW: Thùy Dương Review Gốm Wabi-Sabi Nung Củi ──────────────────────────────
  {
    id: 'rev-2',
    type: 'KOC_REVIEW',
    author: {
      id: 28,
      name: 'Thùy Dương Unboxing',
      handle: '@thuyduong_home',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&q=80',
      isVerified: true,
      badgeText: 'Curator Nhà & Không Gian',
      followersCount: 34200,
      isFollowing: false,
      location: 'TP. Hồ Chí Minh',
    },
    content:
      'Ghé studio mở hộp chiếc bình gốm Wabi-Sabi nung củi 72h của Nordic Art & Living. Vệt tro bay tự nhiên bám men hỏa biến sắc xanh rêu loang nâu trầm rất độc bản. Cầm nặng và chắc nịch tay. Điểm trừ là bề mặt mộc hơi nhám tay một chút, nhưng đó chính là nét đẹp nguyên sơ đúng chất mộc. Đóng gói hộp xốp đúc chèn rơm an toàn 100%.',
    hashtags: ['LAtelier', 'GomWabiSabi', 'GomNungCui', 'MenHoaBien', 'MinimalLiving'],
    createdAt: 'Hôm qua lúc 09:30',
    likesCount: 1280,
    commentsCount: 59,
    sharesCount: 28,
    savesCount: 195,
    viewsCount: 11200,
    reviewData: {
      rating: 4.9,
      verifiedOrder: true,
      boughtProductName: 'Bình Gốm Nghệ Thuật Wabi-Sabi Men Hỏa Biến Nung Củi',
      fitFeedback: 'Chiều cao 28cm, miệng bình 8cm cắm cành mận hoặc hoa sen khô lên dáng cực kỳ thanh tịnh.',
      photos: [
        'https://images.unsplash.com/photo-1612196808214-b8e1d6145a8c?w=800&q=80',
        'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?w=800&q=80',
      ],
    },
    pinnedProduct: makePinned(131),
    comments: [
      {
        id: 'c4-1',
        userName: 'Kim Oanh',
        userAvatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=120&q=80',
        content: 'Bình này chứa nước cắm hoa tươi qua đêm có bị ngấm ẩm ra đáy bình không chị?',
        createdAt: 'Hôm qua lúc 11:20',
        likesCount: 8,
        creatorReply: {
          creatorName: 'Thùy Dương Unboxing',
          content: 'Lòng bình đã được tráng men kín nung ở 1.280 độ C nên trữ nước hoàn toàn kín không rỉ giọt nào nha em!',
          createdAt: 'Hôm qua lúc 12:00',
        },
      },
    ],
  },

  // ── 5. BRAND_POST: BST Túi Duffle Da Bò Pull-Up (Hồn Xưa) ─────────────────────────────────
  {
    id: 'brand-1',
    type: 'BRAND_POST',
    author: {
      id: 39,
      name: 'Đồ Da Thủ Công Hồn Xưa',
      shopName: 'Đồ Da Thủ Công Hồn Xưa',
      handle: '@honxua_leather',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&q=80',
      isMall: true,
      isVerified: true,
      badgeText: 'Xưởng Đồ Da Thủ Công',
      followersCount: 29800,
      isFollowing: false,
      location: 'Quận 1, TP. HCM',
    },
    content:
      'Bộ sưu tập lữ hành mùa thu: Chiếc túi Duffle da bò sáp Pull-up nguyên tấm mang phong cách vintage cổ điển. Khoang chứa rộng rãi cho chuyến công tác 3-4 ngày, lót vải canvas dệt thô chống rách và phụ kiện khóa đồng đúc nguyên khối bền bỉ.',
    hashtags: ['LAtelier', 'TuiDaDuffle', 'DaBoPullUp', 'DoDaThuCong', 'TravelStyle'],
    createdAt: '2 ngày trước',
    likesCount: 1540,
    commentsCount: 64,
    sharesCount: 31,
    savesCount: 220,
    viewsCount: 13600,
    brandData: {
      lookbookTitle: 'BST Lữ Hành Di Sản 2026',
      collectionSeason: 'Thu Đông 2026',
      followerBonus: 'VOUCHER 100.000Đ DÀNH RIÊNG CHO FOLLOWER',
      carouselImages: [
        'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80',
        'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80',
        'https://images.unsplash.com/photo-1627123424574-724758594e93?w=800&q=80',
      ],
    },
    pinnedProduct: makePinned(123),
    comments: [
      {
        id: 'c5-1',
        userName: 'Nguyễn Văn Hùng',
        userAvatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=120&q=80',
        content: 'Chất da sáp Pull-up dày dặn cầm rất đầm tay, khóa đồng nguyên khối chắc chắn tuyệt vời!',
        createdAt: '1 ngày trước',
        likesCount: 15,
        isVerifiedBuyer: true,
      },
    ],
  },

  // ── 6. KOC_REVIEW: Quang Minh Review Nước Hoa Niche Santal & Amberwood ───────────────────
  {
    id: 'rev-3',
    type: 'KOC_REVIEW',
    author: {
      id: 33,
      name: 'Quang Minh Niche Scent',
      handle: '@minh_fragrance',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&q=80',
      isVerified: true,
      badgeText: 'Curator Nước Hoa Niche',
      followersCount: 51200,
      isFollowing: false,
      location: 'Hà Nội',
    },
    content:
      'Thử nghiệm chai Santal & Amberwood Extrait 100ml từ Maison de L’Arôme. Nồng độ 30% tinh dầu nên bám trên áo len đến tận hôm sau. Tông đầu bạch đậu khấu hơi nồng nhẹ trong 5 phút đầu, nhưng sau đó drydown xuống mùi gỗ đàn hương mịn như kem và hổ phách cực kỳ ấm áp, thích hợp cho thời tiết se lạnh. Chai thủy tinh đúc dày dặn, nắp kim loại nặng tay.',
    hashtags: ['LAtelier', 'NuocHoaNiche', 'SantalWood', 'Amberwood', 'MaisonDeLArome'],
    createdAt: '3 ngày trước',
    likesCount: 2180,
    commentsCount: 95,
    sharesCount: 46,
    savesCount: 340,
    viewsCount: 19800,
    reviewData: {
      rating: 4.8,
      verifiedOrder: true,
      boughtProductName: 'Nước Hoa Niche Santal & Amberwood Extrait 100ml',
      fitFeedback: 'Độ lưu hương: 10-12 tiếng. Độ tỏa hương: 1 cánh tay. Nốt hương chủ đạo: Gỗ đàn hương, Hổ phách, Bạch đậu khấu.',
      photos: [
        'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=800&q=80',
        'https://images.unsplash.com/photo-1547887537-6158d64c35b3?w=800&q=80',
      ],
    },
    pinnedProduct: makePinned(126),
    comments: [
      {
        id: 'c6-1',
        userName: 'Trần Đăng',
        userAvatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=120&q=80',
        content: 'Chai này đi làm văn phòng mùa thu đông xịt có bị gắt mũi không bác Minh?',
        createdAt: '2 ngày trước',
        likesCount: 11,
        creatorReply: {
          creatorName: 'Quang Minh Niche Scent',
          content: 'Không hề gắt nha bác, drydown mùi kem gỗ đàn hương mịn như nhung cực kỳ nịnh mũi luôn!',
          createdAt: '2 ngày trước',
        },
      },
    ],
  },

  // ── 7. KOC_REVIEW: KTS Hoàng Nam (Đèn Sàn Đá Travertine Nguyên Khối) ──────────────────────
  {
    id: 'rev-4',
    type: 'KOC_REVIEW',
    author: {
      id: 45,
      name: 'KTS Hoàng Nam Studio',
      handle: '@hoangnam_arch',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&q=80',
      isVerified: true,
      badgeText: 'Curator Nội Thất Kiến Trúc',
      followersCount: 22600,
      isFollowing: false,
      location: 'Đà Nẵng',
    },
    content:
      'Hoàn thiện góc đọc sách phòng khách với cây đèn sàn điêu khắc đá Travertine nguyên khối từ Nordic Art & Living. Bề mặt đá vôi tự nhiên với các lỗ rỗng địa chất mộc mạc kết hợp ánh sáng vàng 2700K cho cảm giác tĩnh tại, an yên. Thân đèn nặng gần 18kg nên đặt rất vững chãi, chỉ lưu ý khi dịch chuyển vị trí cần cẩn thận tránh làm xước sàn gỗ.',
    hashtags: ['LAtelier', 'DenDaTravertine', 'NoiThatToiGian', 'KienTrucNoiThat', 'WabiSabiHome'],
    createdAt: '4 ngày trước',
    likesCount: 890,
    commentsCount: 36,
    sharesCount: 15,
    savesCount: 160,
    viewsCount: 7800,
    reviewData: {
      rating: 4.95,
      verifiedOrder: true,
      boughtProductName: 'Đèn Sàn Điêu Khắc Đá Travertine Nguyên Khối',
      fitFeedback: 'Chiều cao 145cm, chân đế đá nguyên khối nặng 18kg, bóng LED Warm White 2700K dịu mắt.',
      photos: [
        'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&q=80',
      ],
    },
    pinnedProduct: makePinned(130),
    comments: [
      {
        id: 'c7-1',
        userName: 'Anh Tuấn',
        userAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&q=80',
        content: 'Chất đá Travertine này có phủ lớp chống bám bụi và chống thấm nước không kiến trúc sư?',
        createdAt: '3 ngày trước',
        likesCount: 7,
        creatorReply: {
          creatorName: 'KTS Hoàng Nam Studio',
          content: 'Đá đã được xử lý nano mờ giữ nguyên cấu trúc rỗng tự nhiên mà vẫn lau chùi bụi bẩn cực kỳ dễ dàng nha anh!',
          createdAt: '3 ngày trước',
        },
      },
    ],
  },

  // ── 8. BRAND_POST: Nến Thơm Tinh Dầu Oải Hương & Vanilla Grasse ──────────────────────────
  {
    id: 'brand-2',
    type: 'BRAND_POST',
    author: {
      id: 40,
      name: 'Maison de L’Arôme',
      shopName: 'Maison de L’Arôme',
      handle: '@maison_larome',
      avatar: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=200&q=80',
      isMall: true,
      isVerified: true,
      badgeText: 'Nhà Hương Thủ Công',
      followersCount: 38700,
      isFollowing: false,
      location: 'Grasse & Hà Nội',
    },
    content:
      'Góc phòng thư thái sau ngày dài làm việc: Từng hũ nến thơm được rót tay thủ công từ 100% sáp đậu nành thiên nhiên và tinh dầu nguyên chất nhập khẩu từ Grasse (Pháp). Bấc gỗ kép tạo tiếng nổ lách tách êm dịu, mang lại không gian thư giãn như spa tại gia.',
    hashtags: ['LAtelier', 'NenThomThuCong', 'TinhDauGrasse', 'ThuGianTaiGia', 'MaisonDeLArome'],
    createdAt: '5 ngày trước',
    likesCount: 1120,
    commentsCount: 48,
    sharesCount: 23,
    savesCount: 175,
    viewsCount: 9600,
    brandData: {
      lookbookTitle: 'BST Hương Thơm Tĩnh Tại Mùa Đông',
      collectionSeason: 'Đông 2026',
      followerBonus: 'VOUCHER 50.000Đ DÀNH RIÊNG CHO FOLLOWER',
      carouselImages: [
        'https://images.unsplash.com/photo-1603006905003-be475563bc59?w=800&q=80',
        'https://images.unsplash.com/photo-1608248597359-2ff9ec1d0f50?w=800&q=80',
      ],
    },
    pinnedProduct: makePinned(128),
    comments: [
      {
        id: 'c8-1',
        userName: 'Bích Ngọc',
        userAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&q=80',
        content: 'Mùi lavender này có bị hắc mùi hóa chất không shop, mình hay bị dị ứng mùi nồng?',
        createdAt: '4 ngày trước',
        likesCount: 9,
        creatorReply: {
          creatorName: 'Maison de L’Arôme',
          content: 'Dạ tinh dầu chiết xuất oải hương tự nhiên vùng Provence Pháp dịu nhẹ thư thái, không chứa hương liệu nhân tạo an toàn tuyệt đối cho người nhạy cảm nha bạn!',
          createdAt: '4 ngày trước',
        },
      },
    ],
  },
];
