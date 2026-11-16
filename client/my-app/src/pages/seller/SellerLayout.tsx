import { NavLink, Outlet } from "react-router-dom";
import clsx from "clsx";
import {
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
  Warehouse,
  Table2,
} from "lucide-react";
import { SellerHeader } from "./SellerHeader";
import { useAuth } from "../../auth/AuthContext";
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
    ],
  },
  {
    title: "Quảng bá",
    links: [
      { to: "/seller/promotions", label: "Khuyến mãi", icon: BadgePercent, end: false },
      { to: "/seller/campaigns", label: "Chiến dịch sàn", icon: Megaphone, end: false },
      { to: "/seller/posts", label: "Bảng tin shop", icon: Rss, end: false },
    ],
  },
  {
    title: "Số liệu & AI",
    links: [
      { to: "/seller/analytics", label: "Phân tích", icon: BarChart3, end: false },
      { to: "/seller/performance", label: "Hiệu quả", icon: TrendingUp, end: false },
      { to: "/seller/ai", label: "Trợ lý AI", icon: Sparkles, end: false },
    ],
  },
  {
    title: "Tài chính & shop",
    links: [
      { to: "/seller/finance", label: "Tài chính", icon: Wallet, end: false },
      { to: "/seller/settings", label: "Cài đặt shop", icon: Settings, end: false },
    ],
  },
];

export function SellerLayout() {
  const { user } = useAuth();
  const { unread: chatUnread } = useChatInbox({
    enabled: Boolean(user),
    myId: user ? ((user as { parentSellerId?: number | null }).parentSellerId ?? user.id) : 0,
    chatPath: "/seller/chat",
  });
  return (
    <div className="flex min-h-svh flex-col bg-paper" style={{ zoom: 1.25 }}>
      <SellerHeader />
      <div className="mx-auto w-full max-w-[1360px] flex-1 px-3 py-5 sm:px-5">
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[200px_minmax(0,1fr)]">
          <aside className="min-w-0 rounded-sm border border-line/70 bg-white p-2.5 shadow-xs lg:sticky lg:top-20">
            <nav className="flex flex-col gap-0.5" aria-label="Điều hướng người bán">
              {NAV_GROUPS.map((group) => (
                <div
                  key={group.title ?? "home"}
                  className={clsx("flex flex-col gap-0.5", group.title && "mt-2 border-t border-line/60 pt-2")}
                >
                  {group.title && (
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

          <main className="min-h-[600px] min-w-0 rounded-2xl border border-line/70 bg-white p-4 shadow-xs sm:p-5 md:p-6">
            <Outlet />
          </main>
        </div>
      </div>
      {/* Trợ lý AI chỉ đọc dữ liệu shop; hội thoại giữ trong phiên khi chuyển trang trong kênh người bán */}
      <SellerAssistantChat />
    </div>
  );
}
