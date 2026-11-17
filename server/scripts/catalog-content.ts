/**
 * Nội dung chuẩn hóa cho catalog demo: thương hiệu riêng của từng xưởng và bộ mô tả sản phẩm đầy đủ
 * (câu chuyện chế tác, thông số chất liệu, quy cách đóng gói, hướng dẫn bảo quản, bảo hành & đổi trả).
 *
 * Định dạng mô tả (trang sản phẩm hiển thị thành từng mục):
 *   đoạn mở đầu            → câu giới thiệu gốc của sản phẩm
 *   "## Tiêu đề"           → tiêu đề mục
 *   "- Nhãn: nội dung"     → dòng thông số
 *   "- nội dung"           → gạch đầu dòng
 */

export interface BrandDef {
  slug: string;
  shopId: number;
  name: string;
  monogram: string;
  tagline: string;
  color: string;
  description: string;
}

/** Mỗi xưởng một thương hiệu, logo monogram cùng hệ màu của sàn (ngà, vàng ánh kim, mực). */
export const BRANDS: BrandDef[] = [
  {
    slug: 'hon-xua-leather',
    shopId: 49,
    name: 'Hồn Xưa Leather',
    monogram: 'HX',
    tagline: 'LEATHER · HÀ NỘI',
    color: '#6b3f22',
    description:
      'Nhãn đồ da thủ công của xưởng Hồn Xưa trên phố Hàng Gai, Hà Nội: giày Goodyear Welted, túi, ví và phụ kiện da khâu tay mũi yên ngựa.',
  },
  {
    slug: 'an-nhien-atelier',
    shopId: 48,
    name: 'An Nhiên Atelier',
    monogram: 'AN',
    tagline: 'ATELIER · LỤA BẢO LỘC',
    color: '#8e0f12',
    description:
      'Nhãn thời trang may đo của Tiệm May Lụa An Nhiên: lụa tơ tằm Bảo Lộc, sơ mi, quần tây và áo dệt kim hoàn thiện thủ công.',
  },
  {
    slug: 'tinh-khoi-atelier',
    shopId: 50,
    name: 'Tinh Khôi Atelier',
    monogram: 'TK',
    tagline: 'BẠC · ĐỒNG HỒ · ĐÀ NẴNG',
    color: '#4a5560',
    description:
      'Nhãn trang sức bạc 925, đồng hồ, kính mắt và bút ký của xưởng kim hoàn Tinh Khôi tại Hải Châu, Đà Nẵng.',
  },
  {
    slug: 'huong-viet',
    shopId: 51,
    name: 'Hương Việt',
    monogram: 'HV',
    tagline: 'TRÀ · HƯƠNG · ĐÀ LẠT',
    color: '#2f5d4a',
    description:
      'Nhãn trà, nước hoa niche, nến thơm và mỹ phẩm thiên nhiên sản xuất theo lô nhỏ tại đồi chè Cầu Đất, Đà Lạt.',
  },
  {
    slug: 'gom-moc-studio',
    shopId: 52,
    name: 'Gốm Mộc Studio',
    monogram: 'GM',
    tagline: 'GỐM · KHÔNG GIAN SỐNG',
    color: '#8a4b2f',
    description:
      'Nhãn gốm men tro, men hỏa biến và đồ trang trí không gian sống của xưởng Gốm Mộc, TP. Hồ Chí Minh.',
  },
];

export function brandLogoSvg(b: BrandDef): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240" role="img" aria-label="${b.name}">
  <rect width="240" height="240" fill="#fdfcf9"/>
  <circle cx="120" cy="100" r="64" fill="none" stroke="#bf9b30" stroke-width="2.4"/>
  <circle cx="120" cy="100" r="56" fill="none" stroke="#bf9b30" stroke-width="0.8"/>
  <text x="120" y="119" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="50" font-weight="700" letter-spacing="3" fill="${b.color}">${b.monogram}</text>
  <text x="120" y="196" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="18" font-weight="700" letter-spacing="1.5" fill="#211d19">${b.name.toUpperCase()}</text>
  <text x="120" y="218" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="9" letter-spacing="3" fill="#6f675e">${b.tagline}</text>
</svg>
`;
}

export interface ProductFacts {
  id: number;
  name: string;
  categoryId: number;
  /** Câu giới thiệu gốc của sản phẩm — giữ làm đoạn mở đầu */
  lead: string;
  variants: Array<{ name: string; options: string[] }>;
}

interface Doc {
  story: string;
  specs: Array<[string, string]>;
  packaging: string[];
  care: string[];
  service: string[];
}

const CAT = {
  FASHION: 42,
  LEATHER: 43,
  WATCH_JEWEL: 44,
  SCENT: 45,
  DECOR: 46,
  TEE: 47,
  TROUSER: 48,
  SHIRT: 49,
  PEN: 50,
} as const;

/** Đoạn mở đầu của mô tả hiện có (phần trước mục "##" đầu tiên) — chạy lại script không bị lồng mô tả. */
export function leadOf(description: string): string {
  const cut = description.indexOf('\n## ');
  return (cut >= 0 ? description.slice(0, cut) : description).trim();
}

export function buildDescription(p: ProductFacts): string {
  const doc = OVERRIDES[p.id]?.(p) ?? draft(p);
  return [
    p.lead.trim(),
    '',
    '## Câu chuyện chế tác',
    doc.story,
    '',
    '## Thông số & chất liệu',
    ...doc.specs.map(([label, value]) => `- ${label}: ${value}`),
    '',
    '## Quy cách đóng gói',
    ...doc.packaging.map((x) => `- ${x}`),
    '',
    '## Hướng dẫn bảo quản',
    ...doc.care.map((x) => `- ${x}`),
    '',
    '## Bảo hành & đổi trả',
    ...doc.service.map((x) => `- ${x}`),
  ].join('\n');
}

const lower = (s: string) => s.toLocaleLowerCase('vi');
const has = (name: string, ...words: string[]) => {
  const n = lower(name);
  return words.some((w) => n.includes(lower(w)));
};
const pick = <T>(rules: Array<[boolean, T]>, fallback: T): T =>
  rules.find(([ok]) => ok)?.[1] ?? fallback;
const variantOf = (p: ProductFacts, ...names: string[]) =>
  p.variants.find((v) => names.some((n) => lower(v.name).includes(lower(n))));
const optionsText = (p: ProductFacts, ...names: string[]) =>
  variantOf(p, ...names)?.options.join(' · ');

const SIZE_EXCHANGE =
  'Đổi size miễn phí trong 7 ngày kể từ khi nhận (sản phẩm chưa qua sử dụng, còn nguyên tem mác)';
const RETURN_7_DAYS =
  'Đổi trả trong 7 ngày nếu sản phẩm lỗi hoặc không đúng mô tả, theo quy chế trả hàng của sàn';
const INSPECT =
  'Được đồng kiểm: mở hộp kiểm tra trước khi thanh toán với đơn COD';

function draft(p: ProductFacts): Doc {
  switch (p.categoryId) {
    case CAT.LEATHER:
      return leather(p);
    case CAT.FASHION:
      return womenswear(p);
    case CAT.TEE:
      return knitwear(p);
    case CAT.SHIRT:
      return shirt(p);
    case CAT.TROUSER:
      return trousers(p);
    case CAT.WATCH_JEWEL:
    case CAT.PEN:
      if (has(p.name, 'đồng hồ')) return watch(p);
      if (has(p.name, 'kính')) return eyewear(p);
      if (has(p.name, 'bút')) return pen(p);
      return jewelry(p);
    case CAT.SCENT:
      if (has(p.name, 'nước hoa')) return perfume(p);
      if (has(p.name, 'nến')) return candle(p);
      if (has(p.name, 'trầm', 'tinh dầu xông')) return incense(p);
      // mỹ phẩm trước trà: "Serum ... Trà Xanh" là serum, không phải trà
      if (
        has(
          p.name,
          'serum',
          'kem',
          'toner',
          'mặt nạ',
          'dầu tẩy',
          'dầu dưỡng',
          'xịt khoáng',
          'tinh chất',
          'huyết thanh',
        )
      )
        return skincare(p);
      if (has(p.name, 'trà')) return tea(p);
      return skincare(p);
    case CAT.DECOR:
    default:
      return decor(p);
  }
}

// ─────────────────────────────── Đồ da (Hồn Xưa) ───────────────────────────────

const LEATHER_CARE_SERVICE = [
  'Bảo hành da và đường khâu 2 năm',
  'Bảo dưỡng, làm sạch và đánh xi miễn phí trọn đời tại xưởng Hồn Xưa (gửi hàng tới xưởng)',
];

function hideOf(name: string): string {
  return pick(
    [
      [
        has(name, 'cá sấu'),
        'Da cá sấu Alligator nuôi trang trại, có giấy chứng nhận nguồn gốc',
      ],
      [
        has(name, 'epsom'),
        'Da bê Epsom dập vân hạt nhỏ, chống trầy xước và giữ phom tốt',
      ],
      [
        has(name, 'pháp'),
        'Da bê Box Calf thuộc crôm cao cấp nhập khẩu từ Pháp',
      ],
      [
        has(name, 'veg ý', 'da bò ý'),
        'Da bò thuộc thực vật (vegetable-tanned) nhập khẩu từ Ý',
      ],
      [
        has(name, 'pull-up', 'pull up'),
        'Da bò Pull-up thấm dầu sáp, đổi màu đẹp theo thời gian sử dụng',
      ],
      [
        has(name, 'veg-tan', 'mộc'),
        'Da bò thuộc thảo mộc nguyên tấm (veg-tan), lên màu nâu mật ong theo năm tháng',
      ],
      [
        has(name, 'sáp'),
        'Da bò sáp (waxed leather) dày dặn, bề mặt mờ cổ điển',
      ],
    ],
    'Da bò nguyên tấm (full-grain) tuyển chọn, giữ trọn lớp vân bề mặt',
  );
}

function finishOf(name: string): string {
  return pick(
    [
      [has(name, 'patina'), 'Aniline, đánh màu patina bằng tay nhiều lớp'],
      [has(name, 'epsom'), 'Semi-aniline, phủ mỏng chống bám bẩn'],
      [
        has(name, 'pull-up', 'pull up', 'sáp'),
        'Semi-aniline thấm dầu sáp, vết xước nhẹ tự mờ khi xoa tay',
      ],
      [
        has(name, 'cá sấu'),
        'Đánh bóng thủ công bằng đá agate, giữ ánh vảy tự nhiên',
      ],
    ],
    'Full aniline: nhuộm xuyên, không phủ sơn, giữ trọn vân da tự nhiên',
  );
}

function leather(p: ProductFacts): Doc {
  const n = p.name;
  const shoe = has(n, 'giày');
  const bag = has(n, 'túi', 'cặp', 'balo');
  const story = shoe
    ? `Mỗi đôi ${lower(n.split(' Da ')[0])} được nghệ nhân xưởng Hồn Xưa chế tác hoàn toàn bằng tay trên phố Hàng Gai, Hà Nội: dựng phom gỗ, cắt da theo thớ, gò mũi, khâu viền và đánh xi qua khoảng 30 giờ làm việc. Vân da tự nhiên nên mỗi đôi mang một sắc độ riêng, càng mang càng ôm chân và lên màu đẹp hơn.`
    : `${n} được làm trọn vẹn tại xưởng Hồn Xưa, phố Hàng Gai, Hà Nội. Từng miếng da được chọn theo thớ, cắt tay theo rập riêng, khâu mũi yên ngựa bằng chỉ sáp và mài cạnh nhiều lớp trước khi đến tay bạn. Vân da tự nhiên nên không có hai sản phẩm giống hệt nhau.`;
  const specs: Array<[string, string]> = [
    [shoe ? 'Da mũ giày' : 'Chất liệu', hideOf(n)],
    ['Hoàn thiện bề mặt', finishOf(n)],
  ];
  if (shoe) {
    const loafer = has(n, 'loafer', 'lười');
    const rubber = has(n, 'chống nước', 'chelsea');
    specs.push(
      [
        'Lót trong',
        'Da dê thuộc thảo mộc thoáng khí, lót gót da bê chống tuột gót',
      ],
      [
        'Đế',
        rubber
          ? 'Đế cao su lưu hóa gai sâu, chống trơn trượt và chịu nước'
          : loafer
            ? 'Đế da Ý dày 4,5 mm, mũi gắn cao su chống trơn'
            : 'Đế da Ý thuộc thảo mộc dày 5 mm, khâu rãnh ẩn (closed channel), gót da xếp lớp kèm cao su chống trơn',
      ],
      [
        'Cấu trúc',
        loafer
          ? 'Khâu Blake: nhẹ và mềm ngay từ lần mang đầu'
          : 'Goodyear Welted khâu viền bằng tay, thay đế (resole) được nhiều lần',
      ],
      [
        'Phom dáng',
        pick(
          [
            [
              has(n, 'chelsea'),
              'Cổ cao, thun co giãn hai bên, quai kéo sau gót',
            ],
            [
              has(n, 'derby'),
              'Thắt dây mở (open lacing), mũi tròn rộng thoải mái',
            ],
            [loafer, 'Mũi tròn thon, quai Penny cổ điển, xỏ chân tiện lợi'],
          ],
          'Mũi hạnh nhân (almond toe), thắt dây kín (closed lacing)',
        ),
      ],
      [
        'Cỡ giày',
        `${optionsText(p, 'cỡ giày') ?? 'EU 39 – 43'} (xem Bảng quy đổi kích cỡ cạnh mục chọn size)`,
      ],
    );
  } else {
    specs.push(
      [
        'Đường khâu',
        'Khâu tay mũi yên ngựa (saddle stitch) bằng chỉ sáp lin, bền hơn khâu máy',
      ],
      [
        'Cạnh da',
        'Mài và đánh sáp cạnh (edge burnishing) nhiều lớp, không sơn phủ',
      ],
    );
    if (bag) {
      specs.push(
        [
          'Phụ kiện kim loại',
          'Khóa, móc và đinh tán bằng đồng thau đúc nguyên khối',
        ],
        [
          'Lót trong',
          has(n, 'balo', 'cặp')
            ? 'Vải canvas cotton dày, ngăn chống sốc riêng cho laptop'
            : 'Vải canvas cotton dày, nhiều ngăn nhỏ đựng giấy tờ',
        ],
      );
    }
    const size = optionsText(p, 'kích thước');
    if (size && bag) specs.push(['Kích thước', size]);
    const carModels = optionsText(p, 'dòng xe');
    if (carModels)
      specs.push([
        'Dòng xe tương thích',
        `${carModels} (chọn đúng dòng xe để vừa khít chìa khóa)`,
      ]);
    if (has(n, 'khắc'))
      specs.push([
        'Cá nhân hóa',
        optionsText(p, 'khắc') ??
          'Khắc tên theo yêu cầu (ghi chú khi đặt hàng)',
      ]);
  }
  const packaging = shoe
    ? [
        'Hộp quà sơn mài đen in logo xưởng Hồn Xưa',
        'Hai túi vải nhung chống bụi, mỗi chiếc giày một túi',
        'Đón gót (shoehorn) bằng đồng thau',
        'Thẻ bảo hành và hướng dẫn chăm sóc viết tay',
      ]
    : bag
      ? [
          'Túi vải cotton chống bụi in logo xưởng',
          'Giấy nhồi giữ phom bên trong',
          'Hộp carton cứng nhiều lớp chống móp',
          'Thẻ bảo hành',
        ]
      : [
          'Hộp quà sơn mài nhỏ có nắp nam châm',
          'Túi vải nhung chống bụi',
          'Thiệp cảm ơn viết tay và thẻ bảo hành',
        ];
  const care = shoe
    ? [
        'Dưỡng da bằng kem dưỡng không màu 4–6 tuần một lần; đánh xi sáp ở mũi và gót để lên bóng',
        'Đặt cây giữ phom gỗ tuyết tùng (cedar shoe tree) sau mỗi lần mang để hút ẩm, khử mùi và giữ dáng mũi',
        'Mang luân phiên, để giày nghỉ 24 giờ giữa hai lần mang',
        'Gặp mưa: lau khô bằng khăn mềm, để khô tự nhiên nơi thoáng, tuyệt đối không sấy hay phơi nắng gắt',
      ]
    : has(n, 'cá sấu')
      ? [
          'Lau bằng khăn ẩm vắt kiệt, sau đó lau lại bằng khăn khô',
          'Dưỡng bằng kem chuyên dụng cho da bò sát 3 tháng một lần',
          'Tránh mồ hôi, nước hoa và nước biển; tháo dây khi tắm hoặc tập thể thao',
        ]
      : [
          'Lau bụi bằng khăn khô mềm; dưỡng da 2–3 tháng một lần bằng sáp ong hoặc kem dưỡng da',
          bag
            ? 'Không để túi quá tải hay chứa vật sắc nhọn'
            : 'Tránh để chung với chìa khóa, vật sắc nhọn trong túi quần',
          'Dính nước thì lau khô ngay, để khô tự nhiên; cất nơi khô thoáng, tránh ánh nắng trực tiếp',
        ];
  const service = [...LEATHER_CARE_SERVICE];
  if (shoe && !has(n, 'loafer', 'lười'))
    service.push('Thay đế (resole) có phí theo báo giá của xưởng');
  service.push(shoe ? SIZE_EXCHANGE : RETURN_7_DAYS, INSPECT);
  return { story, specs, packaging, care, service };
}

// ─────────────────────────────── Thời trang (An Nhiên) ───────────────────────────────

const AN_NHIEN = 'Tiệm May Lụa An Nhiên (phố Tràng Tiền, Hà Nội)';

const SILK_CARE = [
  'Giặt tay trong nước mát dưới 30°C với dung dịch trung tính (có thể dùng dầu gội), không ngâm quá 5 phút',
  'Không vắt xoắn: cuộn trong khăn bông thấm bớt nước rồi phơi trên móc gỗ nơi bóng râm',
  'Ủi mặt trái ở nhiệt độ thấp (chế độ lụa), lót một lớp khăn mỏng',
  'Cất trong túi vải thoáng khí, tránh túi nilon kín và ánh nắng trực tiếp',
];

function silhouetteOf(name: string): string {
  return pick(
    [
      [
        has(name, 'chữ a'),
        'Dáng chữ A, cắt xéo canh vải (bias cut) cho độ rủ mềm',
      ],
      [
        has(name, 'bias'),
        'Cắt xéo canh vải (bias cut), ôm nhẹ theo đường cong cơ thể',
      ],
      [has(name, 'suông'), 'Dáng suông thanh thoát, che khuyết điểm tốt'],
      [has(name, 'maxi'), 'Dáng maxi dài chấm gót, buông rủ tự nhiên'],
      [
        has(name, 'xẻ tà', 'hai dây'),
        'Hai dây mảnh, xẻ tà tôn dáng khi bước đi',
      ],
      [has(name, 'măng tô'), 'Dáng dài qua gối, vai suông, cổ ve lật'],
      [has(name, 'blazer'), 'Dáng blazer cắt may cấu trúc, vai độn mỏng'],
      [has(name, 'pijama'), 'Dáng suông thoải mái, cạp chun mềm'],
    ],
    'Phom tôn dáng, rủ mềm theo chuyển động',
  );
}

function womenswear(p: ProductFacts): Doc {
  const n = p.name;
  const accessory = has(n, 'khăn', 'cà vạt');
  const wool = has(n, 'cashmere', 'tweed');
  const fabric = pick(
    [
      [has(n, 'cashmere'), 'Len cashmere pha wool dệt mật độ cao, ấm mà nhẹ'],
      [
        has(n, 'tweed'),
        'Vải tweed dệt thủ công từ sợi len pha, bề mặt sần đặc trưng',
      ],
      [has(n, 'gấm'), 'Lụa gấm dệt nổi hoa văn cổ điển'],
      [has(n, 'tơ sống'), 'Lụa tơ sống Bảo Lộc, mặt vải hơi sần tự nhiên'],
      [
        has(n, 'satin'),
        'Lụa satin tơ tằm 22 momme dệt mật độ cao, mặt bóng mềm',
      ],
    ],
    'Lụa tơ tằm Mulberry Bảo Lộc 19 momme, mềm mát và thoáng khí',
  );
  const story = wool
    ? `${n} được cắt may tại ${AN_NHIEN}. Thợ may của tiệm dựng rập riêng cho từng size, may và hoàn thiện thủ công các chi tiết cổ, vai và đường viền để áo giữ phom qua nhiều mùa.`
    : `${n} được may tại ${AN_NHIEN} từ lụa dệt ở Bảo Lộc — vùng tơ tằm lâu đời của Lâm Đồng. Sợi tơ được ươm, dệt và nhuộm theo mẻ nhỏ; thợ của tiệm cắt rập, may cuốn mép và hoàn thiện thủ công từng chi tiết${has(n, 'thêu') ? ', phần thêu được thêu tay hoàn toàn' : ''}.`;
  const specs: Array<[string, string]> = [['Chất liệu', fabric]];
  if (!wool)
    specs.push([
      'Dệt & nhuộm',
      'Sợi tơ ươm và dệt tại Bảo Lộc (Lâm Đồng), nhuộm màu an toàn cho da',
    ]);
  if (accessory) {
    specs.push([
      'Kích thước',
      pick(
        [
          [has(n, 'cà vạt'), 'Bản rộng 7,5 cm, dài 148 cm, lót lụa bên trong'],
          [has(n, 'vuông'), '70 × 70 cm, viền cuốn tay'],
        ],
        '180 × 65 cm, viền cuốn tay',
      ),
    ]);
    specs.push([
      'Họa tiết',
      has(n, 'dệt')
        ? 'Dệt chìm vào mặt vải, không bong tróc'
        : 'In lụa thủ công nhiều lớp màu',
    ]);
  } else {
    specs.push(
      [
        'Đường may',
        `May cuốn mép, vắt sổ giấu chỉ${has(n, 'thêu') ? '; hoa văn thêu tay' : ''}`,
      ],
      ['Phom dáng', silhouetteOf(n)],
    );
    if (has(n, 'đầm', 'áo dài', 'măng tô', 'blazer', 'váy'))
      specs.push([
        'Lót trong',
        wool
          ? 'Lót lụa satin, may tay đường viền'
          : 'Lót lụa mỏng chống xuyên thấu',
      ]);
    specs.push([
      'Kích cỡ',
      `${optionsText(p, 'kích cỡ') ?? 'S · M · L'} (xem Bảng quy đổi kích cỡ)`,
    ]);
  }
  return {
    story,
    specs,
    packaging: [
      'Hộp giấy mỹ thuật cứng, gói giấy pelure chống nhăn',
      'Túi vải đũi đựng sản phẩm, dùng lại được',
      'Thiệp hướng dẫn giặt ủi lụa viết tay',
    ],
    care: wool
      ? [
          'Giặt khô (dry clean) tại tiệm giặt chuyên dụng',
          'Treo bằng móc vai rộng; chải bụi bằng bàn chải lông mềm sau khi mặc',
          'Cất kèm túi chống ẩm và gỗ tuyết tùng để chống mối mọt',
        ]
      : SILK_CARE,
    service: [accessory ? RETURN_7_DAYS : SIZE_EXCHANGE, INSPECT],
  };
}

const COTTON_CARE = [
  'Giặt máy chế độ nhẹ ở 30°C, lộn trái sản phẩm trước khi giặt',
  'Không dùng thuốc tẩy; phơi nơi râm mát, tránh sấy nóng để không co rút',
  'Ủi nhiệt độ vừa, tránh ủi trực tiếp lên hình in hoặc chi tiết thêu',
];

function knitwear(p: ProductFacts): Doc {
  const n = p.name;
  const polo = has(n, 'polo');
  const fabric = pick(
    [
      [
        has(n, 'compact'),
        '100% cotton compact 230 gsm, xe sợi chặt nên ít xù lông và chống nhăn',
      ],
      [has(n, '280gsm'), 'Cotton dày dặn 280 gsm, đứng phom'],
      [
        has(n, 'silk-cotton'),
        'Dệt kim silk-cotton (lụa pha cotton), mặt vải mịn có độ bóng nhẹ',
      ],
      [has(n, 'pima'), 'Cotton Pima sợi dài, mềm mịn hơn cotton thường'],
      [
        has(n, 'organic', 'hữu cơ'),
        'Cotton hữu cơ (organic) nhuộm thân thiện môi trường',
      ],
      [has(n, 'waffle'), 'Cotton dệt tổ ong (waffle) giữ ấm nhẹ'],
      [has(n, 'len'), 'Len merino pha cotton dệt mịn'],
      [
        has(n, 'acid wash'),
        'Cotton 250 gsm giặt mài acid wash, mỗi áo một vân màu',
      ],
      [has(n, 'houndstooth', 'dệt nổi'), 'Cotton dệt nổi họa tiết jacquard'],
      [
        has(n, 'sát nách', 'thể thao'),
        'Cotton pha spandex thoáng khí, co giãn 4 chiều',
      ],
    ],
    '100% cotton định lượng 230 gsm, thấm hút tốt',
  );
  return {
    story: `${n} được hoàn thiện tại ${AN_NHIEN}. Vải được giặt xử lý co trước khi cắt, may chần đôi các đường vai và gấu để áo giữ dáng sau nhiều lần giặt.`,
    specs: [
      ['Chất liệu', fabric],
      [
        'Phom dáng',
        pick(
          [
            [has(n, 'oversize', 'form rộng'), 'Oversize vai rơi, thoải mái'],
            [has(n, 'sát nách'), 'Ôm vừa, khoét nách sâu cho vận động'],
          ],
          'Regular fit vừa vặn, không bó sát',
        ),
      ],
      [
        'Cổ áo',
        pick(
          [
            [has(n, 'johnny'), 'Cổ Johnny không cúc, khoét chữ V nhẹ'],
            [has(n, 'zip'), 'Cổ dựng có khóa kéo kim loại'],
            [polo, 'Cổ dệt bo viền, chống bai sau khi giặt'],
            [has(n, 'v-neck', 'cổ tim'), 'Cổ tim (V-neck) bo rib mảnh'],
          ],
          'Cổ tròn bo rib 2×2, may chần chống giãn',
        ),
      ],
      [
        'Kích cỡ',
        `${optionsText(p, 'kích cỡ') ?? 'S · M · L · XL'} (xem Bảng quy đổi kích cỡ)`,
      ],
    ],
    packaging: [
      'Túi giấy kraft gấp phẳng kèm giấy lụa chống ẩm',
      'Tem mác dệt và thẻ hướng dẫn chọn size',
    ],
    care: has(n, 'len')
      ? [
          'Giặt tay nước lạnh hoặc giặt khô',
          'Phơi phẳng trên khăn để không giãn vai áo',
          'Gấp cất, không treo móc lâu ngày',
        ]
      : COTTON_CARE,
    service: [SIZE_EXCHANGE, INSPECT],
  };
}

function shirt(p: ProductFacts): Doc {
  const n = p.name;
  const fabric = pick(
    [
      [has(n, 'oxford'), 'Vải Oxford cotton dệt nổi, dày dặn mà thoáng'],
      [has(n, 'lụa'), 'Lụa satin rủ mềm, mát tay'],
      [
        has(n, 'đũi'),
        'Vải đũi tự nhiên (linen pha cotton), càng giặt càng mềm',
      ],
      [has(n, 'linen'), '100% linen dệt thưa, thoáng mát mùa hè'],
      [has(n, 'bengal'), 'Cotton poplin kẻ sọc Bengal'],
      [has(n, 'denim'), 'Denim cotton mềm giặt thủ công'],
      [has(n, 'cuban'), 'Vải viscose in họa tiết nhiệt đới, rủ mát'],
      [has(n, 'jacquard'), 'Cotton dệt jacquard nổi hoa văn'],
      [has(n, 'voan'), 'Voan lụa mỏng nhẹ'],
      [has(n, 'tartan', 'caro'), 'Cotton flannel kẻ tartan ấm áp'],
      [
        has(n, 'non-iron', 'ai cập'),
        '100% cotton Ai Cập sợi dài, xử lý chống nhăn (non-iron)',
      ],
      [has(n, 'french cuff'), 'Cotton poplin 140s, cổ và măng sét cứng'],
    ],
    'Cotton twill 100s mịn, đứng phom',
  );
  return {
    story: `${n} được cắt may tại ${AN_NHIEN} theo rập sơ mi may đo: cổ áo dựng lót keo mỏng, đường may đơn kim 16 mũi/inch và cúc khâu tay chân cúc để không bung sau nhiều lần giặt.`,
    specs: [
      ['Chất liệu', fabric],
      [
        'Cổ áo',
        pick(
          [
            [has(n, 'mandarin', 'trụ tàu'), 'Cổ trụ tàu (Mandarin collar)'],
            [has(n, 'cuban'), 'Cổ bẻ Cuban collar mở'],
            [
              has(n, 'cutaway', 'cổ vát'),
              'Cổ vát Cutaway, hợp cà vạt bản rộng',
            ],
            [
              has(n, 'french cuff'),
              'Cổ Pháp cứng, tay măng sét gập (French cuff)',
            ],
            [has(n, 'oxford'), 'Cổ Button-down có cúc cài đầu cổ'],
          ],
          'Cổ đức (classic collar) có nẹp cổ tháo rời',
        ),
      ],
      [
        'Cúc áo',
        pick(
          [
            [has(n, 'cúc gỗ'), 'Cúc gỗ tự nhiên'],
            [has(n, 'bấm'), 'Cúc bấm xà cừ'],
          ],
          'Cúc xà cừ tự nhiên, khâu tay chân cúc',
        ),
      ],
      [
        'Kích cỡ',
        `${optionsText(p, 'kích cỡ') ?? 'S · M · L · XL'} (xem Bảng quy đổi kích cỡ)`,
      ],
    ],
    packaging: [
      'Gấp chuẩn trong hộp giấy cứng, có nẹp cổ và giấy giữ phom',
      'Túi vải đựng áo, dùng lại được',
    ],
    care: has(n, 'non-iron')
      ? [
          'Giặt máy 30°C, cài cúc trước khi giặt',
          'Giặt xong treo lên móc, áo tự phẳng, không cần ủi',
          'Không sấy nhiệt cao',
        ]
      : [
          'Giặt máy 30°C trong túi giặt, cài cúc trước khi giặt',
          'Ủi khi áo còn hơi ẩm, chế độ cotton/linen',
          'Treo bằng móc gỗ để giữ phom vai',
        ],
    service: [SIZE_EXCHANGE, INSPECT],
  };
}

function trousers(p: ProductFacts): Doc {
  const n = p.name;
  const wool = has(n, 'wool', 'cashmere', 'prince of wales');
  const denim = has(n, 'jeans', 'denim');
  return {
    story: `${n} được cắt may tại ${AN_NHIEN} theo phom quần tây sartorial: đường ly là bằng hơi nước, cạp lót vải chống trượt áo sơ mi và gấu chừa sẵn 4 cm để sửa lai vừa chiều cao.`,
    specs: [
      [
        'Chất liệu',
        pick(
          [
            [has(n, 'cashmere'), 'Wool pha cashmere mềm ấm, giữ nếp ly tốt'],
            [has(n, 'prince of wales'), 'Wool blend kẻ ca rô Prince of Wales'],
            [has(n, 'linen'), 'Linen pha cotton thoáng mát'],
            [
              has(n, 'selvedge'),
              'Selvedge denim Nhật Bản 14 oz, dệt biên trên khung cửi con thoi',
            ],
            [denim, 'Denim cotton nhuộm chàm indigo tự nhiên'],
            [has(n, 'kaki', 'chino'), 'Cotton twill (chino) co giãn nhẹ'],
            [has(n, 'nhung', 'corduroy'), 'Nhung tăm (corduroy) cotton ấm áp'],
            [has(n, 'đũi'), 'Vải đũi tự nhiên mát nhẹ'],
          ],
          'Vải wool blend co giãn nhẹ, chống nhăn và giữ nếp ly',
        ),
      ],
      [
        'Cạp & ly',
        pick(
          [
            [
              has(n, 'side-adjuster'),
              'Cạp cao, khóa chỉnh eo hai bên (side adjuster), không cần thắt lưng',
            ],
            [has(n, 'cạp chun'), 'Cạp chun có dây rút'],
            [has(n, 'xếp ly'), 'Xếp ly trước, cạp có đỉa thắt lưng'],
          ],
          'Cạp đỉa thắt lưng, khóa kéo YKK',
        ),
      ],
      [
        'Phom dáng',
        pick(
          [
            [has(n, 'slim'), 'Slim-fit ôm vừa, ống côn nhẹ'],
            [
              has(n, 'ống suông', 'relaxed', 'dáng rộng'),
              'Ống suông rộng thư thái',
            ],
            [has(n, 'ống đứng', 'regular'), 'Ống đứng (regular fit)'],
          ],
          'Ống đứng thanh lịch, gấu vừa mắt cá',
        ),
      ],
      [
        'Kích cỡ',
        `${optionsText(p, 'vòng eo', 'kích cỡ') ?? 'Size 29 – 32'} (xem Bảng quy đổi kích cỡ)`,
      ],
    ],
    packaging: [
      'Gấp ly chuẩn trong hộp giấy cứng',
      'Móc kẹp gấu bằng gỗ để treo giữ ly',
    ],
    care: wool
      ? [
          'Giặt khô (dry clean)',
          'Treo bằng móc kẹp gấu để giữ nếp ly',
          'Là hơi nước mặt trái, lót khăn mỏng',
        ]
      : denim
        ? [
            'Hạn chế giặt; khi giặt lộn trái, giặt tay nước lạnh để giữ màu chàm',
            'Phơi nơi râm mát, không sấy',
            'Màu chàm có thể phai nhẹ sang đồ sáng màu trong vài lần giặt đầu',
          ]
        : COTTON_CARE,
    service: [
      SIZE_EXCHANGE,
      'Sửa lai quần miễn phí tại tiệm An Nhiên',
      INSPECT,
    ],
  };
}

// ─────────────────────────────── Tinh Khôi: đồng hồ, trang sức, kính, bút ───────────────────────────────

const TINH_KHOI = 'xưởng kim hoàn Tinh Khôi (Hải Châu, Đà Nẵng)';

function watch(p: ProductFacts): Doc {
  const n = p.name;
  const mechanical = has(
    n,
    'cơ',
    'automatic',
    'skeleton',
    'open heart',
    'moonphase',
    'trữ cót',
    'vintage',
    'thụy sĩ',
    'lộ máy',
  );
  const diameter = n.match(/(\d{2})mm/i)?.[1];
  return {
    story: `${n} được ${TINH_KHOI} lắp ráp, căn chỉnh và kiểm tra độ chính xác trong 7 ngày trước khi xuất xưởng. Mặt số, kim và dây được phối thủ công để hợp phong cách của từng mẫu.`,
    specs: [
      [
        'Bộ máy',
        mechanical
          ? `Cơ tự động (Automatic), trữ cót ${has(n, '80 giờ') ? '80 giờ' : 'khoảng 40 giờ'}`
          : has(n, 'chronograph')
            ? 'Quartz chronograph, bấm giờ thể thao 1/10 giây'
            : 'Quartz (chạy pin), sai số khoảng ±15 giây mỗi tháng',
      ],
      [
        'Kính',
        has(n, 'sapphire') || mechanical
          ? 'Sapphire chống trầy, phủ chống lóa'
          : 'Kính khoáng cường lực',
      ],
      [
        'Vỏ',
        has(n, 'pvd')
          ? 'Thép không gỉ 316L phủ PVD đen nhám'
          : has(n, 'mạ vàng')
            ? 'Thép không gỉ 316L mạ vàng'
            : 'Thép không gỉ 316L',
      ],
      [
        'Đường kính mặt',
        diameter
          ? `${diameter} mm`
          : has(n, 'siêu mỏng')
            ? '38 mm, dày 6,8 mm'
            : '40 mm',
      ],
      [
        'Chống nước',
        has(n, 'lặn', 'diver')
          ? '30 ATM (300 m), vành xoay một chiều'
          : has(n, 'tactical', 'quân đội')
            ? '10 ATM'
            : has(n, 'dress', 'siêu mỏng')
              ? '3 ATM (chỉ chống nước mưa, rửa tay)'
              : '5 ATM (đi mưa, rửa tay)',
      ],
      [
        'Mặt số & dây',
        optionsText(p, 'mặt số') ?? 'Theo phân loại khi đặt hàng',
      ],
    ],
    packaging: [
      'Hộp gỗ sơn mài lót nhung',
      'Sổ bảo hành theo số seri của đồng hồ',
      'Khăn lau microfiber và dụng cụ tháo mắt dây',
    ],
    care: [
      mechanical
        ? 'Đeo thường xuyên hoặc lên cót tay 20–30 vòng nếu để lâu không đeo'
        : 'Thay pin tại xưởng khi kim giây nhảy 2–4 giây một lần',
      'Tránh để gần loa, điện thoại, nam châm và nơi có từ trường mạnh',
      'Không chỉnh núm hay bấm nút khi đồng hồ còn ướt',
      'Dây da tránh nước và mồ hôi; bảo dưỡng, lau dầu bộ máy 3–5 năm một lần',
    ],
    service: [
      'Bảo hành bộ máy 24 tháng tại xưởng Tinh Khôi',
      'Chỉnh dây, thay pin (máy quartz) miễn phí trọn đời',
      RETURN_7_DAYS,
      INSPECT,
    ],
  };
}

function jewelry(p: ProductFacts): Doc {
  const n = p.name;
  const stone = pick<string | null>(
    [
      [has(n, 'ngọc trai'), 'Ngọc trai nước ngọt nuôi tự nhiên 8–9 ly'],
      [has(n, 'sapphire'), 'Đá sapphire xanh cắt giác lấp lánh'],
      [has(n, 'mã não'), 'Đá mã não đỏ tự nhiên'],
      [has(n, 'ngọc bích'), 'Ngọc bích (nephrite) mài giũa thủ công'],
      [has(n, 'tourmaline'), 'Đá tourmaline đa sắc tự nhiên'],
      [has(n, 'lapis'), 'Đá Lapis Lazuli tự nhiên'],
      [
        has(n, 'moissanite'),
        'Kim cương Moissanite 5 ly, độ cứng 9,25, có giấy kiểm định',
      ],
      [has(n, 'onyx'), 'Đá Onyx đen tự nhiên'],
      [has(n, 'bào ngư'), 'Khảm vỏ bào ngư tự nhiên'],
    ],
    null,
  );
  const specs: Array<[string, string]> = [
    [
      'Chất liệu',
      has(n, 'bạc thái')
        ? 'Bạc Thái S925 (92,5% bạc nguyên chất), xi đen làm nổi hoa văn'
        : has(n, 'bạc ý')
          ? 'Bạc Ý S925, xi bạch kim chống xỉn màu'
          : 'Bạc S925 (92,5% bạc nguyên chất)',
    ],
  ];
  if (stone) specs.push(['Đá / điểm nhấn', stone]);
  specs.push([
    'Chế tác',
    has(n, 'đồng xâm')
      ? 'Chạm tay bởi nghệ nhân làng nghề chạm bạc Đồng Xâm'
      : has(n, 'khắc', 'chạm')
        ? 'Đúc khuôn thủ công, chạm khắc tay từng chi tiết'
        : 'Đúc khuôn thủ công, đánh bóng bằng tay',
  ]);
  const size = optionsText(p, 'cỡ vòng', 'ni nhẫn', 'phiên bản', 'màu bạc');
  if (size) specs.push(['Phân loại', size]);
  return {
    story: `${n} được thợ của ${TINH_KHOI} chế tác thủ công từ phôi bạc 925. Mỗi món qua các bước đúc, nguội,${stone ? ' gắn đá' : ' chạm hoa văn'} và đánh bóng bằng tay nên giữ được độ sắc nét đến từng chi tiết.`,
    specs,
    packaging: [
      'Hộp nhung nắp nam châm',
      'Túi vải nhung kèm khăn lau bạc chuyên dụng',
      'Giấy cam kết chất liệu bạc 925',
    ],
    care: [
      'Tháo trang sức khi tắm biển, bơi hồ hoặc tập thể thao',
      'Tránh tiếp xúc nước hoa, mỹ phẩm và chất tẩy rửa',
      'Cất riêng từng món trong túi zip kín để chậm oxy hóa',
      'Bạc xỉn màu: lau bằng khăn lau bạc đi kèm',
    ],
    service: [
      'Đánh bóng, làm sáng bạc miễn phí trọn đời tại xưởng Tinh Khôi',
      optionsText(p, 'cỡ vòng', 'ni nhẫn') ? SIZE_EXCHANGE : RETURN_7_DAYS,
      INSPECT,
    ],
  };
}

function eyewear(p: ProductFacts): Doc {
  const n = p.name;
  const polarized = has(n, 'polarized', 'phân cực');
  return {
    story: `${n} được ${TINH_KHOI} tuyển chọn gọng và lắp tròng, căn chỉnh độ cân hai càng trước khi đóng hộp.`,
    specs: [
      [
        'Gọng',
        pick(
          [
            [has(n, 'titanium'), 'Titanium siêu nhẹ, không gây dị ứng'],
            [
              has(n, 'acetate', 'nhựa'),
              'Nhựa acetate cao cấp, dẻo dai chống gãy',
            ],
            [has(n, 'gỗ'), 'Gỗ tự nhiên khắc thủ công'],
            [has(n, 'đồi mồi'), 'Acetate vân đồi mồi phối kim loại'],
          ],
          'Hợp kim kim loại mạ, bản lề lò xo',
        ),
      ],
      [
        'Tròng kính',
        `${polarized ? 'Tròng phân cực (polarized) giảm chói' : has(n, 'đổi màu') ? 'Tròng đổi màu tự động theo nắng' : 'Tròng chống chói'}; lựa chọn: ${optionsText(p, 'tròng') ?? 'theo phân loại'}`,
      ],
      ['Chống tia UV', 'UV400: chặn 100% tia UVA và UVB'],
      ['Kích thước', 'Mắt 58 mm · cầu mũi 14 mm · càng 140 mm'],
    ],
    packaging: [
      'Hộp da cứng chống va đập',
      'Túi vải và khăn lau microfiber',
      ...(polarized ? ['Thẻ kiểm tra tròng phân cực'] : []),
    ],
    care: [
      'Rửa tròng bằng nước sạch rồi lau bằng khăn microfiber, không lau khô bằng vạt áo',
      'Gấp càng và cất hộp khi không dùng',
      'Không để kính trên taplo ô tô hoặc nơi nắng nóng',
    ],
    service: [
      'Bảo hành gọng và bản lề 12 tháng',
      'Siết ốc, chỉnh càng miễn phí trọn đời',
      RETURN_7_DAYS,
      INSPECT,
    ],
  };
}

function pen(p: ProductFacts): Doc {
  const n = p.name;
  const fountain = has(n, 'bút máy');
  return {
    story: `${n} được ${TINH_KHOI} hoàn thiện thủ công phần thân và chi tiết trang trí; mỗi cây được viết thử và cân chỉnh độ ra mực trước khi đóng hộp.`,
    specs: [
      [
        'Loại bút',
        fountain
          ? has(n, 'ngòi vàng')
            ? 'Bút máy, ngòi vàng 14K mềm viết thư pháp'
            : 'Bút máy, ngòi thép không gỉ'
          : has(n, 'xoay')
            ? 'Bút bi cơ chế xoay'
            : 'Bút ký dạ bi (rollerball), nắp đậy',
      ],
      [
        'Thân bút',
        pick(
          [
            [has(n, 'mạ vàng 24k', 'vàng 24k'), 'Đồng thau mạ vàng 24K'],
            [has(n, 'mạ bạc'), 'Kim loại nắp mạ bạc điêu khắc'],
            [has(n, 'sơn mài'), 'Sơn mài đen bóng phối viền mạ vàng'],
            [
              has(n, 'đồng thau'),
              'Đồng thau nguyên khối, lên màu cổ theo thời gian',
            ],
            [has(n, 'titan'), 'Thép titan đánh xước mờ'],
            [has(n, 'carbon'), 'Hợp kim carbon nhẹ và bền'],
            [has(n, 'gỗ mun'), 'Gỗ mun sừng đen bọc kim loại mạ vàng'],
            [has(n, 'thép không gỉ'), 'Thép không gỉ khắc laser'],
          ],
          'Kim loại phủ sơn tĩnh điện, viền mạ',
        ),
      ],
      [
        'Ngòi & mực',
        optionsText(p, 'ngòi') ??
          (fountain ? 'Ống bơm mực và hộp mực' : 'Ruột mực tiêu chuẩn'),
      ],
      ['Màu thân', optionsText(p, 'thân bút') ?? 'Theo phân loại'],
    ],
    packaging: [
      'Hộp gỗ lót nhung',
      fountain
        ? 'Kèm ống bơm mực (converter) và 2 ống mực'
        : 'Kèm một ruột mực dự phòng',
      ...(has(n, 'khắc tên')
        ? ['Khắc tên laser theo yêu cầu (ghi chú khi đặt hàng)']
        : []),
    ],
    care: [
      'Đậy nắp hoặc thu ngòi ngay sau khi viết để mực không khô',
      fountain
        ? 'Rửa ngòi bằng nước ấm mỗi lần đổi màu mực hoặc để lâu không dùng'
        : 'Thay ruột mực đúng chuẩn kích thước',
      'Lau thân bằng khăn mềm, tránh rơi và va đập',
    ],
    service: ['Bảo hành cơ chế bút 12 tháng', RETURN_7_DAYS, INSPECT],
  };
}

// ─────────────────────────────── Hương Việt: nước hoa, nến, trà, mỹ phẩm ───────────────────────────────

const HUONG_VIET = 'xưởng Hương Việt trên đồi chè Cầu Đất, Đà Lạt';

const PERFUME_NOTES: Record<number, [string, string, string]> = {
  143: [
    'tiêu hồng, cam bergamot',
    'gỗ đàn hương, hoa diên vĩ',
    'hổ phách, xạ hương trắng, tuyết tùng',
  ],
  267: [
    'quế chi, nhục đậu khấu',
    'trầm hương (oud), hoa hồng',
    'nhựa nhũ hương, vani',
  ],
  268: [
    'hoa bưởi, chanh xanh',
    'trà xanh, hoa nhài',
    'xạ hương trắng, cỏ hương bài',
  ],
  278: [
    'tiêu đen, nghệ tây',
    'da thuộc, hoa diên vĩ',
    'khói gỗ bạch dương, hổ phách',
  ],
};

function perfume(p: ProductFacts): Doc {
  const [top, heart, base] = PERFUME_NOTES[p.id] ?? [
    'cam chanh tươi',
    'hoa trắng',
    'gỗ và xạ hương',
  ];
  const extrait = has(p.name, 'extrait');
  return {
    story: `${p.name} được pha chế theo lô nhỏ tại ${HUONG_VIET}. Tinh dầu được ủ trong thùng thép kín 6 tuần cho các tầng hương hòa quyện, rồi lọc lạnh và đóng chai bằng tay.`,
    specs: [
      [
        'Nồng độ',
        extrait
          ? 'Extrait de Parfum, khoảng 25% tinh dầu'
          : 'Eau de Parfum, khoảng 18% tinh dầu',
      ],
      ['Hương đầu', top],
      ['Hương giữa', heart],
      ['Hương cuối', base],
      ['Độ lưu hương', extrait ? '10–12 giờ trên da' : '7–9 giờ trên da'],
      ['Dung tích', optionsText(p, 'dung tích') ?? 'Theo phân loại'],
    ],
    packaging: [
      'Hộp cứng in nhũ, chai thủy tinh đáy dày nắp nặng',
      'Màng co và tem niêm phong',
      'Túi nhung và thiệp viết tay',
    ],
    care: [
      'Bảo quản nơi khô mát dưới 25°C, tránh ánh nắng trực tiếp; không để trong nhà tắm',
      'Đậy nắp sau mỗi lần dùng',
      'Xịt lên cổ tay và sau gáy, không chà xát để giữ cấu trúc hương',
    ],
    service: [
      'Đổi mới nếu chai vỡ hoặc rò rỉ khi vận chuyển (còn nguyên tem niêm phong)',
      'Hạn dùng 36 tháng kể từ ngày sản xuất',
      INSPECT,
    ],
  };
}

function candle(p: ProductFacts): Doc {
  return {
    story: `${p.name} được đổ thủ công tại ${HUONG_VIET}: sáp nấu cách thủy, pha tinh dầu ở nhiệt độ chuẩn rồi để nguội tự nhiên 48 giờ cho mặt nến phẳng mịn.`,
    specs: [
      [
        'Sáp',
        has(p.name, 'đậu nành')
          ? 'Sáp đậu nành tự nhiên, cháy sạch không khói đen'
          : 'Sáp đậu nành pha sáp ong tự nhiên',
      ],
      [
        'Bấc',
        has(p.name, 'hoàng đàn')
          ? 'Bấc gỗ, cháy có tiếng lách tách nhẹ'
          : 'Bấc cotton không chì',
      ],
      ['Hương', p.name.replace(/^Nến Thơm\s*/i, '')],
      [
        'Thời gian cháy',
        'Khoảng 22 giờ (100 g) · 40 giờ (180 g) · 65 giờ (300 g)',
      ],
      ['Phân loại', optionsText(p, 'hương thơm') ?? 'Theo phân loại'],
    ],
    packaging: [
      'Hũ thủy tinh dày có nắp gỗ',
      'Hộp quà giấy mỹ thuật',
      'Thẻ hướng dẫn đốt nến',
    ],
    care: [
      'Lần đốt đầu giữ 2–3 giờ cho mặt sáp chảy đều đến thành hũ, tránh bị đào hố',
      'Cắt bấc còn 5 mm trước mỗi lần đốt; không đốt quá 4 giờ liên tục',
      'Đặt xa rèm cửa, trẻ nhỏ và thú cưng; tắt bằng nắp đậy để không ám khói',
    ],
    service: ['Đổi mới nếu hũ vỡ khi vận chuyển', RETURN_7_DAYS, INSPECT],
  };
}

const TEA_FACTS: Record<
  number,
  { origin: string; process: string; taste: string; brew: string }
> = {
  271: {
    origin: 'Chè Thái Nguyên ướp gạo sen Bách Diệp đầm Tây Hồ, Hà Nội',
    process: 'Ướp thủ công 7 lần, khoảng 1.000 bông sen cho 1 kg trà',
    taste: 'Hương sen thanh, nước xanh vàng, hậu ngọt',
    brew: 'Nước 85–90°C, 5 g trà cho ấm 150 ml, hãm 30 giây; tráng trà lần đầu',
  },
  272: {
    origin: 'Búp trà Shan Tuyết cổ thụ trên đỉnh Tây Côn Lĩnh, Hà Giang',
    process: 'Hái một tôm hai lá, sao suốt bằng chảo gang thủ công',
    taste: 'Vị chát dịu, hậu ngọt sâu, hương núi rừng',
    brew: 'Nước 90–95°C, 6 g trà cho 150 ml, hãm 40 giây, pha được 5–6 lượt',
  },
  273: {
    origin: 'Đồi chè Bảo Lộc, Lâm Đồng',
    process: 'Ô long lên men bán phần khoảng 30%, vò viên và sấy than hoa',
    taste: 'Hương hoa lan, vị đậm, hậu ngọt',
    brew: 'Nước 95°C, 7 g trà cho 150 ml, hãm 45–60 giây',
  },
  275: {
    origin: 'Nguyên liệu Phổ Nhĩ cây cổ thụ, ép bánh 357 g',
    process: 'Bánh sống (sheng) ép đá, lên men tự nhiên từ năm 2015',
    taste: 'Vị đượm, hương gỗ và mật, càng để càng êm',
    brew: 'Nước 95–100°C, rửa trà 2 lần, hãm 15–20 giây, pha được 8–10 lượt',
  },
  280: {
    origin: 'Ô long Thiết Quan Âm trồng tại Lâm Đồng',
    process: 'Vò viên, đóng gói chân không từng gói 7 g giữ hương',
    taste: 'Hương lan rừng, vị ngọt thanh',
    brew: 'Nước 95°C, 1 gói 7 g cho 150 ml, hãm 40 giây',
  },
};

function tea(p: ProductFacts): Doc {
  const herbal = has(p.name, 'cúc', 'thảo mộc', 'tiến vua');
  const facts = TEA_FACTS[p.id] ?? {
    origin: herbal
      ? 'Thảo mộc hữu cơ trồng tại Lâm Đồng'
      : 'Đồi chè Cầu Đất, Đà Lạt',
    process: herbal
      ? 'Sấy lạnh giữ nguyên màu hoa và dược tính'
      : 'Chế biến thủ công theo mẻ nhỏ',
    taste: herbal ? 'Thanh mát, ngọt nhẹ, không chát' : 'Vị đậm đà, hậu ngọt',
    brew: herbal
      ? 'Nước 90°C, 3–5 g cho 300 ml, hãm 3–5 phút'
      : 'Nước 90°C, 5 g trà cho 150 ml, hãm 30–45 giây',
  };
  return {
    story: `${p.name} được tuyển chọn và đóng gói tại ${HUONG_VIET}. Mỗi mẻ trà đều được thử nếm trước khi đóng hộp để giữ hương vị đồng đều.`,
    specs: [
      ['Nguyên liệu & vùng trồng', facts.origin],
      ['Chế biến', facts.process],
      ['Hương vị', facts.taste],
      ['Cách pha', facts.brew],
      ['Quy cách', optionsText(p, 'quy cách') ?? 'Theo phân loại'],
      ['Hạn dùng', '18 tháng; ngon nhất trong 6 tháng sau khi mở'],
    ],
    packaging: [
      'Hộp thiếc, hộp gỗ hương hoặc hộp sơn mài theo phân loại',
      'Túi giấy bạc kín khí bên trong',
      'Thiệp hướng dẫn pha trà',
    ],
    care: [
      'Bảo quản trong hộp kín, nơi khô ráo, tránh mùi lạ',
      has(p.name, 'sen')
        ? 'Trà ướp hoa nên cất ngăn mát tủ lạnh để giữ hương'
        : 'Không để trong tủ lạnh chung với thực phẩm có mùi',
      'Dùng thìa khô để lấy trà',
    ],
    service: [
      'Đổi mới nếu hộp móp méo, hở kín khi vận chuyển',
      RETURN_7_DAYS,
      INSPECT,
    ],
  };
}

function incense(p: ProductFacts): Doc {
  return {
    story: `${p.name} được chuẩn bị tại ${HUONG_VIET} từ nguyên liệu tự nhiên, không pha hóa chất tạo mùi.`,
    specs: [
      [
        'Nguyên liệu',
        has(p.name, 'trầm')
          ? 'Trầm hương và gỗ Kỳ Nam tự nhiên'
          : 'Tinh dầu hoa lài chưng cất nguyên chất',
      ],
      [
        'Phân loại',
        optionsText(p, 'quy cách', 'hương thơm', 'dung tích') ??
          'Theo phân loại',
      ],
    ],
    packaging: ['Hộp gỗ hoặc hộp giấy cứng chống sốc', 'Thẻ hướng dẫn sử dụng'],
    care: [
      'Để xa tầm tay trẻ em',
      'Đậy kín sau khi dùng, nơi khô mát',
      'Dùng trong phòng thông thoáng',
    ],
    service: [RETURN_7_DAYS, INSPECT],
  };
}

function skincare(p: ProductFacts): Doc {
  const n = p.name;
  const actives = pick(
    [
      [has(n, '24k', 'vàng'), 'Vàng keo 24K, peptide và niacinamide'],
      [
        has(n, 'b5', 'hyaluronic'),
        'Panthenol (B5) và Hyaluronic Acid đa phân tử',
      ],
      [has(n, 'vitamin c'), 'Vitamin C 15% (ascorbic acid) và vitamin E'],
      [has(n, 'niacinamide'), 'Niacinamide 10% và Zinc PCA 1%'],
      [has(n, 'retinol'), 'Retinol 0,5% dạng vi nang giải phóng chậm'],
      [has(n, 'squalane'), 'Squalane chiết xuất từ ô liu'],
      [
        has(n, 'đông trùng'),
        'Chiết xuất đông trùng hạ thảo và tế bào gốc thực vật',
      ],
      [has(n, 'trà xanh'), 'Chiết xuất trà xanh cổ thụ giàu EGCG'],
      [has(n, 'hoa hồng'), 'Nước hoa hồng chưng cất tươi'],
      [has(n, 'đất sét'), 'Đất sét khoáng kaolin và bentonite'],
      [has(n, 'peptide'), 'Phức hợp peptide đa chuỗi'],
      [has(n, 'spf'), 'Màng lọc vật lý Zinc Oxide và Titanium Dioxide'],
      [has(n, 'mắt'), 'Caffeine và peptide, đầu lăn kim loại làm mát'],
      [has(n, 'tẩy trang'), 'Dầu thảo dược nhũ hóa khi gặp nước'],
      [has(n, 'xịt khoáng'), 'Nước khoáng thiên nhiên và lô hội'],
      [
        has(n, 'saffron', 'nghệ tây'),
        'Nhụy hoa nghệ tây (saffron) và alpha-arbutin',
      ],
    ],
    'Chiết xuất thực vật bản địa Lâm Đồng',
  );
  const usage = pick(
    [
      [
        has(n, 'retinol'),
        'Chỉ dùng buổi tối, bắt đầu 2–3 lần mỗi tuần rồi tăng dần',
      ],
      [
        has(n, 'vitamin c'),
        'Buổi sáng sau toner, 3–4 giọt, trước kem chống nắng',
      ],
      [
        has(n, 'spf'),
        'Bước cuối buổi sáng, thoa lại sau 2–3 giờ khi ở ngoài trời',
      ],
      [
        has(n, 'mặt nạ'),
        '1–2 lần mỗi tuần, đắp 10 phút rồi rửa sạch bằng nước ấm',
      ],
      [
        has(n, 'tẩy trang'),
        'Massage trên da khô 1 phút, nhũ hóa với nước rồi rửa sạch',
      ],
      [
        has(n, 'toner', 'xịt khoáng'),
        'Dùng sau bước làm sạch hoặc bất cứ khi nào da khô căng',
      ],
      [has(n, 'mắt'), 'Lăn nhẹ quanh vùng mắt sáng và tối'],
    ],
    'Sau toner, lấy 3–4 giọt vỗ nhẹ cho thấm; dùng sáng và/hoặc tối',
  );
  return {
    story: `${n} được sản xuất theo lô nhỏ tại ${HUONG_VIET}, ưu tiên nguyên liệu thực vật trồng ở cao nguyên Lâm Đồng và kiểm tra độ ổn định từng mẻ trước khi đóng chai.`,
    specs: [
      ['Thành phần nổi bật', actives],
      ['Cách dùng', usage],
      [
        'Bao bì',
        has(n, 'kem', 'mặt nạ')
          ? 'Hũ thủy tinh tối màu có nắp kín'
          : 'Chai thủy tinh tối màu chống oxy hóa',
      ],
      ['Dung tích', optionsText(p, 'dung tích') ?? 'Theo phân loại'],
      ['Hạn dùng', '36 tháng; dùng trong 12 tháng sau khi mở nắp'],
    ],
    packaging: [
      'Hộp giấy in thông tin thành phần đầy đủ',
      'Màng co niêm phong',
      'Túi chống sốc khi giao hàng',
    ],
    care: [
      'Đậy kín nắp, để nơi khô mát dưới 30°C, tránh ánh nắng',
      'Thử trước trên vùng da nhỏ sau tai 24 giờ trước khi dùng toàn mặt',
      has(n, 'retinol', 'vitamin c', 'peptide')
        ? 'Dùng kem chống nắng ban ngày trong suốt thời gian sử dụng'
        : 'Ngưng dùng nếu da có dấu hiệu kích ứng',
    ],
    service: [
      'Đổi mới nếu chai vỡ, lỗi bao bì khi vận chuyển (còn nguyên niêm phong)',
      INSPECT,
    ],
  };
}

// ─────────────────────────────── Gốm Mộc: gốm & không gian sống ───────────────────────────────

function decor(p: ProductFacts): Doc {
  const n = p.name;
  const lamp = has(n, 'đèn');
  const rug = has(n, 'thảm');
  const stone = has(n, 'travertine', 'khay trà bằng đá');
  const glass = has(n, 'thủy tinh');
  // Đồ ăn uống nhận theo tên đầu sản phẩm ("ấm" trong "ánh sáng vàng ấm" không phải ấm trà)
  const tableware = /^(tách|bộ đĩa|ấm trà|bộ bát|bộ ly|bộ khay đựng mứt)/.test(
    lower(n),
  );
  const unglazed = has(n, 'không tráng men', 'đất nung');
  const material = pick(
    [
      [rug, 'Len cừu tự nhiên dệt tay trên khung, đế cao su chống trượt'],
      [has(n, 'travertine'), 'Đá travertine nguyên khối, vân đá độc bản'],
      [stone, 'Đá tự nhiên nguyên khối, khắc rãnh thoát nước'],
      [glass, 'Thủy tinh thổi miệng, giữ bọt khí tự nhiên'],
      [unglazed, 'Đất nung không tráng men, giữ nhiệt và giữ hương trà'],
      [has(n, 'bát tràng'), 'Gốm Bát Tràng khắc chìm hoa văn thủ công'],
      [has(n, 'sứ'), 'Gốm sứ nung 1.300°C'],
    ],
    'Gốm sa thạch (stoneware) nung 1.250°C',
  );
  const glaze = pick<string | null>(
    [
      [has(n, 'hỏa biến xanh coban'), 'Men hỏa biến xanh coban'],
      [has(n, 'hỏa biến'), 'Men hỏa biến: màu men loang theo lửa lò'],
      [has(n, 'men tro'), 'Men tro truyền thống'],
      [has(n, 'men rạn'), 'Men rạn cổ'],
      [has(n, 'xanh ngọc'), 'Men xanh ngọc bích'],
      [has(n, 'vẽ tay'), 'Vẽ tay hoa văn, viền nhũ vàng'],
      [has(n, 'lòng trắng'), 'Men lòng trắng, mặt ngoài để mộc'],
    ],
    null,
  );
  const specs: Array<[string, string]> = [['Chất liệu', material]];
  if (glaze) specs.push(['Men & hoa văn', glaze]);
  if (has(n, 'thác nước'))
    specs.push(['Bơm nước', 'Bơm mini chạy êm, nguồn USB 5V, dây dài 1,5 m']);
  if (lamp) {
    specs.push(
      [
        'Thông số điện',
        'Đui E27, kèm bóng LED 2700K ánh vàng ấm, dây điện 1,8 m có công tắc',
      ],
      ...(has(n, 'chao')
        ? ([['Chao đèn', 'Vải đũi tự nhiên, khuếch tán ánh sáng dịu']] as Array<
            [string, string]
          >)
        : []),
    );
  }
  const size = optionsText(
    p,
    'kích thước',
    'men gốm',
    'phiên bản',
    'quy cách',
    'dung tích',
  );
  if (size) specs.push(['Phân loại', size]);
  if (tableware && !unglazed)
    specs.push([
      'An toàn thực phẩm',
      has(n, 'vẽ tay')
        ? 'Men không chì; không dùng lò vi sóng do có viền nhũ vàng'
        : 'Men không chì; dùng được máy rửa chén và lò vi sóng',
    ]);
  if (unglazed)
    specs.push([
      'Lưu ý sử dụng',
      'Không dùng lò vi sóng, không rửa bằng xà phòng để giữ hương trà',
    ]);
  if (!rug && !glass)
    specs.push([
      'Lưu ý',
      `Sản phẩm thủ công độc bản: ${stone ? 'vân đá' : 'màu men và hoa văn'} có thể khác ảnh đôi chút`,
    ]);
  return {
    story: rug
      ? `${n} được dệt tay trên khung gỗ bởi thợ dệt của Gốm Mộc Studio; mỗi tấm mất khoảng 3 tuần để hoàn thiện.`
      : `${n} được tạo hình và hoàn thiện tại xưởng Gốm Mộc, TP. Hồ Chí Minh. Nghệ nhân vuốt tay trên bàn xoay, phơi mộc nhiều ngày rồi nung chậm; mỗi món mang dấu tay và sắc men riêng, không có hai sản phẩm giống hệt nhau.`,
    specs,
    packaging: [
      'Bọc xốp hơi nhiều lớp, chèn mút định hình trong thùng carton 5 lớp',
      'Hộp quà giấy kraft in logo xưởng',
      'Đổi mới 1–1 nếu vỡ khi vận chuyển (quay video lúc mở hộp)',
    ],
    care: rug
      ? [
          'Hút bụi hằng tuần theo chiều sợi',
          'Thấm khô ngay khi đổ nước, không chà mạnh',
          'Giặt khô định kỳ 12 tháng một lần',
        ]
      : [
          'Lau bằng khăn ẩm mềm, tránh chất tẩy mạnh và miếng cọ kim loại',
          'Tránh va đập và thay đổi nhiệt độ đột ngột',
          'Lót nỉ dưới đáy khi đặt trên mặt gỗ hoặc kính',
        ],
    service: [
      rug || lamp ? 'Bảo hành 12 tháng' : 'Bảo hành men và kết cấu 12 tháng',
      RETURN_7_DAYS,
      INSPECT,
    ],
  };
}

// ─────────────────────────────── Mô tả viết tay riêng ───────────────────────────────

const OVERRIDES: Record<number, (p: ProductFacts) => Doc> = {
  // Giày Oxford 5,6 triệu: sản phẩm chủ lực của xưởng da
  137: (p) => ({
    story:
      'Đôi Oxford này là mẫu đầu bảng của xưởng Hồn Xưa trên phố Hàng Gai, Hà Nội. Mỗi đôi do một nghệ nhân làm trọn từ đầu đến cuối, qua hơn 200 công đoạn trong khoảng 40 giờ: dựng phom gỗ theo số đo chuẩn, cắt da theo thớ, gò mũi trên phom 3 ngày, khâu viền Goodyear bằng tay, đóng đế và đánh xi patina nhiều lớp. Vân da Box Calf tự nhiên nên mỗi đôi có sắc độ riêng; mang vài tuần, lớp lót và đế da sẽ ôm theo dáng chân của bạn.',
    specs: [
      [
        'Da mũ giày',
        'Da bê Box Calf thuộc crôm cao cấp nhập khẩu từ Pháp, độ dày 1,4 mm',
      ],
      [
        'Thuộc & hoàn thiện',
        'Full aniline: nhuộm xuyên, không phủ sơn; đánh xi patina thủ công ở mũi và gót',
      ],
      [
        'Lót trong',
        'Da dê thuộc thảo mộc (veg-tan) thoáng khí, lót gót da bê chống tuột gót',
      ],
      [
        'Đế',
        'Đế da Ý thuộc thảo mộc dày 5 mm, khâu rãnh ẩn (closed channel) giấu đường chỉ dưới đế',
      ],
      ['Gót', 'Gót da xếp lớp cao 2,8 cm, mặt gót cao su chống trơn'],
      [
        'Cấu trúc',
        'Goodyear Welted khâu viền bằng tay — thay đế (resole) được nhiều lần',
      ],
      [
        'Phom dáng',
        'Mũi hạnh nhân (almond toe), thắt dây kín (closed lacing) kiểu Oxford lịch lãm',
      ],
      [
        'Màu da',
        optionsText(p, 'màu da') ?? 'Đen Tuxedo Bóng · Nâu Cigar Nướng',
      ],
      [
        'Cỡ giày',
        `${optionsText(p, 'cỡ giày') ?? 'Size 39 – 43'} (EU) — chân bè hoặc mu cao nên tăng 1 size, xem Bảng quy đổi kích cỡ`,
      ],
    ],
    packaging: [
      'Hộp quà sơn mài đen khắc logo xưởng Hồn Xưa',
      'Hai túi vải nhung chống bụi, mỗi chiếc giày một túi',
      'Đón gót (shoehorn) bằng đồng thau',
      'Một cặp cây giữ phom gỗ tuyết tùng (cedar shoe tree)',
      'Thẻ bảo hành ghi số đôi và hướng dẫn chăm sóc viết tay',
    ],
    care: [
      'Trước lần mang đầu tiên: thoa một lớp kem dưỡng mỏng để da mềm và chống thấm nhẹ',
      'Dưỡng da bằng kem dưỡng không màu 4–6 tuần một lần; đánh xi sáp (wax) ở mũi và gót để lên bóng gương',
      'Luôn đặt cây giữ phom gỗ tuyết tùng sau mỗi lần mang để hút ẩm, khử mùi và giữ dáng mũi',
      'Mang luân phiên, để giày nghỉ 24 giờ giữa hai lần mang; dùng đón gót khi xỏ để không gãy gót lót',
      'Gặp mưa: lau khô bằng khăn mềm, nhét giấy báo vào trong, để khô tự nhiên nơi thoáng — không sấy, không phơi nắng gắt',
      'Đế da cần thời gian "đi mòn": vài ngày đầu nên tránh sàn đá trơn ướt',
    ],
    service: [
      'Bảo hành da và đường khâu 2 năm',
      'Bảo dưỡng, làm sạch và đánh xi miễn phí trọn đời tại xưởng Hồn Xưa',
      'Thay đế (resole) có phí theo báo giá của xưởng — đôi giày có thể theo bạn hàng chục năm',
      SIZE_EXCHANGE,
      INSPECT,
    ],
  }),
};
