import { useEffect, useState } from "react";
import { MessageCircle, Sparkles, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  insightsApi,
  type InsightEvidence,
  type InsightFinding,
} from "../../api/insights";
import { useAuth } from "../../auth/AuthContext";
import { InsightsDashboard } from "./InsightsDashboard";
import { InsightsGuide } from "./InsightsGuide";

const active = ["QUEUED", "RUNNING"];
const labels: Record<string, string> = {
  QUEUED: "Đang chờ",
  RUNNING: "Đang phân tích",
  SUCCEEDED: "Hoàn tất",
  FAILED: "Thất bại",
  UNKNOWN: "Chưa xác định",
};
const number = (n: number | null) =>
  n === null
    ? "Chưa có dữ liệu"
    : n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
const date = (value: string) =>
  new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
const errorText = (error: unknown) =>
  axios.isAxiosError(error) && typeof error.response?.data?.message === "string"
    ? error.response.data.message
    : "Không tải được dữ liệu. Vui lòng kiểm tra kết nối rồi thử lại.";
const box = "rounded-xl border border-line bg-white p-4 md:p-5";
const button =
  "rounded-lg border border-line px-4 py-2 text-sm font-medium disabled:opacity-40";
const valueLabels: Record<string, string> = {
  total: "Tổng đơn",
  previousTotal: "Tổng đơn kỳ trước",
  delivered: "Đã giao",
  cancelled: "Đã hủy",
  returned: "Đã trả",
  current: "Kỳ này",
  previous: "Kỳ trước",
  average: "Trung bình",
  productId: "Mã sản phẩm",
  skuId: "Mã SKU",
  stock: "Tồn hiện tại",
  count: "Số đơn",
  denominator: "Tổng mẫu",
  ratio: "Tỷ lệ",
  changePercent: "Thay đổi (%)",
  products: "Số sản phẩm",
  needsReview: "Cần rà soát",
  issues: "Điểm cần kiểm tra",
};
function EvidenceRows({ rows }: { rows: InsightEvidence[] }) {
  return (
    <div className="space-y-3">
      {rows.map((e) => (
        <div
          key={e.id}
          id={`insight-${e.id}`}
          className="rounded-lg bg-stone-50 p-3 text-sm"
        >
          <p className="font-semibold">{e.title}</p>
          {e.source && (
            <p className="mt-1 text-xs text-ink-soft">
              Nguồn:{" "}
              {e.source === "orders"
                ? "Đơn hàng và snapshot giá"
                : "Catalog của shop"}{" "}
              ·{" "}
              {e.scope === "current"
                ? "Tại thời điểm chụp"
                : "Trong kỳ báo cáo"}
            </p>
          )}
          <p className="mt-1 break-words text-xs text-ink-soft">
            {Object.entries(e.values)
              .map(
                ([key, value]) =>
                  `${valueLabels[key] ?? key}: ${typeof value === "number" ? number(key === "ratio" ? value * 100 : value) + (key === "ratio" ? "%" : "") : (value ?? "Chưa có")}`,
              )
              .join(" · ")}
          </p>
          <Link
            className="mt-2 inline-block underline"
            to={
              typeof e.values.productId === "number"
                ? `/seller/products/${e.values.productId}/edit`
                : `/seller/${e.target}`
            }
          >
            Xem {e.target === "orders" ? "đơn hàng" : "sản phẩm"} · {e.id}
          </Link>
        </div>
      ))}
    </div>
  );
}
function BriefText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 240;
  return (
    <div>
      <p className="whitespace-pre-wrap text-sm leading-6">
        {long && !expanded ? `${text.slice(0, 240).replace(/\s+\S*$/, "")}…` : text}
      </p>
      {long && <button type="button" className="mt-1 text-xs text-accent underline" onClick={() => setExpanded(!expanded)}>{expanded ? "Thu gọn" : "Đọc thêm"}</button>}
    </div>
  );
}
function Finding({
  item,
  evidence,
}: {
  item: InsightFinding;
  evidence: InsightEvidence[];
}) {
  return (
    <div className="space-y-2">
      <BriefText text={item.text} />
      <details className="text-xs">
        <summary className="cursor-pointer text-ink-soft">
          Bằng chứng ({item.evidenceIds.length})
        </summary>
        <EvidenceRows
          rows={evidence.filter((e) => item.evidenceIds.includes(e.id))}
        />
      </details>
    </div>
  );
}
export function SellerInsightsPage() {
  const { user } = useAuth();
  const client = useQueryClient();
  const [days, setDays] = useState(7);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [followUp, setFollowUp] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  useEffect(() => {
    if (question) setChatOpen(true);
  }, [question]);
  useEffect(() => {
    if (chatOpen) document.getElementById("insights-question")?.focus();
  }, [chatOpen]);
  const prefix = ["seller-insights", user?.id];
  const overview = useQuery({
    queryKey: [...prefix, "overview", days],
    queryFn: () => insightsApi.overview(days),
  });
  const history = useQuery({
    queryKey: [...prefix, "history", page],
    queryFn: () => insightsApi.reports(page),
    enabled: overview.isSuccess,
    refetchInterval: (q) =>
      q.state.data?.items.some((i) => active.includes(i.status)) ? 3000 : false,
  });
  const selectedId = selected ?? history.data?.items[0]?.id;
  const report = useQuery({
    queryKey: [...prefix, "report", selectedId],
    queryFn: () => insightsApi.detail(selectedId!),
    enabled: !!selectedId && overview.isSuccess,
    refetchInterval: (q) =>
      q.state.data && active.includes(q.state.data.status) ? 3000 : false,
  });
  const create = useMutation({
    mutationFn: async (input?: {
      question: string;
      parentReportId?: string;
    }) => {
      const keyName = `insights-request:${user?.id}:${days}:${input?.parentReportId ?? "new"}:${input?.question ?? "report"}`;
      const requestKey = sessionStorage.getItem(keyName) ?? crypto.randomUUID();
      sessionStorage.setItem(keyName, requestKey);
      const data = await insightsApi.create(
        days,
        requestKey,
        input?.question,
        input?.parentReportId,
      );
      sessionStorage.removeItem(keyName);
      return data;
    },
    onSuccess: (data) => {
      setSelected(data.id);
      setReportOpen(true);
      setQuestion("");
      setFollowUp(false);
      void client.invalidateQueries({ queryKey: prefix });
    },
  });
  const action = useMutation({
    mutationFn: ({
      id,
      ...input
    }: {
      id: string;
      status?: string;
      accept?: true;
      step?: { index: number; done: boolean };
      revision?: number;
    }) => insightsApi.action(selectedId!, id, input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: [...prefix, "report"] });
    },
  });
  const current = overview.data;
  const busy =
    create.isPending ||
    history.data?.items.some((i) => active.includes(i.status)) ||
    (report.data && active.includes(report.data.status));
  return (
    <div className="flex min-w-0 flex-col gap-5 pb-20">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-accent">
            Tổng hợp hoạt động shop
          </p>
          <h1 className="mt-1 text-2xl font-semibold">Thống kê</h1>
          <p className="mt-2 max-w-xl text-sm text-ink-soft">
            Hệ thống tính số liệu và biểu đồ. AI giúp diễn giải bằng chứng và đề
            xuất việc nên ưu tiên, không tự thay đổi shop.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {/* Nút hỏi về báo cáo đặt trong trang, không nổi ở góc để khỏi đè nút Trợ lý AI chung của kênh người bán */}
        <button
          type="button"
          aria-label="Hỏi trợ lý về báo cáo này"
          onClick={() => setChatOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-accent px-3 py-2 text-sm font-semibold text-accent hover:bg-accent hover:text-white"
        >
          <MessageCircle size={16} /> Hỏi về báo cáo
        </button>
        <label className="text-sm">
          Kỳ phân tích{" "}
          <select
            className="ml-2 rounded-lg border border-line p-2"
            value={days}
            onChange={(e) => {
              setDays(Number(e.target.value));
              setFollowUp(false);
              create.reset();
            }}
          >
            <option value={7}>7 ngày</option>
            <option value={30}>30 ngày</option>
          </select>
        </label>
        </div>
      </header>
      {overview.isPending && <p role="status">Đang tổng hợp số liệu shop…</p>}
      {overview.isError && (
        <div role="alert" className={box}>
          <p>{errorText(overview.error)}</p>
          <button className={button} onClick={() => void overview.refetch()}>
            Tải lại
          </button>
        </div>
      )}
      {current && (
        <>
          <p className="order-2 text-xs text-ink-soft">
            Từ {date(current.range.start)} đến trước {date(current.range.end)} ·
            Múi giờ Việt Nam · Chụp lúc {date(current.capturedAt)}
          </p>
          <div className="order-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[
              [
                "Đơn phát sinh",
                number(current.current.total),
                `Kỳ trước: ${number(current.previous.total)}`,
              ],
              [
                "Giá trị đơn hiện đã giao",
                `${number(current.current.deliveredValue)}đ`,
                current.changePercent === null
                  ? "Chưa có cơ sở so sánh %"
                  : `${number(current.changePercent)}% so với kỳ trước`,
              ],
              [
                "Trung bình đơn đã giao",
                current.current.averageDeliveredValue === null
                  ? "Chưa có"
                  : `${number(current.current.averageDeliveredValue)}đ`,
                `${current.current.delivered} đơn đã giao`,
              ],
              [
                "Tồn kho hiện tại",
                number(current.stock),
                "Không phải tồn kho lịch sử",
              ],
              [
                "Tỷ lệ hủy",
                current.current.cancelRatio === null
                  ? "—"
                  : `${number(current.current.cancelRatio * 100)}%`,
                `${current.current.cancelled}/${current.current.total} đơn trong kỳ`,
              ],
              [
                "Tỷ lệ trả",
                current.current.returnRatio === null
                  ? "—"
                  : `${number(current.current.returnRatio * 100)}%`,
                `${current.current.returned}/${current.current.total} đơn trong kỳ`,
              ],
            ].map(([title, value, note]) => (
              <div className={box} key={title}>
                <p className="text-xs text-ink-soft">{title}</p>
                <p className="my-2 break-words text-xl font-semibold">
                  {value}
                </p>
                <p className="text-xs text-ink-soft">{note}</p>
              </div>
            ))}
          </div>
          <details className="order-5 rounded-lg border border-amber-100 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
            <summary className="cursor-pointer font-medium">
              Phạm vi & chất lượng dữ liệu · {current.excludedOrders} đơn bị
              loại khỏi hai kỳ so sánh
            </summary>
            {current.warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
          </details>
          <section
            id="insights-ai"
            className={`${box} order-1 border-t-4 border-t-accent`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">
                  <Sparkles className="mr-2 inline text-accent" size={18} /> Trợ
                  lý kinh doanh
                </h2>
              </div>
              <button
                className={`${button} bg-accent text-white`}
                disabled={!current.capability.available || !!busy}
                onClick={() => create.mutate(undefined)}
              >
                {busy ? "Đang xử lý báo cáo…" : `Báo cáo nhanh · ${days} ngày`}
              </button>
              <button className={button} onClick={() => setChatOpen(true)}>
                Đặt câu hỏi
              </button>
              <button className={button} onClick={() => setHistoryOpen(true)}>
                Lịch sử báo cáo
              </button>
            </div>
            {report.data && (
              <div className="mt-4 rounded-xl bg-stone-50 p-4">
                <p className="text-xs text-ink-soft">
                  {report.data.days} ngày ·{" "}
                  {date(report.data.snapshot.capturedAt)} ·{" "}
                  {labels[report.data.status]}
                </p>
                {report.data.snapshot.question && (
                  <p className="mt-2 text-sm font-medium">
                    {report.data.snapshot.question}
                  </p>
                )}
                <div className="mt-2">
                  <BriefText key={report.data.id} text={report.data.result?.summary.text ??
                    (active.includes(report.data.status)
                      ? "Đang chuẩn bị báo cáo của bạn…"
                      : "Chưa có nội dung báo cáo. Bạn có thể xem trạng thái chi tiết.")} />
                </div>
                <button
                  className="mt-3 text-sm font-medium text-accent underline"
                  onClick={() => setReportOpen(!reportOpen)}
                >
                  {reportOpen
                    ? "Thu gọn báo cáo"
                    : "Chi tiết & việc cần làm"}
                </button>
              </div>
            )}
            {chatOpen && (
              <aside
                role="dialog"
                aria-label="Hỏi trợ lý kinh doanh"
                onKeyDown={(e) => {
                  if (e.key === "Escape") setChatOpen(false);
                }}
                className="fixed bottom-20 right-4 z-50 flex max-h-[calc(100dvh-7rem)] w-[calc(100vw-2rem)] max-w-md flex-col overflow-y-auto rounded-2xl border border-line bg-white p-4 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">
                    Trợ lý kinh doanh · {days} ngày
                  </h2>
                  <button
                    aria-label="Đóng trò chuyện"
                    className="p-2"
                    onClick={() => setChatOpen(false)}
                  >
                    <X size={18} />
                  </button>
                </div>
                {report.data && (
                  <div
                    aria-live="polite"
                    className="mt-3 rounded-lg bg-stone-50 p-3 text-sm leading-6"
                  >
                    {report.data.snapshot.question && (
                      <p className="mb-2 font-medium">
                        {report.data.snapshot.question}
                      </p>
                    )}
                    <p>
                      {report.data.result?.summary.text ??
                        labels[report.data.status]}
                    </p>
                    <button
                      className="mt-2 text-accent underline"
                      onClick={() => {
                        setReportOpen(true);
                        setChatOpen(false);
                        document.getElementById("insights-ai")?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      }}
                    >
                      Xem báo cáo
                    </button>
                  </div>
                )}
                <form
                  className="mt-4 space-y-3 rounded-xl border border-line p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (
                      !question.trim() ||
                      busy ||
                      !current.capability.available
                    )
                      return;
                    create.mutate({
                      question: question.trim(),
                      parentReportId:
                        followUp &&
                        report.data?.status === "SUCCEEDED" &&
                        report.data.days === days
                          ? report.data.id
                          : undefined,
                    });
                  }}
                >
                  <label
                    htmlFor="insights-question"
                    className="block text-sm font-medium"
                  >
                    Hỏi về shop của bạn
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      current.current.total > 0
                        ? "Shop của tôi đang thế nào?"
                        : "Shop chưa có đơn đủ dữ liệu, tôi nên chuẩn bị gì?",
                      "Tôi nên kiểm tra sản phẩm nào trước?",
                      "Giải thích tồn kho hiện tại cho người mới.",
                    ].map((q) => (
                      <button
                        key={q}
                        type="button"
                        className="rounded-full bg-stone-100 px-3 py-2 text-xs"
                        onClick={() => {
                          setQuestion(q);
                          setFollowUp(false);
                        }}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                  <textarea
                    id="insights-question"
                    rows={3}
                    maxLength={1000}
                    minLength={3}
                    required
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    className="w-full rounded-lg border border-line p-3 text-sm"
                    placeholder="Ví dụ: Tôi không hiểu tỷ lệ hủy, hướng dẫn tôi kiểm tra từng bước…"
                  />
                  {report.data?.status === "SUCCEEDED" &&
                    report.data.days === days && (
                      <label className="flex items-start gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={followUp}
                          onChange={(e) => setFollowUp(e.target.checked)}
                        />
                        Hỏi tiếp báo cáo đang xem, giữ bằng chứng chụp lúc{" "}
                        {date(report.data.snapshot.capturedAt)} (không lấy số
                        liệu mới).
                      </label>
                    )}
                  <button
                    type="submit"
                    className={`${button} bg-accent text-white`}
                    disabled={
                      !!busy ||
                      !current.capability.available ||
                      question.trim().length < 3
                    }
                  >
                    {busy ? "Đang xử lý…" : "Gửi câu hỏi cho AI"}
                  </button>
                  {create.isError && (
                    <p role="alert" className="text-sm text-red-700">
                      Không gửi được câu hỏi. Vui lòng kiểm tra lịch sử trước
                      khi thử lại.
                    </p>
                  )}
                  {!current.capability.available && (
                    <p className="text-xs text-ink-soft">
                      Trợ lý tạm thời chưa khả dụng.
                    </p>
                  )}
                </form>
              </aside>
            )}
            {report.data?.status === "UNKNOWN" && (
              <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                Chưa xác định được kết quả báo cáo này. Vui lòng xem lại lịch sử
                trước khi tạo báo cáo mới.
              </p>
            )}
            {!current.capability.available && (
              <p className="mt-2 text-sm">
                Trợ lý tạm thời chưa khả dụng. Bạn vẫn có thể xem thống kê bên
                dưới.
              </p>
            )}
            {create.isError && (
              <p role="alert" className="mt-2 text-sm text-red-700">
                {errorText(create.error)} Nếu mất kết nối, kiểm tra lịch sử
                trước khi tạo yêu cầu mới.
              </p>
            )}
          </section>
          <details className={`${box} order-6`}>
            <summary className="cursor-pointer font-medium">
              Hướng dẫn đọc số liệu & chuẩn bị shop
            </summary>
            <InsightsGuide
              data={current}
              onAsk={(q) => {
                setQuestion(q);
                setFollowUp(false);
                document.getElementById("insights-question")?.focus();
              }}
            />
          </details>
          {report.isPending && selectedId && (
            <p role="status">Đang tải báo cáo…</p>
          )}
          {report.isError && <p role="alert">{errorText(report.error)}</p>}
          {report.data && reportOpen && (
            <section className={`${box} order-1 space-y-4`}>
              <div>
                <h2 className="font-semibold">
                  Báo cáo AI {report.data.days} ngày ·{" "}
                  {labels[report.data.status]}
                </h2>
                <p className="mt-1 text-xs text-ink-soft">
                  Dữ liệu lúc {date(report.data.snapshot.capturedAt)}
                </p>
              </div>
              {report.data.snapshot.parentReportId && (
                <button
                  className="text-xs text-accent underline"
                  onClick={() =>
                    setSelected(report.data!.snapshot.parentReportId!)
                  }
                >
                  Xem lượt trước trong cuộc trao đổi
                </button>
              )}
              {active.includes(report.data.status) && (
                <p role="status">
                  Báo cáo đang xử lý. Bạn có thể rời trang rồi mở lại.
                </p>
              )}
              {report.data.error && (
                <p role="alert" className="text-sm text-amber-800">
                  {report.data.error}
                </p>
              )}
              {report.data.result && (
                <>
                  <details className="rounded-lg border border-line p-3 text-sm">
                    <summary className="cursor-pointer font-medium">
                      Số liệu liên quan đến câu trả lời
                    </summary>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr>
                            <th className="p-2">Bằng chứng</th>
                            <th className="p-2">
                              Số liệu tại thời điểm báo cáo
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.data.snapshot.evidence
                            .filter(
                              (e) =>
                                report.data!.result!.summary.evidenceIds.includes(
                                  e.id,
                                ) ||
                                report.data!.result!.findings.some((f) =>
                                  f.evidenceIds.includes(e.id),
                                ),
                            )
                            .map((e) => (
                              <tr key={e.id} className="border-t border-line">
                                <td className="p-2">{e.title}</td>
                                <td className="p-2">
                                  {Object.entries(e.values)
                                    .map(
                                      ([k, v]) =>
                                        `${valueLabels[k] ?? k}: ${typeof v === "number" ? number(k === "ratio" ? v * 100 : v) + (k === "ratio" ? "%" : "") : (v ?? "Chưa có")}`,
                                    )
                                    .join(" · ")}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                  <div className="flex flex-wrap gap-2">
                    {[
                      "Giải thích dễ hiểu hơn, tôi chưa quen đọc số liệu.",
                      ...(report.data.actions.length
                        ? [
                            "Hướng dẫn từng bước việc ưu tiên trong câu trả lời trên.",
                          ]
                        : []),
                    ].map((q) => (
                      <button
                        key={q}
                        className={button}
                        onClick={() => {
                          setQuestion(q);
                          setFollowUp(true);
                          document.getElementById("insights-question")?.focus();
                        }}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                  {report.data.result.findings.length > 0 && (
                    <h3 className="font-semibold">
                      Điểm đáng chú ý
                    </h3>
                  )}
                  {report.data.result.findings.map((item, i) => (
                    <Finding
                      key={i}
                      item={item}
                      evidence={report.data!.snapshot.evidence}
                    />
                  ))}
                  {report.data.actions.length > 0 && (
                    <h3 className="font-semibold">Việc nên ưu tiên</h3>
                  )}
                  {report.data.actions.map((a) => (
                    <details
                      key={a.id}
                      className="space-y-3 rounded-lg border border-line p-3"
                    >
                      <summary className="cursor-pointer font-medium">
                        {a.title} ·{" "}
                        {a.status === "DONE"
                          ? "Đã làm"
                          : a.status === "SKIPPED"
                            ? "Bỏ qua"
                            : a.acceptedAt
                              ? "Đang làm"
                              : "Đề xuất"}
                      </summary>
                      {!a.acceptedAt ? (
                        <button
                          className={button}
                          disabled={action.isPending || a.status === "SKIPPED"}
                          onClick={() =>
                            action.mutate({
                              id: a.id,
                              accept: true,
                              revision: a.revision,
                            })
                          }
                        >
                          Nhận việc này
                        </button>
                      ) : (
                        <p className="text-xs text-ink-soft">
                          Đã nhận lúc {date(a.acceptedAt)}
                          {a.completedAt
                            ? ` · Xác nhận xong lúc ${date(a.completedAt)}`
                            : ""}
                        </p>
                      )}
                      <Finding
                        item={{ text: a.reason, evidenceIds: a.evidenceIds }}
                        evidence={report.data!.snapshot.evidence}
                      />
                      {a.acceptedAt && (
                        <div
                          className="space-y-2 rounded-lg bg-stone-50 p-3"
                          aria-label={`Các bước: ${a.title}`}
                        >
                          {a.steps?.map((step, index) => (
                            <div
                              key={index}
                              className="space-y-1 text-sm leading-6"
                            >
                              <label className="flex items-start gap-3">
                                <input
                                  type="checkbox"
                                  className="mt-1.5"
                                  checked={step.done}
                                  disabled={
                                    action.isPending || a.status !== "TODO"
                                  }
                                  onChange={(e) =>
                                    action.mutate({
                                      id: a.id,
                                      revision: a.revision,
                                      step: { index, done: e.target.checked },
                                    })
                                  }
                                />
                                <span>{step.text}</span>
                              </label>
                              <button
                                className="ml-7 text-xs text-accent underline"
                                aria-label={`Hỏi AI về bước ${index + 1}: ${step.text}`}
                                onClick={() => {
                                  setQuestion(
                                    `Trong việc “${a.title}”, tôi chưa biết làm bước: “${step.text}”. Chỉ giải thích bước này bằng thao tác có trong giao diện; không tự thực hiện thay tôi.`,
                                  );
                                  setFollowUp(true);
                                  document
                                    .getElementById("insights-question")
                                    ?.focus();
                                }}
                              >
                                Tôi chưa biết làm bước này
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      <button
                        className="text-xs text-accent underline"
                        onClick={() => {
                          setQuestion(
                            `Tôi chưa biết làm việc “${a.title}”. Hãy hướng dẫn dễ hiểu bằng các thao tác có trong giao diện, từng bước ngắn.`,
                          );
                          setFollowUp(true);
                          document.getElementById("insights-question")?.focus();
                        }}
                      >
                        Tôi chưa biết làm việc này — hỏi AI
                      </button>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          to={(() => {
                            const e = report.data!.snapshot.evidence.find(
                              (e) =>
                                a.evidenceIds.includes(e.id) &&
                                typeof e.values.productId === "number",
                            );
                            return a.target === "products" && e
                              ? `/seller/products/${e.values.productId}/edit`
                              : `/seller/${a.target}`;
                          })()}
                          className="text-sm underline"
                        >
                          Mở {a.target === "orders" ? "đơn hàng" : "sản phẩm"}
                        </Link>
                        <select
                          aria-label={`Trạng thái: ${a.title}`}
                          className="rounded-lg border border-line p-2 text-sm"
                          value={a.status}
                          disabled={action.isPending}
                          onChange={(e) =>
                            action.mutate({
                              id: a.id,
                              status: e.target.value,
                              revision: a.revision,
                            })
                          }
                        >
                          <option value="TODO">Chưa làm</option>
                          <option
                            value="DONE"
                            disabled={
                              !a.acceptedAt || a.steps?.some((s) => !s.done)
                            }
                          >
                            Đã làm
                          </option>
                          <option value="SKIPPED">Bỏ qua</option>
                        </select>
                      </div>
                      <p className="text-xs text-ink-soft">
                        Trạng thái do bạn xác nhận, không phải hệ thống đã kiểm
                        chứng kết quả kinh doanh.
                      </p>
                    </details>
                  ))}
                  {action.isError && (
                    <p role="alert">{errorText(action.error)}</p>
                  )}
                  <details className="text-xs text-ink-soft">
                    <summary className="mb-2 cursor-pointer font-medium">Lưu ý về dữ liệu</summary>
                    {report.data.result.limitations.map((text, i) => (
                      <p key={i}>{text}</p>
                    ))}
                  </details>
                </>
              )}
              <details>
                <summary className="cursor-pointer text-sm">
                  Bằng chứng của báo cáo này
                </summary>
                <EvidenceRows rows={report.data.snapshot.evidence} />
              </details>
            </section>
          )}
          <div className="order-4">
            <InsightsDashboard key={days} data={current} />
          </div>
          <details className={`${box} order-6`}>
            <summary className="cursor-pointer font-semibold">
              Chi tiết số liệu và tín hiệu hiện tại (
              {current.evidence.filter((e) => e.signal).length})
            </summary>
            <div className="my-3 text-sm">
              <p>
                Hủy: {current.current.cancelled}/{current.current.total} ·{" "}
                {current.current.cancelRatio === null
                  ? "Chưa có tỷ lệ"
                  : `${number(current.current.cancelRatio * 100)}%`}
              </p>
              <p>
                Trả: {current.current.returned}/{current.current.total} ·{" "}
                {current.current.returnRatio === null
                  ? "Chưa có tỷ lệ"
                  : `${number(current.current.returnRatio * 100)}%`}
              </p>
            </div>
            <h3 className="my-2 text-sm font-medium">
              Sản phẩm bán tốt theo lượng đã giao
            </h3>
            {!current.topProducts.length && (
              <p className="text-sm">Chưa có sản phẩm đã giao trong kỳ.</p>
            )}
            {current.topProducts.map((p) => (
              <p className="mb-2 text-sm" key={p.productId}>
                <Link
                  className="underline"
                  to={`/seller/products/${p.productId}/edit`}
                >
                  {p.name || `Sản phẩm #${p.productId}`}
                </Link>{" "}
                · {p.quantity} sản phẩm · {number(p.value)}đ
              </p>
            ))}
            <EvidenceRows rows={current.evidence} />
          </details>
          {historyOpen && (
            <aside
              role="dialog"
              aria-label="Lịch sử báo cáo"
              onKeyDown={(e) => {
                if (e.key === "Escape") setHistoryOpen(false);
              }}
              className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto border-l border-line bg-white p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">
                  Lịch sử báo cáo ({history.data?.total ?? 0})
                </h2>
                <button
                  aria-label="Đóng lịch sử"
                  className="p-2"
                  onClick={() => setHistoryOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>
              {history.isError && (
                <p role="alert">{errorText(history.error)}</p>
              )}
              {history.isPending && <p>Đang tải lịch sử…</p>}
              {history.data?.total === 0 && (
                <p className="mt-3 text-sm">Chưa tạo báo cáo AI nào.</p>
              )}
              {history.data?.items.map((i) => (
                <button
                  key={i.id}
                  className="mt-2 block w-full rounded-lg border border-line p-3 text-left text-sm"
                  onClick={() => {
                    setSelected(i.id);
                    setHistoryOpen(false);
                    setReportOpen(true);
                    document
                      .getElementById("insights-ai")
                      ?.scrollIntoView({ behavior: "smooth" });
                    setFollowUp(false);
                  }}
                >
                  {date(i.createdAt)} · {i.days} ngày · {labels[i.status]}
                  <span className="mt-1 block text-xs text-ink-soft">
                    {i.question ?? "Báo cáo tổng quan"}
                  </span>
                </button>
              ))}
              <div className="mt-3 flex items-center gap-2">
                <button
                  className={button}
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Trước
                </button>
                <span className="text-sm">Trang {page}</span>
                <button
                  className={button}
                  disabled={!history.data || page * 10 >= history.data.total}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Sau
                </button>
                <button
                  className={button}
                  onClick={() =>
                    void client.invalidateQueries({ queryKey: prefix })
                  }
                >
                  Làm mới
                </button>
              </div>
            </aside>
          )}
        </>
      )}
    </div>
  );
}
