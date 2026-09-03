import { useState } from "react";
import { Link } from "react-router-dom";
import { Crown, Star, Gift, ChevronRight } from "lucide-react";
import { useAuth } from "../../auth/AuthContext";

export function LoyaltyPage() {
  const { user } = useAuth();
  
  // Giả lập dữ liệu điểm thưởng
  const points = 1250;
  const nextTierPoints = 2000;
  const progress = (points / nextTierPoints) * 100;
  
  const benefits = [
    { title: "Voucher Sinh Nhật", desc: "Giảm 20% tối đa 100K trong tháng sinh nhật", icon: Gift },
    { title: "Freeship Extra", desc: "Tặng 5 mã Freeship 25K mỗi tháng", icon: Star },
    { title: "Ưu tiên hỗ trợ", desc: "Kênh CSKH riêng, phản hồi dưới 30 phút", icon: Crown },
  ];

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <div className="bg-gradient-to-br from-indigo-900 to-violet-800 text-white">
        <div className="max-w-4xl mx-auto px-4 py-16 text-center">
          <Crown className="w-16 h-16 text-yellow-400 mx-auto mb-6" />
          <h1 className="text-4xl font-bold tracking-tight mb-4">Khách Hàng Thân Thiết</h1>
          <p className="text-lg opacity-90 max-w-2xl mx-auto">
            Chương trình tri ân dành riêng cho bạn. Tích điểm mỗi đơn hàng, thăng hạng và nhận vô vàn đặc quyền hấp dẫn.
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 -mt-10">
        <div className="bg-white rounded-2xl shadow-lg p-8 border border-line">
          {user ? (
            <div className="flex flex-col items-center text-center">
              <div className="w-24 h-24 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center shadow-lg border-4 border-white -mt-20 mb-4">
                <Crown className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-ink mb-1">Hạng Vàng</h2>
              <p className="text-ink-soft mb-6">Xin chào, {user.name}!</p>
              
              <div className="w-full max-w-md bg-paper-emit rounded-xl p-6 mb-6">
                <div className="flex justify-between items-end mb-2">
                  <div>
                    <span className="text-sm text-ink-soft">Điểm hiện tại</span>
                    <div className="text-3xl font-bold text-accent">{points} <span className="text-sm font-normal">điểm</span></div>
                  </div>
                  <div className="text-right text-sm text-ink-soft">
                    Cần {nextTierPoints - points} điểm nữa<br/>để lên <strong>Hạng Kim Cương</strong>
                  </div>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div className="bg-gradient-to-r from-yellow-400 to-yellow-500 h-3 rounded-full" style={{ width: `${progress}%` }}></div>
                </div>
              </div>
              
              <Link to="/products" className="btn btn--primary px-8">
                <span className="btn-label">Mua sắm để tích thêm điểm</span>
              </Link>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-ink mb-6">Vui lòng đăng nhập để xem hạng thành viên và điểm tích lũy của bạn.</p>
              <Link to="/login" className="btn btn--primary">
                <span className="btn-label">Đăng nhập ngay</span>
              </Link>
            </div>
          )}
        </div>

        <div className="mt-12">
          <h3 className="text-xl font-bold text-ink mb-6">Đặc Quyền Của Bạn</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {benefits.map((b, i) => (
              <div key={i} className="bg-white p-6 rounded-xl shadow-sm border border-line hover:border-accent transition-colors">
                <b.icon className="w-10 h-10 text-accent mb-4" />
                <h4 className="font-bold text-ink mb-2">{b.title}</h4>
                <p className="text-sm text-ink-soft leading-relaxed">{b.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 bg-white rounded-2xl shadow-sm border border-line p-8 flex flex-col md:flex-row items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-ink mb-2">Khám phá thể lệ chương trình</h3>
            <p className="text-ink-soft">Tìm hiểu cách tích điểm, thăng hạng và quy đổi phần thưởng.</p>
          </div>
          <button className="btn btn--ghost mt-4 md:mt-0 whitespace-nowrap">
            <span className="btn-label">Xem chi tiết</span>
            <ChevronRight className="w-4 h-4 ml-2" />
          </button>
        </div>
      </div>
    </div>
  );
}

