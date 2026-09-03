import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { Megaphone, Users, Store, Globe } from "lucide-react";
import { notificationControllerBroadcast } from "../../api/hooks";
import type { NotificationControllerBroadcastBody } from "../../api/hooks";
import { Button } from "../../components/ui/Button";

export function AdminNotificationsPage() {
  const [role, setRole] = useState<"ALL" | "SELLER" | "USER">("ALL");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");

  const mutation = useMutation({
    mutationFn: (body: NotificationControllerBroadcastBody) =>
      notificationControllerBroadcast(body),
    onSuccess: (res) => {
      toast.success(`Đã gửi thông báo đến ${(res as any).count || 0} người dùng`);
      setTitle("");
      setMessage("");
    },
    onError: () => {
      toast.error("Lỗi khi gửi thông báo");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      toast.error("Vui lòng nhập đầy đủ tiêu đề và nội dung");
      return;
    }
    mutation.mutate({ role, title, message });
  };

  const roleOptions = [
    { value: "ALL", label: "Tất cả người dùng", icon: Globe, desc: "Người bán, người mua, v.v." },
    { value: "SELLER", label: "Chỉ người bán", icon: Store, desc: "Các chủ gian hàng" },
    { value: "USER", label: "Chỉ người mua", icon: Users, desc: "Khách hàng thông thường" },
  ] as const;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-accent/10 rounded-xl">
          <Megaphone className="w-6 h-6 text-accent" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-ink">Gửi thông báo hệ thống</h1>
          <p className="text-sm text-ink-soft mt-1">Thông báo này sẽ được gửi realtime đến tất cả đối tượng được chọn.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm ring-1 ring-line p-6 space-y-6">
        <div className="space-y-4">
          <label className="block text-sm font-semibold text-ink">Đối tượng nhận thông báo</label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {roleOptions.map((opt) => {
              const Icon = opt.icon;
              const isActive = role === opt.value;
              return (
                <div
                  key={opt.value}
                  onClick={() => setRole(opt.value)}
                  className={`relative p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    isActive 
                      ? "border-accent bg-accent/5" 
                      : "border-line hover:border-line-strong hover:bg-paper-emit"
                  }`}
                >
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${isActive ? "bg-accent text-white" : "bg-paper-emit text-ink-soft"}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className={`font-semibold ${isActive ? "text-accent" : "text-ink"}`}>{opt.label}</h3>
                  <p className="text-xs text-ink-soft mt-1">{opt.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-semibold text-ink">Tiêu đề</label>
          <input
            type="text"
            className="w-full px-4 py-2 border border-line rounded-lg focus:ring-2 focus:ring-accent/20 focus:border-accent"
            placeholder="Ví dụ: Cập nhật chính sách giao hàng..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={100}
          />
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-semibold text-ink">Nội dung</label>
          <textarea
            className="w-full px-4 py-3 border border-line rounded-lg focus:ring-2 focus:ring-accent/20 focus:border-accent min-h-32"
            placeholder="Nội dung chi tiết của thông báo..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={1000}
          />
          <p className="text-xs text-ink-soft text-right">{message.length}/1000 ký tự</p>
        </div>

        <div className="pt-4 border-t border-line flex justify-end">
          <Button 
            type="submit" 
            size="lg" 
            className="w-full sm:w-auto"
            loading={mutation.isPending}
          >
            <Megaphone className="w-4 h-4 mr-2" />
            Phát thông báo
          </Button>
        </div>
      </form>
    </div>
  );
}

