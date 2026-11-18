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
import { useAuth } from "@/features/auth/context/AuthContext";
import { useChatInbox } from "@/features/chat/hooks/useChatInbox";
import { SellerAssistantChat } from "@/features/seller/components/ai/SellerAssistantChat";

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
    myId: user ? user.id : 0,
    chatPath: "/seller/chat",
  });
  return (
    <div className="flex min-h-svh flex-col bg-paper">
      <SellerHeader />
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="min-w-0 rounded-lg bg-white p-3 shadow-[var(--shadow-card)] lg:sticky lg:top-20">
            <p className="label-caps px-3 pb-2 pt-1">Kênh người bán</p>
            <nav className="flex flex-col gap-1" aria-label="Điều hướng người bán">
              {NAV_GROUPS.map((group) => (
                <div
                  key={group.title ?? "home"}
                  className={clsx("flex flex-col gap-1", group.title && "mt-2 border-t border-line/60 pt-2")}
                >
                  {group.title && (
                    <p className="px-3 pb-0.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-soft/70">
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
                      "flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-accent-soft font-semibold text-accent"
                        : "text-ink-soft hover:bg-paper-emit hover:text-ink",
                    )
                  }
                >
                  <Icon size={16} aria-hidden />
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

          <main className="min-h-[600px] min-w-0 rounded-lg bg-white p-5 shadow-[var(--shadow-card)] md:p-6">
            <Outlet />
          </main>
        </div>
      </div>
      {/* Trợ lý AI chỉ đọc dữ liệu shop; hội thoại giữ trong phiên khi chuyển trang trong kênh người bán */}
      <SellerAssistantChat />
    </div>
  );
}
