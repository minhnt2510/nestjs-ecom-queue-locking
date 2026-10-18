import { useState, useEffect, useRef, type FormEvent } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import clsx from "clsx";
import {
  Heart,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Search,
  ShoppingCart,
  Star,
  User,
  X,
  Store,
  Phone,
  Truck,
  Award,
} from "lucide-react";
import { useWishlistControllerFindAll } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { useRoleAccess } from "../auth/useRoleAccess";
import { useCart } from "../lib/useCart";
import { useChatInbox } from "../lib/useChatInbox";
import { AppFooter } from "./AppFooter";
import { Dropdown, DropdownItem } from "./ui/Dropdown";
import { imageUrl } from "../lib/format";
import { NotificationDropdown } from "./layout/NotificationDropdown";
import { useTranslation } from "../lib/i18n";
import { NavigationMenu } from "./home/NavigationMenu";
import { AiShoppingAssistant } from "./AiShoppingAssistant";

export function AppShell() {
  const { user, status, logout } = useAuth();
  const { isBuyerMode, isAdmin, isSeller, isBuyer, homePath, canAccessSeller } = useRoleAccess();
  const navigate = useNavigate();
  const authenticated = status === "authenticated";
  const [keyword, setKeyword] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const { t, language, setLanguage } = useTranslation();

  const { count: cartCount } = useCart();
  const wishlistQuery = useWishlistControllerFindAll({
    query: { select: (res) => res.data, enabled: authenticated },
  });
  const wishlistCount = wishlistQuery.data?.length ?? 0;

  // socket chat: giữ kết nối + badge chưa đọc realtime + toast tin nhắn mới
  const myId = user ? ((user as { parentSellerId?: number | null }).parentSellerId ?? user.id) : 0;
  const { unread: chatUnread } = useChatInbox({
    enabled: authenticated,
    myId,
    chatPath: isSeller ? "/seller/chat" : "/chat",
  });

  const [showShopDropdown, setShowShopDropdown] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setShowShopDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    setShowShopDropdown(false);
    const q = keyword.trim();
    navigate(q ? `/products?keyword=${encodeURIComponent(q)}` : "/products");
    setMobileNav(false);
  };

  const handleLogout = async () => {
    await logout();
  };

  const navItems = [
    { to: homePath, label: "Bảng Tin", end: true },
    { to: "/?tab=store", label: "Sàn Mua Sắm", end: false },
    { to: "/products", label: "Bộ Sưu Tập", end: false },
    { to: "/shops", label: "Thương Hiệu", end: false },
    { to: "/curators", label: "Curator", end: false },
    { to: "/explore", label: "Khám Phá", end: false },
    { to: "/orders", label: t("nav.orders"), end: false },
    ...(canAccessSeller
      ? [{ to: "/seller", label: t("nav.seller"), end: false }]
      : [{ to: "/register-seller", label: "Bán hàng cùng sàn", end: false }]),
    ...(isAdmin
      ? [{ to: "/admin", label: t("nav.admin"), end: false }]
      : []),
  ];

  const [showTopBar, setShowTopBar] = useState(true);

  useEffect(() => {
    let ticking = false;

    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentY = window.scrollY;
          // Chỉ hiện khi ở trên cùng của trang (currentY <= 20)
          // Khi đang ở giữa trang (currentY > 20), lướt lên hay xuống đều không hiện ra
          setShowTopBar(currentY <= 20);
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="flex min-h-svh flex-col">
      <header className="nav sticky top-0 z-40 shadow-[0_2px_8px_rgba(33,29,25,0.18)]">
        {/* top strip — unified announcement & utility bar (ẩn khi lướt xuống, hiện khi lướt lên) */}
        <div
          className={clsx(
            "hidden border-white/10 md:block transition-all duration-300 ease-in-out",
            // Chỉ cắt nội dung khi thanh đang thu gọn; lúc hiện phải cho tràn để dropdown Thông báo / Ngôn ngữ xổ xuống được.
            showTopBar
              ? "max-h-8 opacity-100 border-b overflow-visible"
              : "max-h-0 opacity-0 pointer-events-none border-b-0 overflow-hidden",
          )}
          style={{ background: 'var(--accent-strong)' }}
        >
          <div className="mx-auto flex h-8 max-w-7xl items-center justify-between px-4 text-[11px] text-white/80">
            {/* Left: Freeship perk + User role/orders */}
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 font-medium text-white">
                <Truck size={13} className="text-white" aria-hidden />
                <span>Miễn phí ship từ <strong className="font-bold">499k</strong></span>
              </span>
              <span className="text-white/30">|</span>
              {isSeller ? (
                <>
                  <Link
                    to="/seller"
                    className="font-semibold text-white transition-colors hover:text-white/80"
                  >
                    Kênh bán
                  </Link>
                  {user?.shopName && (
                    <span className="text-white/60">({user.shopName})</span>
                  )}
                  <span className="text-white/30">|</span>
                </>
              ) : isAdmin ? (
                <>
                  <Link
                    to="/admin"
                    className="font-semibold text-white transition-colors hover:text-white/80"
                  >
                    Quản trị hệ thống
                  </Link>
                  <span className="text-white/30">|</span>
                </>
              ) : (
                <>
                  <Link
                    to="/register-seller"
                    className="flex items-center gap-1 font-semibold text-white transition-colors hover:text-white/80"
                  >
                    <Store size={12} className="text-white" />
                    <span>Trở thành Người bán</span>
                  </Link>
                  <span className="text-white/30">|</span>
                </>
              )}
              {isSeller ? (
                <Link to="/seller/orders" className="hover:text-white transition-colors font-medium">
                  Đơn hàng của Shop
                </Link>
              ) : (
                <Link to="/orders" className="hover:text-white transition-colors">
                  Đơn hàng của tôi
                </Link>
              )}
            </div>

            {/* Right: Hotline, Notification, Help, Language */}
            <div className="flex items-center gap-3">
              <a
                href="tel:19001234"
                className="flex items-center gap-1 hover:text-white transition-colors text-white/75"
              >
                <Phone size={11} aria-hidden />
                1900 1234
              </a>
              <span className="text-white/30">|</span>
              <NotificationDropdown />
              <span className="text-white/30">|</span>
              <span className="cursor-pointer hover:text-white transition-colors">Trợ Giúp</span>
              <span className="text-white/30">|</span>
              <div className="relative group">
                <span className="cursor-pointer hover:text-white transition-colors">
                  {language === 'vi' ? 'Tiếng Việt' : 'English'} ▾
                </span>
                <div className="absolute right-0 top-full mt-0 hidden w-32 flex-col rounded-sm bg-white py-1 shadow-lg group-hover:flex z-50">
                  <button
                    className={clsx("px-4 py-2 text-left text-sm text-ink hover:bg-paper-emit", language === 'vi' && "font-bold text-accent")}
                    onClick={() => setLanguage('vi')}
                  >
                    Tiếng Việt
                  </button>
                  <button
                    className={clsx("px-4 py-2 text-left text-sm text-ink hover:bg-paper-emit", language === 'en' && "font-bold text-accent")}
                    onClick={() => setLanguage('en')}
                  >
                    English
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* main bar — logo · search · cart */}
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          {/* Logo — width matching sidebar to align vertically with Danh Mục */}
          <div className="w-[240px] shrink-0 flex items-center">
            <Link
              to={homePath}
              className="group flex flex-col justify-center shrink-0 tracking-[0.2em]"
              aria-label="L'ATELIER — trang chủ"
            >
              <span className="font-display text-2xl font-bold text-ink leading-tight tracking-[0.22em] group-hover:text-accent transition-colors">
                L'ATELIER
              </span>
              <span className="text-[9px] tracking-[0.35em] text-ink-soft/75 font-semibold -mt-0.5">
                MAISON & ATELIER
              </span>
            </Link>
          </div>

          {/* Search bar — centered in the header */}
          <div ref={searchContainerRef} className="hidden md:flex flex-1 max-w-xl mx-auto items-stretch relative">
            <form
              className="flex-1 flex items-stretch"
              role="search"
              onSubmit={submitSearch}
            >
              <input
                className="h-10 w-full rounded-l-sm border border-line-strong bg-white px-4 text-sm text-ink outline-none placeholder:text-ink-soft/60 focus:border-accent"
                placeholder={t('nav.search_placeholder')}
                aria-label={t('nav.search_placeholder')}
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setShowShopDropdown(true);
                }}
                onFocus={() => {
                  if (keyword.trim()) setShowShopDropdown(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setShowShopDropdown(false);
                }}
              />
              <button
                type="submit"
                className="flex h-10 items-center gap-1.5 rounded-r-sm bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
                aria-label={t('nav.search')}
              >
                <Search size={16} aria-hidden />
              </button>
            </form>
            {showShopDropdown && keyword.trim() && (
              <div className="absolute top-full left-0 w-full mt-1 bg-white rounded-md shadow-lg border border-border z-50 overflow-hidden">
                <Link
                  to={`/shops?keyword=${encodeURIComponent(keyword.trim())}`}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-paper-emit transition-colors"
                  onClick={() => setShowShopDropdown(false)}
                >
                  <div className="grid h-8 w-8 place-items-center rounded-full bg-accent/10 text-accent">
                    <Store size={16} />
                  </div>
                  <span className="text-sm font-medium text-ink">
                    Tìm shop "<span className="text-accent">{keyword}</span>"
                  </span>
                </Link>
              </div>
            )}
          </div>

          {/* Right actions — right aligned, balanced width */}
          <div className="flex items-center justify-end min-w-[240px] gap-1 md:gap-2 shrink-0">
            {isBuyerMode && authenticated && !isSeller && (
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
            {isBuyerMode && authenticated && (
              <Link
                to={isSeller ? "/seller/chat" : "/chat"}
                className="relative inline-flex items-center p-2 text-ink transition-colors hover:text-accent"
                aria-label={`Tin nhắn${chatUnread ? `, ${chatUnread} tin chưa đọc` : ""}`}
              >
                <MessageCircle size={22} aria-hidden />
                {chatUnread > 0 && (
                  <span className="tnum absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold leading-none text-white">
                    {chatUnread > 99 ? "99+" : chatUnread}
                  </span>
                )}
              </Link>
            )}
            {isBuyerMode && !isSeller && (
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
            )}

            {authenticated ? (
              <Dropdown
                trigger={({ open, toggle }) => (
                  <button
                    className={clsx(
                      "flex items-center gap-1.5 rounded-full p-1 transition-colors hover:bg-paper-emit",
                      open && "bg-paper-emit",
                    )}
                    onClick={toggle}
                    aria-label="Menu tài khoản"
                    aria-expanded={open}
                  >
                    {user?.avatar ? (
                      <img
                        src={imageUrl(user.avatar)}
                        alt={user.name}
                        className="h-8 w-8 rounded-full object-cover border border-line"
                      />
                    ) : (
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent border border-accent/20">
                        {(user?.name ?? "U").charAt(0).toUpperCase()}
                      </span>
                    )}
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
                      {isAdmin && (
                        <span className="mt-1.5 inline-block rounded-sm bg-accent-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent">
                          Quản trị viên
                        </span>
                      )}
                      {isSeller && (
                        <span className="mt-1.5 inline-block rounded-sm bg-accent-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent">
                          Người bán{user?.shopName ? ` · ${user.shopName}` : ""}
                        </span>
                      )}
                      {isBuyer && (
                        <span className="mt-1.5 inline-block rounded-sm bg-accent-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent">
                          Thành viên
                        </span>
                      )}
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
                    <DropdownItem
                      icon={
                        <Award
                          size={15}
                          className="text-accent"
                          aria-hidden
                        />
                      }
                      onClick={() => {
                        close();
                        navigate("/curator");
                      }}
                    >
                      Tủ hàng Curator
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
            className="h-9 w-full rounded-l-sm border border-line-strong bg-white px-3 text-sm text-ink outline-none placeholder:text-ink-soft/60 focus:border-accent"
            placeholder={t('nav.search_placeholder')}
            aria-label={t('nav.search_placeholder')}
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

        {/* desktop 2nd-tier navigation — hidden for sellers */}
        {!isSeller && <NavigationMenu />}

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

      <AppFooter />
      <AiShoppingAssistant />
    </div>
  );
}
