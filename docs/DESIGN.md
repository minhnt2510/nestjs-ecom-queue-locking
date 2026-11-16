# Design — sàn.

A locked design system for the KLTN e-commerce client (`client/my-app`).
Luxury marketplace register (AliExpress-inspired structure, original identity):
warm ivory sheet, crimson garnet accent, gold detail, serif display.

## Genre

Marketplace / commerce — luxury-leaning: warm-white cards, garnet + gold,
serif display over a Vietnamese-first sans body.

## Macrostructure family

- Marketing (Home): full-bleed banner carousel (ảnh chạy lướt) + deal rail +
  category tiles + brand wall + suggestion grid with sort tabs.
- App pages (Products listing, Product detail, Cart, Orders, Profile, Users,
  Auth): card-led app layouts; ledger pages (Orders, Cart) use ruled tables
  inside white cards.
- Auth: form one-sided (trái) trên nền toàn màn hình, panel glass trong suốt,
  sẵn sàng cho ảnh background; có đăng nhập Google.

## Theme

- `--paper`       #fdfcf9        — warm ivory
- `--body-bg`     #f6f4ef        — page sheet
- `--ink`         #211d19        — warm near-black
- `--ink-soft`    #6f675e        — secondary text
- `--line`        #e7e0d3        — warm hairlines
- `--line-strong` #d5cbb9        — input borders
- `--accent`      #b31217        — crimson garnet (price, CTA, badges)
- `--accent-strong` #8e0f12      — garnet hover
- `--accent-soft` #fbecec        — pale garnet surface
- `--gold`        #bf9b30        — metallic gold detail (period, banner, hover)
- `--gold-soft`   #f5eeda
- `--error`       #c0392b
- `--success`     #1f8a5b        — delivered / active
- `--footer-bg`   #1c1815        — warm dark footer

## Typography

- Display: Cormorant Garamond 700 (serif, Vietnamese subset), roman.
- Body: Be Vietnam Pro (Vietnamese-first), weights 400–800.
- Prices: Be Vietnam Pro 700–800, `tabular-nums`, garnet.
- Labels: 12px, weight 600, muted.

## Spacing

4-pt named scale in `tokens.css`. Cards `--radius 0.625rem`, buttons/inputs
`--radius-sm 0.375rem`.

## Motion

- Easings: `--ease-out` (0.16, 1, 0.3, 1) · `--ease-in` (0.7, 0, 0.84, 0) ·
  `--ease-in-out` (0.65, 0, 0.35, 1). Durations 120 / 220 / 500 ms.
- Card hover: lift 2px + shadow + gold border.
- Banner carousel: crossfade 700 ms, auto 5 s, pause on hover, arrows + dots.
- Reduced-motion: opacity-only, ≤ 150 ms.

## Microinteractions stance

- Silent success; toasts for failures and invisible effects.
- Focus: `:focus-visible` garnet ring, instant.
- Disabled: opacity 0.5 + cursor + native disabled.

## CTA voice

- Primary: garnet fill, white text. ("Mua ngay", "Đặt hàng", "Đăng nhập")
- Secondary: white fill, warm hairline, garnet on hover. ("Thêm vào giỏ hàng")
- Banner CTA: glass chip (white/10 + blur), gold on hover.
- Google: white card button with Google mark.

## Per-page allowances

- Home may use the full-bleed carousel + garnet deal-rail header.
- Auth may use the glass panel + background layer (image or gradient).
- App pages: accent in prices, CTAs, badges, focus; gold on hover borders.

## What pages MUST share

- Wordmark `sàn.` (Cormorant 700 + gold period).
- The garnet accent and its roles; gold as the detail register.
- Card voice: warm white, radius 0.625rem, hairline, subtle shadow, gold hover.
- Header: logo · search (garnet button) · cart (garnet badge) · account menu.
- Footer: warm dark, brand + 3 link columns + licence line.

## What pages MAY differ on

- Section rhythm (rails vs ruled tables vs card grids).
- Density: home is airy, ledger pages are dense.
