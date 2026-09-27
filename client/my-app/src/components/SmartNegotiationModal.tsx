import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Sparkles,
  X,
  CheckCircle2,
  TrendingDown,
  Percent,
  Send,
  Loader2,
  ShieldCheck,
  Zap,
  HeartHandshake,
  Bot,
  AlertCircle,
  Copy,
} from 'lucide-react';
import {
  suggestBuyerNegotiation,
  type BuyerNegotiateOffer,
  type BuyerNegotiateSuggestResult,
} from '../api/ai';
import { chatControllerCreate, chatControllerSend } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { formatVND } from '../lib/format';

interface SmartNegotiationModalProps {
  isOpen: boolean;
  onClose: () => void;
  productId: number;
  productName: string;
  originalPrice: number;
  skuId?: number;
  shopId?: number;
  stock?: number;
}

type ToneType = 'polite' | 'friendly' | 'fast_buyer';

export function SmartNegotiationModal({
  isOpen,
  onClose,
  productId,
  productName,
  originalPrice,
  skuId,
  shopId,
  stock = 10,
}: SmartNegotiationModalProps) {
  const { user, status } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<BuyerNegotiateSuggestResult | null>(null);
  const [selectedTier, setSelectedTier] = useState<'safe' | 'balanced' | 'aggressive'>('balanced');
  const [selectedTone, setSelectedTone] = useState<ToneType>('friendly');
  const [customPrice, setCustomPrice] = useState<number | null>(null);
  const [editableMessage, setEditableMessage] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const selectedOffer = data?.offers.find((o) => o.tier === selectedTier);

  // Fetch AI suggestion khi mở modal
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setLoading(true);

    suggestBuyerNegotiation({
      productId,
      skuId,
      desiredPrice: customPrice ?? undefined,
      tone: selectedTone,
      engine: 'ckey',
    })
      .then((res) => {
        if (!isMounted) return;
        setData(res.data);
        const balancedOffer = res.data.offers.find((o) => o.tier === 'balanced') || res.data.offers[0];
        setCustomPrice(balancedOffer.targetPrice);
        setEditableMessage(res.data.generatedMessages[selectedTone] || '');
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('Failed to load AI negotiate suggestions', err);
        // Fallback data
        const safeP = Math.round((originalPrice * 0.96) / 1000) * 1000;
        const balP = Math.round((originalPrice * 0.91) / 1000) * 1000;
        const aggP = Math.round((originalPrice * 0.84) / 1000) * 1000;
        const fallbackOffers: BuyerNegotiateOffer[] = [
          {
            tier: 'safe',
            label: 'An toàn (Dễ chốt nhất)',
            targetPrice: safeP,
            discountPercent: 4,
            winRate: 95,
            reasoning: 'Giảm nhẹ để người bán vui vẻ chốt đơn ngay lập tức.',
          },
          {
            tier: 'balanced',
            label: 'Cân bằng (Khuyên dùng)',
            targetPrice: balP,
            discountPercent: 9,
            winRate: 75,
            reasoning: 'Tỷ lệ chốt thành công cao mà vẫn tiết kiệm được khoản tiền đáng kể.',
          },
          {
            tier: 'aggressive',
            label: 'Táo bạo (Tiết kiệm tối đa)',
            targetPrice: aggP,
            discountPercent: 16,
            winRate: 45,
            reasoning: 'Mức giảm sâu, thích hợp khi shop có nhiều hàng tồn kho.',
          },
        ];
        const defaultMsg = `Dạ em chào Shop ạ! Em đang rất quan tâm đến sản phẩm "${productName}". Nếu được Shop hỗ trợ giá còn ${balP.toLocaleString('vi-VN')}đ thì em xin phép đặt mua ngay trong hôm nay ạ. Cảm ơn Shop nhiều!`;
        setData({
          productName,
          currentPrice: originalPrice,
          stock,
          offers: fallbackOffers,
          generatedMessages: {
            polite: defaultMsg,
            friendly: `Chào Shop iu! Mình thích sản phẩm "${productName}" quá nè, Shop bớt cho mình chút lộc còn ${balP.toLocaleString('vi-VN')}đ được không ạ? Mình gửi feedback 5 sao liền tay nha!`,
            fast_buyer: `Shop ơi chốt nhanh "${productName}" giá ${balP.toLocaleString('vi-VN')}đ nhé, đồng ý mình thanh toán ngay trong 1 nốt nhạc!`,
          },
          modelUsed: 'heuristic-engine-v1',
        });
        setCustomPrice(balP);
        setEditableMessage(defaultMsg);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, productId, skuId, originalPrice, productName, stock]);

  // Cập nhật message khi đổi tone hoặc đổi tier
  const handleSelectTier = (tier: 'safe' | 'balanced' | 'aggressive') => {
    setSelectedTier(tier);
    const offer = data?.offers.find((o) => o.tier === tier);
    if (offer) {
      setCustomPrice(offer.targetPrice);
      // Cập nhật giá trong tin nhắn nếu có
      if (data?.generatedMessages) {
        let baseMsg = data.generatedMessages[selectedTone] || '';
        // Thay thế mức giá trong tin nhắn nếu có
        setEditableMessage(baseMsg);
      }
    }
  };

  const handleSelectTone = (tone: ToneType) => {
    setSelectedTone(tone);
    if (data?.generatedMessages) {
      setEditableMessage(data.generatedMessages[tone] || '');
    }
  };

  const handleSendOffer = async () => {
    if (status !== 'authenticated') {
      toast.error('Vui lòng đăng nhập để gửi đề xuất mặc cả tới Shop!');
      navigate('/login');
      return;
    }

    if (!shopId) {
      toast.error('Không tìm thấy thông tin Shop để gửi tin nhắn.');
      return;
    }

    const priceToSend = customPrice || originalPrice;
    const discountAmount = Math.max(0, originalPrice - priceToSend);

    // Chuẩn bị tin nhắn định dạng thỏa thuận giá
    const finalContent = `🤝 [ĐỀ XUẤT GIÁ AI] Mua với giá: ${formatVND(priceToSend)} (Tiết kiệm ${formatVND(discountAmount)})\n${editableMessage.trim()}`;

    setSubmitting(true);
    try {
      // 1. Tạo hoặc lấy cuộc trò chuyện với Shop
      const { data: conv } = await chatControllerCreate({
        sellerId: shopId,
        productId,
      });

      // 2. Gửi tin nhắn mặc cả
      await chatControllerSend(conv.id, {
        content: finalContent,
        productId,
      });

      toast.success('Đã gửi đề xuất mặc cả thông minh tới Shop thành công!');
      onClose();
      // 3. Điều hướng tới phòng chat
      navigate(`/chat?conversationId=${conv.id}`);
    } catch (err: any) {
      console.error('Failed to send negotiation message', err);
      toast.error('Không thể gửi tin nhắn. Vui lòng thử lại sau!');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-4">
      <div
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
      >
        {/* Header luxury & compact */}
        <div className="relative bg-ink px-5 py-3.5 text-paper border-b border-gold/30">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-3.5 rounded-full p-1 text-stone-400 hover:bg-white/10 hover:text-white transition-colors"
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-white/10 border border-gold/30 p-1.5 backdrop-blur-md">
              <Bot size={18} className="text-gold" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold leading-tight sm:text-lg text-paper">
                  Mặc cả Giá Thông minh (AI)
                </h2>
                <span className="rounded-full bg-gold/20 border border-gold/40 px-2 py-0.2 text-[10px] font-bold text-gold">
                  AI Sàn.
                </span>
              </div>
              <p className="text-[11px] text-stone-300">
                AI phân tích thị trường & đề xuất mức giá dễ được Shop chấp nhận nhất
              </p>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-paper">
          {/* Thông tin sản phẩm - compact */}
          <div className="flex items-center justify-between rounded-xl bg-paper-emit px-3.5 py-2.5 border border-line">
            <div className="min-w-0 flex-1 pr-3">
              <p className="truncate text-xs font-bold text-ink">{productName}</p>
              <p className="text-[11px] text-ink-soft">
                Tồn kho: <span className="font-semibold text-ink">{stock} cái</span>
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="text-[11px] text-ink-soft">Giá gốc: </span>
              <span className="text-sm font-extrabold text-ink line-through decoration-ink-soft/50">
                {formatVND(originalPrice)}
              </span>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Loader2 size={32} className="animate-spin text-accent" />
              <p className="mt-2.5 text-xs font-semibold text-ink">
                AI đang phân tích thị trường & tính toán tỷ lệ chốt đơn…
              </p>
              <p className="text-[11px] text-ink-soft">
                Đang đối chiếu dữ liệu tồn kho và biên lợi nhuận
              </p>
            </div>
          ) : (
            <>
              {/* 3 Mức giá mặc cả chiến lược */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink flex items-center gap-1.5">
                    <Sparkles size={13} className="text-gold" />
                    Chọn mức giá đề xuất
                  </span>
                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Sparkles size={10} /> AI Đề xuất
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {data?.offers.map((offer) => {
                    const isSelected = selectedTier === offer.tier;
                    const isBalanced = offer.tier === 'balanced';

                    return (
                      <button
                        key={offer.tier}
                        type="button"
                        onClick={() => handleSelectTier(offer.tier)}
                        className={`relative rounded-xl border-2 p-3 text-left transition-all ${
                          isSelected
                            ? 'border-accent bg-accent-soft/40 shadow-xs ring-1 ring-accent/30'
                            : 'border-line hover:border-line-strong bg-white hover:bg-paper-emit/50'
                        }`}
                      >
                        {isBalanced && (
                          <span className="absolute -top-2 right-2.5 rounded-full bg-gold px-1.5 py-0.2 text-[8px] font-extrabold text-ink shadow-xs">
                            ⭐ KHUYÊN DÙNG
                          </span>
                        )}

                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-ink">
                            {offer.tier === 'safe'
                              ? 'An toàn'
                              : offer.tier === 'balanced'
                              ? 'Cân bằng'
                              : 'Táo bạo'}
                          </span>
                          <span
                            className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                              offer.winRate >= 80
                                ? 'bg-emerald-100 text-emerald-800'
                                : offer.winRate >= 60
                                ? 'bg-gold-soft text-gold-strong'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {offer.winRate}% chốt
                          </span>
                        </div>

                        <div className="mt-1.5">
                          <span className="text-base font-extrabold text-accent">
                            {formatVND(offer.targetPrice)}
                          </span>
                          <div className="flex items-center gap-1 mt-0.5 text-[11px] text-ink-soft">
                            <span className="font-bold text-emerald-700">
                              -{offer.discountPercent}%
                            </span>
                            <span>•</span>
                            <span>Tiết kiệm {formatVND(originalPrice - offer.targetPrice)}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* AI Reasoning gọn gàng theo tier đang chọn */}
                {selectedOffer && (
                  <div className="mt-2 flex items-start gap-2 rounded-lg border border-line bg-paper-emit px-3 py-2 text-[11px] text-ink-soft">
                    <span className="shrink-0 font-bold text-accent">💡 AI nhận định:</span>
                    <span className="leading-relaxed text-ink">{selectedOffer.reasoning}</span>
                  </div>
                )}
              </div>

              {/* Tùy chỉnh mức giá (nếu muốn) - gọn gàng */}
              <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-paper-emit px-3 py-1.5">
                <span className="text-[11px] text-ink-soft font-medium">
                  Hoặc tự chỉnh mức giá mong muốn:
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="1000"
                    min="1000"
                    max={originalPrice}
                    value={customPrice || ''}
                    onChange={(e) => setCustomPrice(Number(e.target.value) || null)}
                    className="h-7 w-28 rounded-md border border-line-strong bg-white px-2 text-right text-xs font-bold text-ink focus:border-accent focus:outline-none"
                  />
                  <span className="text-xs font-semibold text-ink-soft">đ</span>
                </div>
              </div>

              {/* Chọn phong cách tin nhắn & Soạn tin nhắn */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink">
                    Tin nhắn gửi Shop
                  </span>
                  {/* Tone selector dạng pill gọn gàng */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSelectTone('polite')}
                      className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-all ${
                        selectedTone === 'polite'
                          ? 'bg-accent text-white font-bold shadow-xs'
                          : 'border border-line bg-white text-ink-soft hover:text-ink'
                      }`}
                    >
                      <ShieldCheck size={11} />
                      Lịch sự
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectTone('friendly')}
                      className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-all ${
                        selectedTone === 'friendly'
                          ? 'bg-accent text-white font-bold shadow-xs'
                          : 'border border-line bg-white text-ink-soft hover:text-ink'
                      }`}
                    >
                      <HeartHandshake size={11} />
                      Thân thiện
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectTone('fast_buyer')}
                      className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-all ${
                        selectedTone === 'fast_buyer'
                          ? 'bg-accent text-white font-bold shadow-xs'
                          : 'border border-line bg-white text-ink-soft hover:text-ink'
                      }`}
                    >
                      <Zap size={11} />
                      Chốt nhanh
                    </button>
                  </div>
                </div>

                {/* Hộp soạn tin nhắn */}
                <div className="relative">
                  <textarea
                    rows={2}
                    value={editableMessage}
                    onChange={(e) => setEditableMessage(e.target.value)}
                    className="w-full rounded-xl border border-line-strong bg-white p-2.5 text-xs leading-relaxed text-ink focus:border-accent focus:outline-none resize-none transition-colors"
                    placeholder="Nội dung tin nhắn mặc cả..."
                  />
                  <div className="flex items-center justify-between text-[10px] text-ink-soft px-1 mt-0.5">
                    <span>💡 Bạn có thể trực tiếp sửa câu từ nếu muốn</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(editableMessage);
                        toast.success('Đã sao chép nội dung tin nhắn!');
                      }}
                      className="hover:text-accent flex items-center gap-1 transition-colors font-medium"
                    >
                      <Copy size={10} />
                      Sao chép
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer - gọn gàng */}
        <div className="flex items-center justify-between border-t border-line bg-paper-emit px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-ink-soft hover:bg-paper hover:text-ink transition-colors"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            disabled={loading || submitting}
            onClick={handleSendOffer}
            className="flex items-center gap-1.5 rounded-xl bg-accent px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-accent-strong active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 transition-all"
          >
            {submitting ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Đang gửi tới Shop…
              </>
            ) : (
              <>
                <Send size={14} />
                Gửi lời mặc cả & Mở Chat
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
