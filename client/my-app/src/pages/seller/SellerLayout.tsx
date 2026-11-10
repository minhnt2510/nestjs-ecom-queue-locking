import { NavLink, Outlet, useLocation } from "react-router-dom";
import clsx from "clsx";
import { Bot,
  BadgePercent,
  Megaphone,
  Undo2,
  Users,
  TrendingUp,
  BarChart3,
  LayoutDashboard,
  MessageCircle,
  Package,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Wallet,
  Rss,
  ImagePlus,
  Warehouse,
  ScrollText,
  Table2,
} from "lucide-react";
import { SellerHeader } from "./SellerHeader";
import { useAuth } from "../../auth/AuthContext";
import { tokenStore } from "../../api/token";
import { useChatInbox } from "../../lib/useChatInbox";
import { SellerAssistantChat } from "../../components/seller/SellerAssistantChat";

/** Menu người bán, xếp theo nhóm công việc. */
type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; end: boolean };
const NAV_GROUPS: Array<{ title: string | null; links: NavItem[] }> = [
  {
    title: null,
    links: [
      { to: "/seller", label: "Tổng quan", icon: LayoutDashboard, end: true },
    ],
  },
  {
    title: "Đơn hàng & khách",
    links: [
      { to: "/seller/orders", label: "Đơn hàng", icon: ShoppingBag, end: false },
      { to: "/seller/returns", label: "Trả hàng", icon: Undo2, end: false },
      { to: "/seller/chat", label: "Chat", icon: MessageCircle, end: false },
      { to: "/seller/reviews", label: "Đánh giá", icon: Star, end: false },
      { to: "/seller/customers", label: "Khách hàng", icon: Users, end: false },
    ],
  },
  {
    title: "Sản phẩm",
    links: [
      { to: "/seller/products", label: "Sản phẩm", icon: Package, end: false },
      { to: "/seller/inventory", label: "Kho hàng", icon: Warehouse, end: false },
      { to: "/seller/catalog", label: "Catalog", icon: Table2, end: false },
      { to: "/seller/studio", label: "Studio ảnh", icon: ImagePlus, end: false },
    ],
  },
  {
    title: "Quảng bá",
    links: [
      { to: "/seller/promotions", label: "Khuyến mãi", icon: BadgePercent, end: false },
      { to: "/seller/campaigns", label: "Chiến dịch sàn", icon: Megaphone, end: false },
      { to: "/seller/posts", label: "Bảng tin shop", icon: Rss, end: false },
      { to: "/seller/automation", label: "Tự động hoá", icon: Bot, end: false },
    ],
  },
  {
    title: "Số liệu & AI",
    links: [
      { to: "/seller/analytics", label: "Phân tích", icon: BarChart3, end: false },
      { to: "/seller/insights", label: "Thống kê", icon: BarChart3, end: false },
      { to: "/seller/performance", label: "Hiệu quả", icon: TrendingUp, end: false },
      { to: "/seller/ai", label: "Trợ lý AI", icon: Sparkles, end: false },
    ],
  },
  {
    title: "Tài chính & shop",
    links: [
      { to: "/seller/finance", label: "Tài chính", icon: Wallet, end: false },
      { to: "/seller/settings", label: "Cài đặt shop", icon: Settings, end: false },
      { to: "/seller/audit-logs", label: "Nhật ký thao tác", icon: ScrollText, end: false },
    ],
  },
];

export function SellerLayout() {
  const { user } = useAuth();
  const studio = useLocation().pathname.startsWith("/seller/studio");
  let studioOwner = false;
  try {
    const payload = JSON.parse(
      atob(
        (tokenStore.getAccessToken() ?? "")
          .split(".")[1]
          .replace(/-/g, "+")
          .replace(/_/g, "/"),
      ),
    ) as { shopId?: number; roleName?: string };
    // Navigation only; the Studio backend rechecks current role and ownership from the database.
    studioOwner = payload.roleName === "SELLER" && payload.shopId === user?.id;
  } catch {
    /* An invalid session must not expose owner-only navigation. */
  }
  const { unread: chatUnread } = useChatInbox({
    enabled: Boolean(user),
    myId: user ? ((user as { parentSellerId?: number | null }).parentSellerId ?? user.id) : 0,
    chatPath: "/seller/chat",
  });
  return (
    <div className="flex min-h-svh flex-col bg-paper" style={{ zoom: 1.25 }}>
      <SellerHeader />
      <div
        className={clsx(
          "mx-auto w-full flex-1",
          studio ? "max-w-[1800px] px-3 py-4 xl:px-6" : "max-w-[1360px] px-3 py-5 sm:px-5",
        )}
      >
        <div
          className={clsx(
            "grid grid-cols-1 items-start",
            studio
              ? "gap-3 lg:grid-cols-[190px_minmax(0,1fr)]"
              : "gap-4 lg:grid-cols-[200px_minmax(0,1fr)]",
          )}
        >
          <aside className="min-w-0 rounded-sm border border-line/70 bg-white p-2.5 shadow-xs lg:sticky lg:top-20">
            <nav
              className={clsx(
                "flex gap-0.5",
                studio ? "flex-row overflow-x-auto lg:flex-col" : "flex-col",
              )}
              aria-label="Điều hướng người bán"
            >
              {NAV_GROUPS.map((group) => ({
                ...group,
                links: group.links.filter(
                  (link) => !["/seller/studio", "/seller/insights"].includes(link.to) || studioOwner,
                ),
              }))
                .filter((group) => group.links.length > 0)
                .map((group) => (
                <div
                  key={group.title ?? "home"}
                  className={clsx(
                    studio ? "contents" : "flex flex-col gap-0.5",
                    !studio && group.title && "mt-2 border-t border-line/60 pt-2",
                  )}
                >
                  {group.title && !studio && (
                    <p className="px-3 pb-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft/70">
                      {group.title}
                    </p>
                  )}
                  {group.links.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    clsx(
                      "flex items-center gap-2.5 rounded-xs px-3 py-2 text-xs font-semibold uppercase tracking-wider transition-colors",
                      studio && "shrink-0 whitespace-nowrap",
                      isActive
                        ? "bg-accent text-white"
                        : "text-ink-soft hover:bg-paper-emit hover:text-ink",
                    )
                  }
                >
                  <Icon size={15} aria-hidden />
                  {label}
                  {to === "/seller/chat" && chatUnread > 0 && (
                    <span
                      className="ml-auto min-w-[18px] rounded-full bg-error ring-1 ring-white px-1.5 text-center text-[10px] font-bold leading-[18px] text-white"
                      aria-label={`${chatUnread} tin chưa đọc`}
                    >
                      {chatUnread > 99 ? "99+" : chatUnread}
                    </span>
                  )}
                </NavLink>
                  ))}
                </div>
              ))}
            </nav>
          </aside>

          <main
            className={clsx(
              "min-w-0 border border-line/70 bg-white shadow-xs min-h-[600px]",
              studio ? "rounded-2xl p-3 md:p-5" : "rounded-2xl p-4 sm:p-5 md:p-6",
            )}
          >
            <Outlet />
          </main>
        </div>
      </div>
      {/* Trợ lý AI chỉ đọc dữ liệu shop; hội thoại giữ trong phiên khi chuyển trang trong kênh người bán */}
      <SellerAssistantChat />
    </div>
  );
}
