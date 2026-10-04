import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Download, ImagePlus, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  studioControllerCapabilities,
  studioControllerCreate,
  studioControllerJob,
  studioControllerJobs,
} from "../../api/hooks";
import type { StudioAssetResponse } from "../../api/hooks";

const presets = [
  [
    "Ảnh bán hàng",
    "Chỉnh ảnh sản phẩm này thành ảnh bán hàng chuyên nghiệp: nền trắng ngà, ánh sáng mềm, bóng đổ tự nhiên. Giữ nguyên hình dáng, màu, logo và mọi chi tiết của sản phẩm. Không thêm chữ.",
  ],
  [
    "Không gian thật",
    "Thiết kế ảnh quảng bá từ chính sản phẩm trong ảnh gốc, đặt trong không gian tối giản phù hợp với công dụng sản phẩm. Giữ nguyên sản phẩm, màu, logo và chi tiết. Không thêm vật thể che khuất sản phẩm, không thêm chữ.",
  ],
  [
    "Banner",
    "Dùng chính sản phẩm trong ảnh gốc để thiết kế banner bán hàng đẹp, nền tinh tế, sản phẩm nổi bật, bố cục có khoảng trống cho chữ. Giữ nguyên màu, hình dáng, logo và chi tiết sản phẩm. Không tự bịa giá hoặc ưu đãi.",
  ],
] as const;
const control =
  "w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-100";
const terminal = ["SUCCEEDED", "FAILED", "UNKNOWN"];
function message(e: unknown) {
  return axios.isAxiosError(e)
    ? String(e.response?.data?.message ?? "Không kết nối được Studio")
    : e instanceof Error
      ? e.message
      : "Thao tác thất bại";
}
function usePrivateImage(id?: string | null) {
  const query = useQuery({
    queryKey: ["studio-file", id],
    enabled: !!id,
    queryFn: async () =>
      (
        await axios.get<Blob>(`/seller/studio/assets/${id}/file`, {
          responseType: "blob",
        })
      ).data,
    retry: false,
  });
  const [preview, setPreview] = useState<{ data: Blob; url: string }>();
  useEffect(() => {
    if (!query.data) {
      setPreview(undefined);
      return;
    }
    const value = URL.createObjectURL(query.data);
    setPreview({ data: query.data, url: value });
    return () => URL.revokeObjectURL(value);
  }, [query.data]);
  return {
    url: preview?.data === query.data ? preview?.url : undefined,
    loading: query.isLoading,
    error: query.isError,
  };
}

export function StudioPhotoEditor() {
  const cache = useQueryClient();
  const [source, setSource] = useState<string>();
  const [prompt, setPrompt] = useState<string>(presets[0][1]);
  const [permission, setPermission] = useState(false);
  const [busy, setBusy] = useState(false);
  const [jobId, setJobId] = useState<string>();
  const [page, setPage] = useState(1);
  const requestKey = useRef<string | null>(null);
  const lock = useRef(false);
  const capabilities = useQuery({
    queryKey: ["studio-capabilities"],
    queryFn: async () => (await studioControllerCapabilities()).data,
    retry: false,
  });
  const job = useQuery({
    queryKey: ["studio-job", jobId],
    enabled: !!jobId,
    queryFn: async () => (await studioControllerJob(jobId!)).data,
    refetchInterval: (q) =>
      q.state.data && terminal.includes(q.state.data.status) ? false : 3000,
    retry: false,
  });
  const running = !!jobId && (!job.data || !terminal.includes(job.data.status));
  const history = useQuery({
    queryKey: ["studio-photo-history", page],
    queryFn: async () =>
      (await studioControllerJobs({ page: String(page), action: "IMAGE_EDIT" }))
        .data,
    refetchInterval: running ? 3000 : false,
  });
  useEffect(() => {
    if (job.data && terminal.includes(job.data.status)) {
      void cache.invalidateQueries({ queryKey: ["studio-photo-history"] });
      void cache.invalidateQueries({ queryKey: ["studio-capabilities"] });
    }
  }, [job.data?.status, cache]);
  const original = usePrivateImage(source);
  const result = usePrivateImage(job.data?.resultAssetId);
  async function recoverResult() {
    if (!jobId || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await axios.post(`/seller/studio/jobs/${jobId}/recover`);
      await cache.invalidateQueries({ queryKey: ["studio-job", jobId] });
      await cache.invalidateQueries({ queryKey: ["studio-photo-history"] });
      toast.success("Đã lấy lại ảnh của tác vụ trước");
    } catch (e) {
      toast.error(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function upload(file?: File) {
    if (!file || lock.current || running) return;
    lock.current = true;
    setBusy(true);
    try {
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024
      )
        throw new Error("Chọn JPEG, PNG hoặc WebP, tối đa 5 MB.");
      const body = new FormData();
      body.set("file", file);
      body.set("kind", "SOURCE");
      const asset = (
        await axios.post<StudioAssetResponse>("/seller/studio/assets", body, {
          headers: { "Content-Type": "multipart/form-data" },
        })
      ).data;
      setSource(asset.id);
      setJobId(undefined);
      setPermission(false);
      requestKey.current = null;
      toast.success("Đã nhận ảnh gốc. Nhập yêu cầu để AI thiết kế.");
    } catch (e) {
      toast.error(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function create() {
    if (
      lock.current ||
      running ||
      !source ||
      !permission ||
      !capabilities.data?.editing
    )
      return;
    lock.current = true;
    setBusy(true);
    try {
      requestKey.current ??= crypto.randomUUID();
      const next = (
        await studioControllerCreate({
          action: "IMAGE_EDIT",
          type: "IMAGE",
          style: "MINIMAL",
          sourceAssetId: source,
          prompt: prompt.trim(),
          requestKey: requestKey.current,
        })
      ).data;
      setJobId(next.id);
      requestKey.current = null;
    } catch (e) {
      toast.error(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const jobs =
    history.data?.items.filter((item) => item.action === "IMAGE_EDIT") ?? [];
  return (
    <div className="space-y-7">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[.2em] text-red-700">
          Seller Creative Studio
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-stone-900">
          Ảnh của bạn. Thiết kế bằng AI.
        </h1>
        <p className="mt-2 text-sm text-stone-500">
          Đưa ảnh sản phẩm thật vào, mô tả điều bạn muốn. AI nhận ảnh gốc và trả
          một thiết kế hoàn chỉnh — không yêu cầu tách nền hay ghép lớp.
        </p>
      </header>
      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
        <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Trước / Sau</h2>
            <label className="cursor-pointer rounded-lg border px-3 py-2 text-sm">
              {busy ? "Đang xử lý…" : source ? "Đổi ảnh gốc" : "Tải ảnh gốc"}
              <input
                aria-label="Tải ảnh sản phẩm gốc"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={busy || running}
                onChange={(e) => {
                  void upload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-medium text-stone-500">ẢNH GỐC</p>
              <div
                className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-stone-50 p-3"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void upload(e.dataTransfer.files[0]);
                }}
              >
                {original.url ? (
                  <img
                    src={original.url}
                    alt="Ảnh sản phẩm gốc"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="px-5 text-center text-stone-400">
                    <ImagePlus className="mx-auto mb-3 h-10 w-10" />
                    <p>Kéo ảnh vào đây hoặc chọn Tải ảnh gốc</p>
                    <p className="mt-2 text-xs">
                      JPEG · PNG · WebP / tối đa 5 MB
                    </p>
                  </div>
                )}
              </div>
              {original.error && (
                <p className="mt-2 text-sm text-red-700">
                  Không tải được ảnh gốc.
                </p>
              )}
            </div>
            <div>
              <p className="mb-2 text-xs font-medium text-stone-500">
                KẾT QUẢ AI
              </p>
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-stone-50 p-3">
                {result.url ? (
                  <img
                    src={result.url}
                    alt="Thiết kế do AI chỉnh từ ảnh gốc"
                    className="h-full w-full object-contain"
                  />
                ) : running ? (
                  <div role="status" className="text-center text-stone-500">
                    <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin" />
                    {job.data?.status === "RUNNING"
                      ? "AI đang thiết kế từ ảnh của bạn…"
                      : "Đang chờ xử lý…"}
                  </div>
                ) : (
                  <div className="px-5 text-center text-stone-400">
                    <Sparkles className="mx-auto mb-3 h-10 w-10" />
                    <p>Thiết kế sẽ xuất hiện ở đây</p>
                  </div>
                )}
              </div>
              {result.error && (
                <p className="mt-2 text-sm text-red-700">
                  Không tải được kết quả. Mở lại từ lịch sử để thử tải file,
                  không tạo lại tác vụ.
                </p>
              )}
            </div>
          </div>
          {job.data?.status === "FAILED" && (
            <p
              role="alert"
              className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
            >
              Tạo ảnh thất bại: {job.data.errorCode}. Không tự gọi lại API.
            </p>
          )}
          {job.data?.status === "UNKNOWN" && (
            <div
              role="alert"
              className="mt-4 rounded-xl bg-amber-50 p-3 text-sm"
            >
              <p>
                Chưa lấy được kết quả ảnh. Hãy kiểm tra lại tác vụ hiện tại
                trước khi tạo ảnh mới.
              </p>
              {job.data.providerRequestId && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={recoverResult}
                  className="mt-3 rounded-lg border border-amber-300 bg-white px-4 py-2 disabled:opacity-50"
                >
                  {busy ? "Đang lấy kết quả…" : "Lấy lại kết quả"}
                </button>
              )}
            </div>
          )}
          {result.url && (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-stone-500">
                Kiểm tra màu sắc, logo, nhãn và hình dáng sản phẩm trước khi sử
                dụng. AI có thể làm sai chi tiết; ảnh chưa tự đăng vào catalog.
              </p>
              <a
                download={`studio-ai-${jobId}.png`}
                href={result.url}
                className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-3 text-sm font-medium text-white"
              >
                <Download className="h-4 w-4" />
                Tải ảnh PNG
              </a>
            </div>
          )}
        </section>
        <section className="space-y-5 rounded-2xl border border-stone-200 bg-white p-5">
          <h2 className="font-semibold">Bạn muốn thiết kế như thế nào?</h2>
          <div className="flex flex-wrap gap-2">
            {presets.map(([label, text]) => (
              <button
                key={label}
                disabled={busy || running}
                onClick={() => {
                  setPrompt(text);
                  requestKey.current = null;
                }}
                className="rounded-full border border-stone-200 px-3 py-2 text-sm hover:border-red-400"
              >
                {label}
              </button>
            ))}
          </div>
          <label className="block text-sm font-medium">
            Yêu cầu thiết kế
            <textarea
              value={prompt}
              maxLength={2000}
              rows={7}
              disabled={busy || running}
              onChange={(e) => {
                setPrompt(e.target.value);
                requestKey.current = null;
              }}
              className={`${control} mt-2 resize-y`}
              placeholder="Ví dụ: đổi sang nền studio màu kem, ánh sáng mềm, giữ nguyên sản phẩm…"
            />
          </label>
          <label className="flex items-start gap-2 text-sm text-stone-600">
            <input
              type="checkbox"
              checked={permission}
              disabled={busy || running}
              onChange={(e) => setPermission(e.target.checked)}
              className="mt-1"
            />
            <span>
              Tôi có quyền sử dụng ảnh và đồng ý gửi ảnh tới Kie.ai để chỉnh
              sửa.
            </span>
          </label>
          {capabilities.isError ? (
            <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm">
              Không kiểm tra được kết nối.{" "}
              <button
                onClick={() => void capabilities.refetch()}
                className="underline"
              >
                Kiểm tra lại
              </button>
            </div>
          ) : capabilities.isLoading ? (
            <p className="text-sm text-stone-500">Đang kiểm tra cấu hình…</p>
          ) : !capabilities.data?.editing ? (
            <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              {capabilities.data?.editingReason ??
                "Đang kiểm tra khả năng chỉnh ảnh qua Kie.ai."}
            </div>
          ) : null}
          <button
            disabled={
              busy ||
              running ||
              !source ||
              !permission ||
              !capabilities.data?.editing ||
              prompt.trim().length < 5 ||
              capabilities.data.remainingEstimatedVnd <
                (capabilities.data.editingEstimatedVnd ?? Infinity)
            }
            onClick={() => void create()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-3 font-medium text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Sparkles className="h-5 w-5" />
            {running ? "AI đang xử lý" : "AI thiết kế từ ảnh này"}
          </button>
        </section>
      </div>
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="mb-4 font-semibold">Lịch sử chỉnh ảnh AI</h2>
        {history.isLoading ? (
          <p className="text-sm text-stone-500">Đang tải…</p>
        ) : history.isError ? (
          <button
            onClick={() => void history.refetch()}
            className="text-sm text-red-700"
          >
            Không tải được lịch sử — thử lại
          </button>
        ) : !jobs.length ? (
          <p className="text-sm text-stone-500">
            Chưa có tác vụ chỉnh ảnh trên trang này.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.map((item) => (
              <button
                key={item.id}
                disabled={running || busy}
                onClick={() => {
                  setSource(item.sourceAssetId ?? undefined);
                  setJobId(item.id);
                  setPrompt(item.prompt);
                  requestKey.current = null;
                }}
                className="rounded-xl border border-stone-200 p-4 text-left hover:border-red-300 disabled:opacity-40"
              >
                <p className="line-clamp-2 text-sm">{item.prompt}</p>
                <p className="mt-3 text-xs text-stone-500">
                  {new Date(item.createdAt).toLocaleString("vi-VN")} ·{" "}
                  {
                    {
                      QUEUED: "Đang chờ",
                      RUNNING: "Đang xử lý",
                      SUCCEEDED: "Hoàn thành",
                      FAILED: "Thất bại",
                      UNKNOWN: "Chưa xác định",
                    }[item.status]
                  }
                </p>
              </button>
            ))}
          </div>
        )}
        <div className="mt-4 flex items-center gap-3 text-sm">
          <button
            disabled={page === 1 || running}
            onClick={() => setPage((p) => p - 1)}
          >
            Trước
          </button>
          <span>Trang {page}</span>
          <button
            disabled={
              running ||
              !history.data ||
              page * history.data.limit >= history.data.total
            }
            onClick={() => setPage((p) => p + 1)}
          >
            Sau
          </button>
        </div>
      </section>
    </div>
  );
}
