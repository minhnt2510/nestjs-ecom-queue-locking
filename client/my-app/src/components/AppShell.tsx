import { useState, type FormEvent } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import clsx from "clsx";
import {
  Heart,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingCart,
  Star,
  User,
  X,
} from "lucide-react";
import { useWishlistControllerFindAll } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { useCart } from "../lib/useCart";
import { Dropdown, DropdownItem } from "./ui/Dropdown";

export function AppShell() {
  const { user, status, logout } = useAuth();
  const navigate = useNavigate();
  const authenticated = status === "authenticated";
  const [keyword, setKeyword] = useState("");
  const [mobileNav, setMobileNav] = useState(false);

  const { count: cartCount } = useCart();
  const wishlistQuery = useWishlistControllerFindAll({
    query: { select: (res) => res.data, enabled: authenticated },
  });
  const wishlistCount = wishlistQuery.data?.length ?? 0;

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = keyword.trim();
    navigate(q ? `/products?keyword=${encodeURIComponent(q)}` : "/products");
    setMobileNav(false);
  };

  const handleLogout = async () => {
    await logout();
  };

  const navItems = [
    { to: "/", label: "Trang chủ", end: true },
    { to: "/products", label: "Sản phẩm", end: false },
    { to: "/orders", label: "Đơn hàng", end: false },
    ...(user?.roleId === 1 || user?.roleId === 2
      ? [{ to: "/seller", label: "Kênh bán", end: false }]
      : []),
    ...(user?.roleId === 1
      ? [{ to: "/admin", label: "Quản trị", end: false }]
      : []),
  ];

  return (
    <div className="flex min-h-svh flex-col">
      <header className="nav sticky top-0 z-40 shadow-[0_2px_8px_rgba(33,29,25,0.18)]">
        {/* top strip — brand accent-strong */}
        <div className="hidden border-b border-white/10 md:block" style={{ background: 'var(--accent-strong)' }}>
          <div className="mx-auto flex h-8 max-w-7xl items-center justify-between px-4 text-[11px] text-white/75">
            <div className="flex items-center gap-4">
              <Link to="/products" className="hover:text-white transition-colors">Kênh Người Bán</Link>
              <span className="text-white/30">|</span>
              <Link to="/orders" className="hover:text-white transition-colors">Đơn hàng của tôi</Link>
              {user?.roleId === 1 && (
                <>
                  <span className="text-white/30">|</span>
                  <Link to="/admin" className="hover:text-white transition-colors">Quản trị hệ thống</Link>
                </>
              )}
            </div>
            <div className="flex items-center gap-4">
              <span className="cursor-pointer hover:text-white transition-colors">Thông Báo</span>
              <span className="text-white/30">|</span>
              <span className="cursor-pointer hover:text-white transition-colors">Trợ Giúp</span>
              <span className="text-white/30">|</span>
              <span className="cursor-pointer hover:text-white transition-colors">Tiếng Việt ▾</span>
            </div>
          </div>
        </div>

        {/* main bar — logo · search · cart */}
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <Link to="/" className="logo shrink-0" aria-label="sàn — trang chủ">
            sàn
            <span className="period" aria-hidden />
          </Link>

          <form
            className="hidden flex-1 items-stretch md:flex"
            role="search"
            onSubmit={submitSearch}
          >
            <input
              className="h-10 w-full rounded-l-sm border border-accent bg-white px-4 text-sm text-ink outline-none placeholder:text-ink-soft/60"
              placeholder="Tìm kiếm sản phẩm..."
              aria-label="Tìm kiếm sản phẩm"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
            <button
              type="submit"
              className="flex h-10 items-center gap-1.5 rounded-r-sm bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
              aria-label="Tìm kiếm"
            >
              <Search size={16} aria-hidden />
            </button>
          </form>

          <div className="ml-auto flex items-center gap-1 md:ml-0 md:gap-2">
            {authenticated && (
              <Link
                to="/wishlist"
                className="relative inline-flex items-center p-2 text-ink transition-colors hover:text-accent"
                aria-label={`Sản phẩm yêu thích${wishlistCount ? `, ${wishlistCount} sản phẩm` : ""}`}
              >
                <Heart size={22} aria-hidden />
                {wishlistCount > 0 && (
                  <span className="tnum absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold leading-none text-white">
                    {wishlistCount > 99 ? "99+" : wishlistCount}
                  </span>
                )}
              </Link>
            )}
            <Link
              to="/cart"
              className="relative inline-flex items-center gap-1.5 p-2 text-ink transition-colors hover:text-accent"
              aria-label={`Giỏ hàng${cartCount ? `, ${cartCount} sản phẩm` : ""}`}
            >
              <ShoppingCart size={22} aria-hidden />
              <span className="hidden text-sm font-medium lg:inline"></span>
              {cartCount > 0 && (
                <span className="tnum absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-white">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </Link>

            {authenticated ? (
              <Dropdown
                trigger={({ open, toggle }) => (
                  <button
                    className={clsx(
                      "flex items-center gap-2 rounded-sm p-1.5 transition-colors hover:bg-paper-emit",
                      open && "bg-paper-emit",
                    )}
                    onClick={toggle}
                    aria-label="Menu tài khoản"
                    aria-expanded={open}
                  >
                    {user?.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.name}
                        className="h-8 w-8 rounded-full object-cover"
                      />
                    ) : (
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent">
                        {(user?.name ?? "U").charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="hidden max-w-28 truncate text-sm font-medium text-ink lg:block">
                      {user?.name}
                    </span>
                  </button>
                )}
              >
                {({ close }) => (
                  <>
                    <div className="border-b border-line px-4 py-3">
                      <p className="truncate text-sm font-semibold text-ink">
                        {user?.name || "Tài khoản"}
                      </p>
                      <p className="truncate text-xs text-ink-soft">
                        {user?.email}
                      </p>
                    </div>
                    <DropdownItem
                      icon={
                        <User size={15} className="text-ink-soft" aria-hidden />
                      }
                      onClick={() => {
                        close();
                        navigate("/profile");
                      }}
                    >
                      Tài khoản của tôi
                    </DropdownItem>
                    <DropdownItem
                      icon={
                        <Package
                          size={15}
                          className="text-ink-soft"
                          aria-hidden
                        />
                      }
                      onClick={() => {
                        close();
                        navigate("/orders");
                      }}
                    >
                      Đơn mua
                    </DropdownItem>
                    <DropdownItem
                      icon={
                        <Star
                          size={15}
                          className="text-ink-soft"
                          aria-hidden
                        />
                      }
                      onClick={() => {
                        close();
                        navigate("/reviews/mine");
                      }}
                    >
                      Đánh giá của tôi
                    </DropdownItem>
                    <DropdownItem
                      icon={
                        <Heart
                          size={15}
                          className="text-ink-soft"
                          aria-hidden
                        />
                      }
                      onClick={() => {
                        close();
                        navigate("/wishlist");
                      }}
                    >
                      Sản phẩm yêu thích
                    </DropdownItem>
                    <div className="border-t border-line">
                      <DropdownItem
                        icon={
                          <LogOut
                            size={15}
                            className="text-ink-soft"
                            aria-hidden
                          />
                        }
                        className="text-error"
                        onClick={handleLogout}
                      >
                        Đăng xuất
                      </DropdownItem>
                    </div>
                  </>
                )}
              </Dropdown>
            ) : (
              <div className="hidden items-center gap-1 sm:flex">
                <Link
                  to="/login"
                  className="rounded-sm px-3 py-2 text-sm font-medium text-ink transition-colors hover:text-accent"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="rounded-sm bg-accent px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
                >
                  Đăng ký
                </Link>
              </div>
            )}

            <button
              className="inline-flex items-center rounded-sm p-2 text-ink transition-colors hover:text-accent md:hidden"
              onClick={() => setMobileNav((v) => !v)}
              aria-label="Mở menu điều hướng"
              aria-expanded={mobileNav}
            >
              {mobileNav ? (
                <X size={22} aria-hidden />
              ) : (
                <Menu size={22} aria-hidden />
              )}
            </button>
          </div>
        </div>

        {/* mobile search */}
        <form
          className="flex items-stretch px-4 pb-3 md:hidden"
          role="search"
          onSubmit={submitSearch}
        >
          <input
            className="h-9 w-full rounded-l-sm border border-accent bg-white px-3 text-sm text-ink outline-none placeholder:text-ink-soft/60"
            placeholder="Tìm kiếm sản phẩm..."
            aria-label="Tìm kiếm sản phẩm"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
          <button
            type="submit"
            className="grid h-9 w-10 place-items-center rounded-r-sm bg-accent text-white"
            aria-label="Tìm kiếm"
          >
            <Search size={16} aria-hidden />
          </button>
        </form>

        {/* mobile nav */}
        {mobileNav && (
          <nav
            className="border-t border-line px-2 py-2 md:hidden"
            aria-label="Điều hướng"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  clsx(
                    "block rounded-sm px-3 py-2.5 text-sm font-medium",
                    isActive ? "text-accent" : "text-ink hover:bg-paper-emit",
                  )
                }
                onClick={() => setMobileNav(false)}
              >
                {item.label}
              </NavLink>
            ))}
            {!authenticated && (
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line pt-2">
                <Link
                  to="/login"
                  className="rounded-sm border border-line-strong px-3 py-2 text-center text-sm font-medium text-ink"
                  onClick={() => setMobileNav(false)}
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="rounded-sm bg-accent px-3 py-2 text-center text-sm font-semibold text-white"
                  onClick={() => setMobileNav(false)}
                >
                  Đăng ký
                </Link>
              </div>
            )}
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}

const FOOTER_COLUMNS: Array<{ title: string; links: string[] }> = [
  {
    title: "Chăm sóc khách hàng",
    links: [
      "Trung tâm trợ giúp",
      "Hướng dẫn mua hàng",
      "Hướng dẫn bán hàng",
      "Gửi yêu cầu",
    ],
  },
  {
    title: "Về sàn",
    links: [
      "Giới thiệu về sàn.",
      "Khóa luận tốt nghiệp",
      "Điều khoản sử dụng",
      "Chính sách bảo mật",
    ],
  },
  {
    title: "Theo dõi chúng tôi",
    links: ["Facebook", "Instagram", "TikTok", "YouTube"],
  },
];

function Footer() {
  return (
    <footer className="mt-10 bg-[var(--footer-bg)] text-[#9ba3b0]">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-10 text-sm md:grid-cols-4">
        <div>
          <p className="logo logo--light">
            sàn
            <span className="period period--light" aria-hidden />
          </p>
          <p className="mt-3 text-xs leading-relaxed text-[#7c8698]">
            Nền tảng thương mại điện tử — khóa luận tốt nghiệp xây dựng trên
            NestJS, Prisma và React.
          </p>
        </div>
        {FOOTER_COLUMNS.map((col) => (
          <div key={col.title}>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-white">
              {col.title}
            </p>
            <ul className="flex flex-col gap-2">
              {col.links.map((link) => (
                <li key={link}>
                  <span className="cursor-pointer transition-colors hover:text-white">
                    {link}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-[#6f7887]">
          <span>© 2026 sàn. — Khóa luận tốt nghiệp</span>
          <span>NestJS · Prisma · React</span>
        </div>
      </div>
    </footer>
  );
}
