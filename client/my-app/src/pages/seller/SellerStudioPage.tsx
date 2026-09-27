import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import type { AxiosResponse } from "axios";
import { toast } from "sonner";
import {
  ImagePlus,
  Layers,
  Sparkles,
  Upload,
  Undo2,
  Redo2,
  Download,
  MoreHorizontal,
  Check,
  SlidersHorizontal,
} from "lucide-react";
import * as endpoints from "../../api/hooks";
import type {
  StudioDesignResponse,
  StudioAssetResponse,
  StudioJobDto,
  StudioJobResponse,
  StudioBrandDto,
} from "../../api/hooks";
import {
  emptyDocument,
  preset,
  renderDesign,
  pngBlob,
  sizes,
  layerLabels,
} from "./studio-document";
import type {
  DesignDocument,
  LayerName,
  DesignWarning,
} from "./studio-document";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/700.css";
import { StudioPhotoEditor } from "./StudioPhotoEditor";

const field =
  "w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-red-400 focus:ring-2 focus:ring-red-100";
const button =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-medium transition hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed";
const primary =
  button
    .replace("bg-white", "bg-red-700")
    .replace("hover:bg-stone-50", "hover:bg-red-800") +
  " border-red-700 text-white";
function unwrap<A extends unknown[], R>(
  fn: (...args: A) => Promise<AxiosResponse<R>>,
) {
  return async (...args: A): Promise<R> => (await fn(...args)).data;
}
const api = {
  studioControllerCapabilities: unwrap(endpoints.studioControllerCapabilities),
  studioControllerAssets: unwrap(endpoints.studioControllerAssets),
  studioControllerJobs: unwrap(endpoints.studioControllerJobs),
  studioControllerJob: unwrap(endpoints.studioControllerJob),
  studioControllerCreate: unwrap(endpoints.studioControllerCreate),
  studioControllerDelete: unwrap(endpoints.studioControllerDelete),
  studioWorkspaceControllerProducts: unwrap(
    endpoints.studioWorkspaceControllerProducts,
  ),
  studioWorkspaceControllerDesigns: unwrap(
    endpoints.studioWorkspaceControllerDesigns,
  ),
  studioWorkspaceControllerTemplates: unwrap(
    endpoints.studioWorkspaceControllerTemplates,
  ),
  studioWorkspaceControllerBrand: unwrap(
    endpoints.studioWorkspaceControllerBrand,
  ),
  studioWorkspaceControllerRevisions: unwrap(
    endpoints.studioWorkspaceControllerRevisions,
  ),
  studioWorkspaceControllerSave: unwrap(
    endpoints.studioWorkspaceControllerSave,
  ),
  studioWorkspaceControllerCreate: unwrap(
    endpoints.studioWorkspaceControllerCreate,
  ),
  studioWorkspaceControllerDuplicate: unwrap(
    endpoints.studioWorkspaceControllerDuplicate,
  ),
  studioWorkspaceControllerApply: unwrap(
    endpoints.studioWorkspaceControllerApply,
  ),
  studioWorkspaceControllerRestore: unwrap(
    endpoints.studioWorkspaceControllerRestore,
  ),
  studioWorkspaceControllerSaveBrand: unwrap(
    endpoints.studioWorkspaceControllerSaveBrand,
  ),
  studioWorkspaceControllerTemplate: unwrap(
    endpoints.studioWorkspaceControllerTemplate,
  ),
  studioWorkspaceControllerDelete: unwrap(
    endpoints.studioWorkspaceControllerDelete,
  ),
  studioWorkspaceControllerInstantiate: unwrap(
    endpoints.studioWorkspaceControllerInstantiate,
  ),
  studioWorkspaceControllerDeleteTemplate: unwrap(
    endpoints.studioWorkspaceControllerDeleteTemplate,
  ),
};
const states: Record<string, string> = {
  QUEUED: "Đang chờ",
  RUNNING: "Đang xử lý",
  SUCCEEDED: "Thành công",
  FAILED: "Thất bại",
  UNKNOWN: "Chưa xác định — không tự gửi lại",
};
function errorText(e: unknown) {
  return axios.isAxiosError(e)
    ? String(e.response?.data?.message ?? "Không thể kết nối Studio")
    : e instanceof Error
      ? e.message
      : "Thao tác chưa thành công";
}
function Pager({
  page,
  total,
  change,
}: {
  page: number;
  total: number;
  change: (n: number) => void;
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      <button
        className={button}
        disabled={page === 1}
        onClick={() => change(page - 1)}
      >
        Trước
      </button>
      <span className="text-sm">
        Trang {page} / {Math.max(1, Math.ceil(total / 12))}
      </span>
      <button
        className={button}
        disabled={page * 12 >= total}
        onClick={() => change(page + 1)}
      >
        Sau
      </button>
    </div>
  );
}
function ImageAsset({ id }: { id: string }) {
  const q = useQuery({
    queryKey: ["studio-file", id],
    queryFn: async () =>
      (
        await axios.get<Blob>(`/seller/studio/assets/${id}/file`, {
          responseType: "blob",
        })
      ).data,
    retry: false,
  });
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!q.data) return;
    const u = URL.createObjectURL(q.data);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [q.data]);
  return q.isError ? (
    <span>Không đọc được ảnh</span>
  ) : url ? (
    <img
      className="h-40 w-full object-contain"
      src={url}
      alt="Tài sản Studio"
    />
  ) : (
    <span>Đang tải ảnh…</span>
  );
}
function Preview({ document: doc }: { document: DesignDocument }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void renderDesign(doc)
      .then(({ canvas }) => {
        if (!active || !ref.current) return;
        ref.current.width = canvas.width;
        ref.current.height = canvas.height;
        ref.current.getContext("2d")!.drawImage(canvas, 0, 0);
        setError("");
      })
      .catch((e) => active && setError(errorText(e)));
    return () => {
      active = false;
    };
  }, [doc]);
  return (
    <div>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <canvas
        ref={ref}
        className="max-h-[540px] w-full object-contain border border-line"
      />
    </div>
  );
}

export function SellerStudioPage() {
  const [advanced, setAdvanced] = useState(false);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          className={!advanced ? primary : button}
          onClick={() => setAdvanced(false)}
        >
          AI chỉnh ảnh sản phẩm
        </button>
        <button
          className={advanced ? primary : button}
          onClick={() => setAdvanced(true)}
        >
          Công cụ thiết kế thủ công
        </button>
      </div>
      {advanced ? <StudioLayerEditor /> : <StudioPhotoEditor />}
    </div>
  );
}
function StudioLayerEditor() {
  const cache = useQueryClient();
  const [tab, setTab] = useState<"design" | "library" | "brand">("design");
  const [confirmation, setConfirmation] = useState<string>();
  const [download, setDownload] = useState<{ url: string; filename: string }>();
  const reviewPreview = useRef<
    { designId: string; version: number; assetId: string } | undefined
  >(undefined);
  useEffect(
    () => () => {
      if (download) URL.revokeObjectURL(download.url);
    },
    [download],
  );
  function prepareDownload(blob: Blob, filename: string) {
    setDownload({ url: URL.createObjectURL(blob), filename });
  }
  const confirmationResolver = useRef<((answer: boolean) => void) | null>(null);
  function ask(message: string) {
    return new Promise<boolean>((resolve) => {
      confirmationResolver.current = resolve;
      setConfirmation(message);
    });
  }
  function answerConfirmation(value: boolean) {
    confirmationResolver.current?.(value);
    confirmationResolver.current = null;
    setConfirmation(undefined);
  }
  const [library, setLibrary] = useState<
    "designs" | "templates" | "assets" | "jobs"
  >("designs");
  const [panel, setPanel] = useState<"assets" | "layers" | "ai">("assets");
  const [page, setPage] = useState(1),
    [productPage, setProductPage] = useState(1),
    [search, setSearch] = useState("");
  const [doc, setDoc] = useState<DesignDocument>(emptyDocument),
    [saved, setSaved] = useState<StudioDesignResponse>();
  const [name, setName] = useState("Thiết kế mới"),
    [productId, setProductId] = useState<number | null>(null),
    [sourceAssetId, setSourceAssetId] = useState<string | null>(null);
  const [selected, setSelected] = useState<LayerName>("product"),
    [history, setHistory] = useState<DesignDocument[]>([]),
    [future, setFuture] = useState<DesignDocument[]>([]);
  const [busy, setBusy] = useState(false),
    [renderError, setRenderError] = useState(""),
    [warnings, setWarnings] = useState<DesignWarning[]>([]);
  const [prompt, setPrompt] = useState(""),
    [activeJob, setActiveJob] = useState<string>(),
    [result, setResult] = useState<StudioJobResponse>();
  const [comparison, setComparison] = useState<StudioDesignResponse>(),
    [showHistory, setShowHistory] = useState(false),
    [revisionPage, setRevisionPage] = useState(1);
  const [brand, setBrand] = useState<StudioBrandDto>({
    logoAssetId: null,
    colors: ["#991b1b", "#fff7ed", "#1c1917"],
    font: "Be Vietnam Pro",
  });
  const canvas = useRef<HTMLCanvasElement>(null),
    drag = useRef<{
      doc: DesignDocument;
      startX: number;
      startY: number;
      mode: "move" | "resize";
    } | null>(null);
  const request = useRef<{ signature: string; key: string } | null>(null),
    activeRender = useRef(0),
    latestDoc = useRef(doc);
  latestDoc.current = doc;
  const capabilities = useQuery({
    queryKey: ["studio-capabilities"],
    queryFn: () => api.studioControllerCapabilities(),
    retry: false,
  });
  const products = useQuery({
    queryKey: ["studio-products", search, productPage],
    queryFn: () =>
      api.studioWorkspaceControllerProducts({
        search,
        page: String(productPage),
      }),
    retry: false,
  });
  const designs = useQuery({
    queryKey: ["studio-designs", page],
    queryFn: () => api.studioWorkspaceControllerDesigns({ page: String(page) }),
    enabled: tab === "library" && library === "designs",
    retry: false,
  });
  const templates = useQuery({
    queryKey: ["studio-templates", page],
    queryFn: () =>
      api.studioWorkspaceControllerTemplates({ page: String(page) }),
    enabled: tab === "library" && library === "templates",
    retry: false,
  });
  const assets = useQuery({
    queryKey: ["studio-assets", page],
    queryFn: () => api.studioControllerAssets({ page: String(page) }),
    enabled: tab === "library" && library === "assets",
    retry: false,
  });
  const jobs = useQuery({
    queryKey: ["studio-jobs", page],
    queryFn: () => api.studioControllerJobs({ page: String(page) }),
    enabled: tab === "library" && library === "jobs",
    retry: false,
  });
  const brandQuery = useQuery({
    queryKey: ["studio-brand"],
    queryFn: () => api.studioWorkspaceControllerBrand(),
    retry: false,
  });
  const revisions = useQuery({
    queryKey: ["studio-revisions", saved?.id, revisionPage, saved?.version],
    queryFn: () =>
      api.studioWorkspaceControllerRevisions(saved!.id, {
        page: String(revisionPage),
      }),
    enabled: showHistory && !!saved,
    retry: false,
  });
  const polling = useQuery({
    queryKey: ["studio-job", activeJob],
    queryFn: () => api.studioControllerJob(activeJob!),
    enabled: !!activeJob,
    refetchInterval: (q) =>
      ["QUEUED", "RUNNING"].includes(q.state.data?.status ?? "QUEUED")
        ? 3000
        : false,
    retry: false,
  });
  useEffect(() => {
    if (brandQuery.data) setBrand(brandQuery.data);
  }, [brandQuery.data]);
  useEffect(() => {
    if (!polling.data || ["QUEUED", "RUNNING"].includes(polling.data.status))
      return;
    setResult(polling.data);
    void cache.invalidateQueries({ queryKey: ["studio-capabilities"] });
  }, [polling.data, cache]);
  useEffect(() => {
    const seq = ++activeRender.current;
    void renderDesign(doc)
      .then(({ canvas: image, warnings: next }) => {
        if (seq !== activeRender.current || !canvas.current) return;
        canvas.current.width = image.width;
        canvas.current.height = image.height;
        canvas.current.getContext("2d")!.drawImage(image, 0, 0);
        setWarnings(next);
        setRenderError("");
      })
      .catch((e) => {
        if (seq === activeRender.current) setRenderError(errorText(e));
      });
  }, [doc, tab]);
  function edit(next: DesignDocument) {
    setHistory((h) => [...h.slice(-49), structuredClone(doc)]);
    setFuture([]);
    setDoc(next);
  }
  function changeLayer(patch: Record<string, unknown>) {
    const n = structuredClone(doc);
    Object.assign(n.layers[selected], patch);
    if ("text" in patch) n.offerConfirmed = false;
    edit(n);
  }
  function undo() {
    if (!history.length) return;
    setFuture((f) => [doc, ...f]);
    setDoc(history.at(-1)!);
    setHistory((h) => h.slice(0, -1));
  }
  function redo() {
    if (!future.length) return;
    setHistory((h) => [...h, doc]);
    setDoc(future[0]);
    setFuture((f) => f.slice(1));
  }
  const dirty =
    !saved ||
    name !== saved.name ||
    productId !== saved.productId ||
    sourceAssetId !== saved.sourceAssetId ||
    JSON.stringify(doc) !== JSON.stringify(saved.document);
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await task();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function open(d: StudioDesignResponse) {
    setSaved(d);
    setDoc(d.document);
    setName(d.name);
    setProductId(d.productId);
    setSourceAssetId(d.sourceAssetId);
    setHistory([]);
    setFuture([]);
    setResult(undefined);
    setActiveJob(undefined);
    setRevisionPage(1);
    setTab("design");
  }
  async function save() {
    if (saved && !dirty) return saved;
    const body = { name, productId, sourceAssetId, document: doc };
    const d = saved
      ? await api.studioWorkspaceControllerSave(saved.id, {
          ...body,
          expectedVersion: saved.version,
        })
      : await api.studioWorkspaceControllerCreate(body);
    setSaved(d);
    setDoc(d.document);
    void cache.invalidateQueries({ queryKey: ["studio-designs"] });
    return d;
  }
  async function confirmDiscard() {
    return (
      !dirty ||
      (await ask("Bản đang mở có thay đổi chưa lưu. Bỏ các thay đổi này?"))
    );
  }
  async function upload(
    file: File,
    kind: string,
    design?: StudioDesignResponse,
  ): Promise<StudioAssetResponse> {
    const limit =
      (kind === "REVIEW_PREVIEW" || kind === "BANNER_EXPORT" ? 10 : 5) *
      1024 *
      1024;
    if (file.size > limit)
      throw new Error(`Ảnh tối đa ${limit / 1024 / 1024} MB`);
    const body = new FormData();
    body.set("file", file);
    body.set("kind", kind);
    if (design) {
      body.set("designId", design.id);
      body.set("designVersion", String(design.version));
    }
    return (
      await axios.post<StudioAssetResponse>("/seller/studio/assets", body, {
        headers: { "Content-Type": "multipart/form-data" },
      })
    ).data;
  }
  async function onUpload(
    file: File,
    kind: "SOURCE" | "PRODUCT_CUTOUT" | "LOGO",
  ) {
    await run(async () => {
      const a = await upload(file, kind);
      if (kind === "SOURCE") setSourceAssetId(a.id);
      else {
        const n = structuredClone(doc),
          l = n.layers[kind === "LOGO" ? "logo" : "product"];
        l.assetId = a.id;
        l.visible = true;
        l.height = Math.min(
          2,
          (l.width * sizes[doc.format][0] * a.height) /
            a.width /
            sizes[doc.format][1],
        );
        edit(n);
        if (kind === "PRODUCT_CUTOUT" && !sourceAssetId) setSourceAssetId(a.id);
      }
      void cache.invalidateQueries({ queryKey: ["studio-assets"] });
    });
  }
  async function start(action: NonNullable<StudioJobDto["action"]>) {
    await run(async () => {
      if (
        activeJob &&
        ["QUEUED", "RUNNING"].includes(polling.data?.status ?? "QUEUED")
      )
        throw new Error("Đợi tác vụ hiện tại hoàn tất");
      const d = await save();
      let source = d.sourceAssetId;
      if (
        action === "REVIEW" &&
        reviewPreview.current?.designId === d.id &&
        reviewPreview.current.version === d.version
      )
        source = reviewPreview.current.assetId;
      else if (action === "REVIEW") {
        const r = await renderDesign(d.document);
        const b = await pngBlob(r.canvas);
        source = (
          await upload(
            new File([b], "preview.png", { type: "image/png" }),
            "REVIEW_PREVIEW",
            d,
          )
        ).id;
        reviewPreview.current = {
          designId: d.id,
          version: d.version,
          assetId: source,
        };
      }
      const body: Omit<StudioJobDto, "requestKey"> = {
        action,
        type: doc.format === "square" ? "IMAGE" : "BANNER",
        style: "MINIMAL",
        designId: d.id,
        designVersion: d.version,
        prompt:
          prompt.trim() ||
          (action === "ANALYZE"
            ? "Phân tích ảnh nguồn và chỉ rõ giới hạn nhận xét"
            : action === "REVIEW"
              ? "Đánh giá khả năng đọc, bố cục và tuyên bố cần kiểm chứng"
              : action === "GENERATE_BACKGROUND"
                ? doc.backgroundPrompt ||
                  "Nền studio tối giản, chừa khoảng trống cho sản phẩm và chữ"
                : "Gợi ý bố cục phù hợp với sản phẩm và nhận diện shop"),
        ...(source && ["ANALYZE", "REVIEW"].includes(action)
          ? { sourceAssetId: source }
          : {}),
        ...(productId ? { productId } : {}),
      };
      const signature = JSON.stringify(body);
      if (request.current?.signature !== signature)
        request.current = { signature, key: crypto.randomUUID() };
      const j = await api.studioControllerCreate({
        ...body,
        requestKey: request.current!.key,
      });
      setActiveJob(j.id);
      setResult(undefined);
      void cache.invalidateQueries({ queryKey: ["studio-jobs"] });
    });
  }
  async function exportDesign() {
    await run(async () => {
      const d = await save();
      if (
        d.document.layers.offer.visible &&
        d.document.layers.offer.text &&
        !d.document.offerConfirmed
      )
        throw new Error("Xác nhận lại giá / ưu đãi trước khi xuất");
      const { canvas: image, warnings: checks } = await renderDesign(
        d.document,
      );
      if (
        checks.length &&
        !(await ask(
          `Có ${checks.length} cảnh báo thiết kế. Bạn đã kiểm tra và vẫn muốn xuất?`,
        ))
      )
        return;
      const b = await pngBlob(image);
      if (b.size > 10 * 1024 * 1024) throw new Error("Bản xuất vượt 10 MB");
      await upload(
        new File([b], "export.png", { type: "image/png" }),
        "BANNER_EXPORT",
        d,
      );
      prepareDownload(b, `studio-${d.id}-v${d.version}.png`);
      toast.success("Đã lưu và xuất PNG đúng phiên bản");
      void cache.invalidateQueries({ queryKey: ["studio-assets"] });
    });
  }
  const layer = doc.layers[selected],
    aiRunning =
      !!activeJob &&
      ["QUEUED", "RUNNING"].includes(polling.data?.status ?? "QUEUED");
  const proposal = result?.resultJson as
    | {
        proposal?: {
          summaryVi: string;
          operations: unknown[];
          backgroundPrompt: string;
          warningsVi: string[];
        };
        previewDocument?: DesignDocument;
        summaryVi?: string;
        findings?: {
          category?: string;
          layer?: string;
          message?: string;
          observation?: string;
          recommendation?: string;
        }[];
      }
    | undefined;
  const width = sizes[doc.format][0],
    height = sizes[doc.format][1];
  return (
    <div className="min-w-0 space-y-5">
      {confirmation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận Studio"
          onKeyDown={(e) => {
            if (e.key === "Escape") answerConfirmation(false);
            if (e.key === "Tab") {
              const buttons =
                e.currentTarget.querySelectorAll<HTMLButtonElement>("button");
              const first = buttons[0],
                last = buttons[buttons.length - 1];
              if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last?.focus();
              } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first?.focus();
              }
            }
          }}
        >
          <div className="max-w-md space-y-4 rounded bg-white p-5">
            <p>{confirmation}</p>
            <div className="flex gap-3">
              <button
                autoFocus
                className={button}
                onClick={() => answerConfirmation(false)}
              >
                Hủy
              </button>
              <button
                className={primary}
                onClick={() => answerConfirmation(true)}
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}
      {download && (
        <div className="flex flex-wrap items-center gap-3 rounded border border-line bg-white p-3">
          <span className="text-sm">Ảnh đã sẵn sàng:</span>
          <a
            className={primary}
            href={download.url}
            download={download.filename}
          >
            Tải file ảnh · {download.filename}
          </a>
          <button className={button} onClick={() => setDownload(undefined)}>
            Đóng
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-100 pb-4">
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-red-700">
            Không gian sáng tạo
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Studio ảnh</h1>
          <p className="mt-1 text-sm text-stone-500">
            Từ ảnh sản phẩm đến thiết kế của riêng shop.
          </p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl bg-stone-100 p-1">
          {(
            [
              ["design", "Thiết kế"],
              ["library", "Thư viện"],
              ["brand", "Nhận diện shop"],
            ] as const
          ).map(([key, label]) => (
            <button
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${tab === key ? "bg-white text-red-700 shadow-sm" : "text-stone-500 hover:text-stone-900"}`}
              aria-pressed={tab === key}
              key={key}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {capabilities.isError && (
        <p role="alert" className="text-red-700">
          Không tải được cấu hình Studio.{" "}
          <button onClick={() => void capabilities.refetch()}>
            Thử tải lại
          </button>
        </p>
      )}
      {capabilities.data && (
        <details className="text-xs text-stone-500">
          <summary className="w-fit cursor-pointer">
            Thông tin sử dụng AI
          </summary>
          <p className="mt-2 rounded-lg bg-stone-50 p-3">
            Ngân sách dự trù còn{" "}
            {capabilities.data.remainingEstimatedVnd.toLocaleString("vi-VN")}đ /{" "}
            {capabilities.data.budgetVnd.toLocaleString("vi-VN")}đ. Mỗi nút AI
            tối đa một request; phí thực tế tùy CKey.
          </p>
        </details>
      )}
      {tab === "design" && (
        <fieldset disabled={busy} className="min-w-0 border-0 p-0 space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-100 bg-stone-50/70 p-2.5">
            <input
              aria-label="Tên thiết kế"
              className={field + " min-w-0 flex-1 sm:min-w-[180px] sm:max-w-sm"}
              value={name}
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              className={button}
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await save();
                  toast.success("Đã lưu nháp");
                })
              }
            >
              Lưu nháp{dirty ? " *" : ""}
            </button>
            <button
              className={button}
              disabled={!history.length || busy}
              onClick={undo}
            >
              <Undo2 size={16} aria-hidden />
              <span className="sr-only">Hoàn tác</span>
            </button>
            <button
              className={button}
              disabled={!future.length || busy}
              onClick={redo}
            >
              <Redo2 size={16} aria-hidden />
              <span className="sr-only">Làm lại</span>
            </button>
            <details className="relative">
              <summary className={button + " list-none cursor-pointer"}>
                <MoreHorizontal size={16} aria-hidden />
                <span className="sr-only">Thao tác khác</span>
              </summary>
              <div className="absolute right-0 top-full z-20 mt-2 flex w-56 flex-col gap-1 rounded-xl border border-stone-200 bg-white p-2 shadow-xl">
                <button
                  className={button}
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      if (await confirmDiscard()) {
                        setSaved(undefined);
                        setDoc(emptyDocument());
                        setName("Thiết kế mới");
                        setProductId(null);
                        setSourceAssetId(null);
                        setHistory([]);
                        setFuture([]);
                        setComparison(undefined);
                        setResult(undefined);
                        setActiveJob(undefined);
                      }
                    })
                  }
                >
                  Thiết kế mới
                </button>
                <button
                  className={button}
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const d = await save();
                      const copy = await api.studioWorkspaceControllerDuplicate(
                        d.id,
                        { expectedVersion: d.version },
                      );
                      setComparison(d);
                      open(copy);
                    })
                  }
                >
                  Tạo phương án khác
                </button>
                <button
                  className={button}
                  disabled={!saved}
                  onClick={() => setShowHistory(!showHistory)}
                >
                  Lịch sử phiên bản
                </button>
              </div>
            </details>
            <button
              className={primary}
              disabled={busy || !!renderError}
              onClick={() => void exportDesign()}
            >
              <Download size={16} aria-hidden />
              Xuất PNG
            </button>
          </div>
          <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_300px] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_320px]">
            <div
              className="order-2 flex gap-1 rounded-xl bg-stone-100 p-1 lg:col-start-2 lg:row-start-1"
              role="group"
              aria-label="Công cụ thiết kế"
            >
              {(
                [
                  ["assets", "Ảnh & nền", ImagePlus],
                  ["layers", "Nội dung", Layers],
                  ["ai", "AI", Sparkles],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  aria-pressed={panel === key}
                  onClick={() => setPanel(key)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-xs font-medium transition ${panel === key ? "bg-white text-red-700 shadow-sm" : "text-stone-500 hover:text-stone-900"}`}
                >
                  <Icon size={15} aria-hidden />
                  {label}
                </button>
              ))}
            </div>
            <div
              className={`${panel === "assets" ? "block" : "hidden"} order-3 space-y-4 rounded-xl border border-stone-200 bg-white p-4 lg:col-start-2 lg:row-start-2 lg:max-h-[calc(100vh-285px)] lg:overflow-y-auto`}
            >
              <h2 className="font-medium">Ảnh và sản phẩm</h2>
              <details className="rounded-lg border border-stone-100 p-2.5">
                <summary className="cursor-pointer text-sm font-medium text-stone-600">
                  Gắn sản phẩm từ shop
                </summary>
                <div className="mt-3 space-y-2">
                  <input
                    className={field}
                    placeholder="Tìm tên hoặc SKU của shop"
                    aria-label="Tìm sản phẩm"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setProductPage(1);
                    }}
                  />
                  {products.isError ? (
                    <p className="text-red-700">Không tải được sản phẩm</p>
                  ) : products.isPending ? (
                    <p>Đang tải…</p>
                  ) : (
                    <>
                      <select
                        aria-label="Sản phẩm tham chiếu"
                        className={field}
                        value={productId ?? ""}
                        onChange={(e) => {
                          const id = e.target.value
                            ? Number(e.target.value)
                            : null;
                          setProductId(id);
                          const n = structuredClone(doc);
                          n.offerConfirmed = false;
                          const p = products.data.items.find(
                            (p) => p.id === id,
                          );
                          if (p) n.layers.title.text = p.name;
                          edit(n);
                        }}
                      >
                        <option value="">Không gắn sản phẩm</option>
                        {products.data.items.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} · {p.sku}
                          </option>
                        ))}
                        {productId &&
                          !products.data.items.some(
                            (p) => p.id === productId,
                          ) && (
                            <option value={productId}>
                              Sản phẩm đã chọn #{productId}
                            </option>
                          )}
                      </select>
                      <Pager
                        page={productPage}
                        total={products.data.total}
                        change={setProductPage}
                      />
                    </>
                  )}
                </div>
              </details>
              {(
                [
                  [
                    "SOURCE",
                    "Ảnh nguồn để phân tích",
                    "image/jpeg,image/png,image/webp",
                  ],
                  ["PRODUCT_CUTOUT", "PNG sản phẩm đã tách nền", "image/png"],
                  ["LOGO", "Logo", "image/jpeg,image/png,image/webp"],
                ] as const
              ).map(([kind, label, accept]) => (
                <details key={kind} open={kind === "PRODUCT_CUTOUT"}>
                  <summary className="cursor-pointer text-sm font-medium text-stone-600">
                    {label}
                  </summary>
                  <label className="mt-2 flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-stone-300 bg-stone-50 px-3 py-5 text-center text-sm transition hover:border-red-300 hover:bg-red-50/40">
                    <Upload size={20} className="text-red-700" aria-hidden />
                    <span className="font-medium">Chọn ảnh từ máy</span>
                    <span className="text-xs text-stone-400">
                      {kind === "PRODUCT_CUTOUT"
                        ? "PNG trong suốt"
                        : "JPEG, PNG hoặc WebP"}{" "}
                      · tối đa 5 MB
                    </span>
                    <input
                      disabled={busy}
                      className="sr-only"
                      aria-label={label}
                      type="file"
                      accept={accept}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f) void onUpload(f, kind);
                      }}
                    />
                  </label>
                </details>
              ))}
              <p className="text-xs text-stone-600">
                Mỗi ảnh tối đa 5 MB. PNG sản phẩm phải có vùng trong suốt thật;
                Studio không tách nền hoặc vẽ lại sản phẩm.
              </p>
              {sourceAssetId && (
                <details>
                  <summary className="cursor-pointer text-sm">
                    Ảnh nguồn
                  </summary>
                  <ImageAsset id={sourceAssetId} />
                </details>
              )}
              <label className="block text-sm">
                Khổ thiết kế
                <select
                  className={field}
                  value={doc.format}
                  onChange={(e) => {
                    const n = structuredClone(doc);
                    const previous = sizes[n.format];
                    n.format = e.target.value as DesignDocument["format"];
                    for (const k of ["product", "logo"] as const)
                      n.layers[k].height =
                        (((n.layers[k].height * previous[1]) / previous[0]) *
                          sizes[n.format][0]) /
                        sizes[n.format][1];
                    edit(n);
                  }}
                >
                  <option value="square">Ảnh vuông</option>
                  <option value="landscape">Banner ngang</option>
                  <option value="portrait">Banner dọc</option>
                </select>
              </label>
              <label className="block text-sm">
                Bố cục khởi đầu
                <select
                  className={field}
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) edit(preset(doc, e.target.value));
                    e.target.value = "";
                  }}
                >
                  <option value="">Chọn bố cục</option>
                  <option value="PRODUCT_LEFT">Sản phẩm trái / chữ phải</option>
                  <option value="PRODUCT_RIGHT">
                    Sản phẩm phải / chữ trái
                  </option>
                  <option value="PRODUCT_CENTER">
                    Sản phẩm giữa / chữ dưới
                  </option>
                </select>
              </label>
              <label className="block text-sm">
                Màu nền
                <input
                  type="color"
                  value={doc.background.color}
                  onChange={(e) => {
                    const n = structuredClone(doc);
                    n.background = { color: e.target.value, assetId: null };
                    edit(n);
                  }}
                />
              </label>
              <button
                className={button}
                onClick={() => {
                  setTab("library");
                  setLibrary("assets");
                  setPage(1);
                }}
              >
                Chọn nền từ thư viện
              </button>
              <button
                className={button}
                onClick={() => {
                  const n = structuredClone(doc);
                  n.background.color = brand.colors[1];
                  n.layers.logo.assetId = brand.logoAssetId;
                  n.layers.logo.visible = !!brand.logoAssetId;
                  for (const k of ["title", "description", "offer"] as const) {
                    n.layers[k].font = brand.font;
                    n.layers[k].color =
                      k === "offer" ? brand.colors[0] : brand.colors[2];
                  }
                  edit(n);
                }}
              >
                Áp dụng nhận diện shop
              </button>
            </div>
            <div className="order-1 min-w-0 space-y-3 lg:col-start-1 lg:row-start-1 lg:row-span-2">
              <div className="flex items-center justify-between px-1 text-xs text-stone-500">
                <span>Bản xem trước</span>
                <span className="rounded-full bg-stone-100 px-2.5 py-1 tabular-nums">
                  {width} × {height}
                </span>
              </div>
              {renderError && (
                <p
                  role="alert"
                  className="rounded border border-red-200 bg-red-50 p-3 text-red-700"
                >
                  {renderError} — cần sửa trước khi xuất.
                </p>
              )}
              <div
                className="grid min-h-[340px] place-items-center rounded-xl border border-stone-200 bg-stone-100/70 p-4 xl:min-h-[540px] xl:p-7"
                style={{
                  backgroundImage:
                    "linear-gradient(#d6d3d133 1px, transparent 1px), linear-gradient(90deg, #d6d3d133 1px, transparent 1px)",
                  backgroundSize: "24px 24px",
                }}
              >
                <div
                  className="relative mx-auto touch-none overflow-hidden bg-white shadow-[0_8px_35px_rgba(0,0,0,0.10)]"
                  style={{
                    aspectRatio: `${width}/${height}`,
                    width: `min(100%, calc(min(58vh, 640px) * ${width / height}))`,
                  }}
                >
                  <canvas
                    ref={canvas}
                    className="h-full w-full"
                    aria-label="Bản xem trước thiết kế"
                  />
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={`Chọn và kéo ${layerLabels[selected]}`}
                    className="absolute touch-none border-2 border-blue-500 bg-transparent outline-offset-2"
                    style={{
                      left: `${layer.x * 100}%`,
                      top: `${layer.y * 100}%`,
                      width: `${layer.width * 100}%`,
                      height: `${layer.height * 100}%`,
                      transform: `rotate(${layer.rotation}deg)`,
                    }}
                    onKeyDown={(e) => {
                      if (busy) return;
                      const step = e.shiftKey ? 0.02 : 0.005;
                      if (
                        [
                          "ArrowLeft",
                          "ArrowRight",
                          "ArrowUp",
                          "ArrowDown",
                        ].includes(e.key)
                      ) {
                        e.preventDefault();
                        changeLayer({
                          x: Math.max(
                            -1,
                            Math.min(
                              2,
                              layer.x +
                                (e.key === "ArrowLeft"
                                  ? -step
                                  : e.key === "ArrowRight"
                                    ? step
                                    : 0),
                            ),
                          ),
                          y: Math.max(
                            -1,
                            Math.min(
                              2,
                              layer.y +
                                (e.key === "ArrowUp"
                                  ? -step
                                  : e.key === "ArrowDown"
                                    ? step
                                    : 0),
                            ),
                          ),
                        });
                      }
                    }}
                    onPointerDown={(e) => {
                      if (busy) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      drag.current = {
                        doc: structuredClone(doc),
                        startX: e.clientX,
                        startY: e.clientY,
                        mode: (e.target as HTMLElement).dataset.resize
                          ? "resize"
                          : "move",
                      };
                    }}
                    onPointerMove={(e) => {
                      if (!drag.current) return;
                      const rect =
                          e.currentTarget.parentElement!.getBoundingClientRect(),
                        n = structuredClone(drag.current.doc),
                        l = n.layers[selected],
                        dx = (e.clientX - drag.current.startX) / rect.width,
                        dy = (e.clientY - drag.current.startY) / rect.height;
                      if (drag.current.mode === "move") {
                        l.x = Math.max(-1, Math.min(2, l.x + dx));
                        l.y = Math.max(-1, Math.min(2, l.y + dy));
                      } else {
                        const old = l.width;
                        l.width = Math.max(0.01, Math.min(2, l.width + dx));
                        l.height =
                          "assetId" in l
                            ? Math.max(
                                0.01,
                                Math.min(2, (l.height * l.width) / old),
                              )
                            : Math.max(0.01, Math.min(2, l.height + dy));
                      }
                      setDoc(n);
                    }}
                    onPointerUp={() => {
                      if (drag.current) {
                        const initial = drag.current.doc;
                        setHistory((h) => [...h.slice(-49), initial]);
                        setFuture([]);
                        drag.current = null;
                      }
                    }}
                    onPointerCancel={() => {
                      if (drag.current) {
                        setDoc(drag.current.doc);
                        drag.current = null;
                      }
                    }}
                  >
                    <span className="absolute -top-6 left-0 whitespace-nowrap bg-blue-600 px-1 text-xs text-white">
                      {layerLabels[selected]}
                    </span>
                    <span
                      data-resize="true"
                      className="absolute -bottom-2 -right-2 h-4 w-4 cursor-se-resize rounded bg-blue-600"
                    />
                  </div>
                </div>
              </div>
              <p className="text-center text-xs text-stone-400">
                Kéo để di chuyển · Kéo góc để đổi kích thước · Chọn “Nội dung”
                để chỉnh chữ
              </p>
              {comparison && (
                <details open>
                  <summary>
                    So sánh với phương án gốc{" "}
                    <button
                      className={button}
                      onClick={() => setComparison(undefined)}
                    >
                      Đóng
                    </button>
                  </summary>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p>
                        {comparison.name} · v{comparison.version}
                      </p>
                      <Preview document={comparison.document} />
                    </div>
                    <div>
                      <p>Phương án hiện tại</p>
                      <Preview document={doc} />
                    </div>
                  </div>
                </details>
              )}
              <details
                className={`rounded-lg px-3 py-2 text-xs ${warnings.length ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}
              >
                <summary>
                  {warnings.length ? (
                    `${warnings.length} điểm cần kiểm tra trước khi xuất`
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <Check size={14} aria-hidden />
                      Bố cục chưa có cảnh báo
                    </span>
                  )}
                </summary>
                {warnings.length ? (
                  <ul className="space-y-1 text-sm text-amber-800">
                    {warnings.map((w, i) => (
                      <li key={i}>
                        {w.layer}: {w.message}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm">Chưa phát hiện cảnh báo kỹ thuật.</p>
                )}
              </details>
            </div>
            <details
              className={`${panel === "layers" ? "block" : "hidden"} order-3 rounded-xl border border-stone-200 bg-white p-4 lg:col-start-2 lg:row-start-2 lg:max-h-[calc(100vh-285px)] lg:overflow-y-auto`}
              open
            >
              <summary className="cursor-pointer font-medium">
                Chỉnh sửa lớp
              </summary>
              <div className="mt-3 space-y-3">
                <select
                  aria-label="Lớp đang chỉnh"
                  className={field}
                  value={selected}
                  onChange={(e) => setSelected(e.target.value as LayerName)}
                >
                  {Object.entries(layerLabels).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={layer.visible}
                    onChange={(e) => changeLayer({ visible: e.target.checked })}
                  />
                  Hiển thị lớp
                </label>
                <details className="rounded-lg bg-stone-50 p-3">
                  <summary className="flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-500">
                    <SlidersHorizontal size={14} aria-hidden />
                    Tinh chỉnh nâng cao
                  </summary>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {(["x", "y", "width", "height", "rotation"] as const).map(
                      (k) => (
                        <label key={k} className="text-xs">
                          {
                            {
                              x: "Vị trí X",
                              y: "Vị trí Y",
                              width: "Chiều rộng",
                              height: "Chiều cao",
                              rotation: "Xoay (độ)",
                            }[k]
                          }
                          <input
                            aria-label={k}
                            type="number"
                            className={field}
                            step={k === "rotation" ? 1 : 0.01}
                            min={
                              k === "rotation"
                                ? -180
                                : k === "width" || k === "height"
                                  ? 0.01
                                  : -1
                            }
                            max={k === "rotation" ? 180 : 2}
                            value={layer[k]}
                            disabled={k === "height" && "assetId" in layer}
                            onChange={(e) => {
                              const input = Number(e.target.value);
                              if (!Number.isFinite(input)) return;
                              const value = Math.min(
                                k === "rotation" ? 180 : 2,
                                Math.max(
                                  k === "rotation"
                                    ? -180
                                    : k === "width" || k === "height"
                                      ? 0.01
                                      : -1,
                                  input,
                                ),
                              );
                              const n = structuredClone(doc);
                              n.layers[selected][k] = value;
                              if (k === "width" && "assetId" in layer)
                                n.layers[selected].height = Math.min(
                                  2,
                                  (layer.height * value) / layer.width,
                                );
                              edit(n);
                            }}
                          />
                        </label>
                      ),
                    )}
                  </div>
                </details>
                {"text" in layer && (
                  <>
                    <label className="block text-sm">
                      Nội dung
                      <textarea
                        className={field}
                        maxLength={500}
                        rows={3}
                        value={layer.text}
                        onChange={(e) => changeLayer({ text: e.target.value })}
                      />
                    </label>
                    <label className="block text-sm">
                      Cỡ chữ
                      <input
                        className={field}
                        type="number"
                        min={8}
                        max={160}
                        value={layer.fontSize}
                        onChange={(e) =>
                          changeLayer({
                            fontSize: Math.max(
                              8,
                              Math.min(160, Number(e.target.value)),
                            ),
                          })
                        }
                      />
                    </label>
                    <label className="block text-sm">
                      Font
                      <select
                        className={field}
                        value={layer.font}
                        onChange={(e) => changeLayer({ font: e.target.value })}
                      >
                        <option>Be Vietnam Pro</option>
                        <option>Cormorant Garamond</option>
                      </select>
                    </label>
                    <label className="block text-sm">
                      Căn chữ
                      <select
                        className={field}
                        value={layer.align}
                        onChange={(e) => changeLayer({ align: e.target.value })}
                      >
                        <option value="left">Trái</option>
                        <option value="center">Giữa</option>
                        <option value="right">Phải</option>
                      </select>
                    </label>
                    <label className="flex gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={layer.bold}
                        onChange={(e) =>
                          changeLayer({ bold: e.target.checked })
                        }
                      />
                      Đậm
                    </label>
                    <label className="block text-sm">
                      Màu chữ
                      <input
                        type="color"
                        value={layer.color}
                        onChange={(e) => changeLayer({ color: e.target.value })}
                      />
                    </label>
                  </>
                )}
                <label className="flex gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={doc.offerConfirmed}
                    onChange={(e) =>
                      edit({ ...doc, offerConfirmed: e.target.checked })
                    }
                  />
                  Tôi xác nhận giá / ưu đãi đúng và có thể sử dụng
                </label>
              </div>
            </details>
            <section
              className={`${panel === "ai" ? "block" : "hidden"} order-3 space-y-3 rounded-xl border border-stone-200 bg-white p-4 lg:col-start-2 lg:row-start-2 lg:max-h-[calc(100vh-285px)] lg:overflow-y-auto`}
            >
              <h2 className="font-medium">Trợ lý thiết kế</h2>
              <textarea
                className={field}
                rows={2}
                maxLength={2000}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  request.current = null;
                }}
                placeholder="Ví dụ: đưa sản phẩm sang phải, giảm cỡ tiêu đề, đổi giá thành 299.000đ"
                aria-label="Yêu cầu AI"
              />
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["ANALYZE", "Phân tích ảnh"],
                    ["LAYOUT", "Gợi ý bố cục"],
                    ["EDIT", "Đề xuất chỉnh sửa"],
                    ["GENERATE_BACKGROUND", "Tạo nền"],
                    ["REVIEW", "AI kiểm tra thiết kế"],
                  ] as const
                ).map(([action, label]) => {
                  const allowed =
                    action === "GENERATE_BACKGROUND"
                      ? capabilities.data?.configured
                      : action === "ANALYZE" || action === "REVIEW"
                        ? capabilities.data?.vision.available
                        : capabilities.data?.text.available;
                  return (
                    <button
                      key={action}
                      className={button}
                      disabled={
                        busy ||
                        aiRunning ||
                        !allowed ||
                        (action === "ANALYZE" && !sourceAssetId) ||
                        (action === "EDIT" && prompt.trim().length < 5)
                      }
                      onClick={() => void start(action)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              {!capabilities.data?.text.available && (
                <p className="text-xs text-stone-600">
                  Trợ lý chữ chưa được bật. Bạn vẫn thiết kế thủ công được.
                </p>
              )}
              {!capabilities.data?.vision.available && (
                <p className="text-xs text-stone-600">
                  Phân tích ảnh chưa được bật cho môi trường này.
                </p>
              )}
              {activeJob && (
                <div
                  aria-live="polite"
                  className="rounded bg-stone-50 p-3 text-sm"
                >
                  {polling.isError ? (
                    <span>
                      Không tải được trạng thái.{" "}
                      <button
                        className={button}
                        onClick={() => void polling.refetch()}
                      >
                        Kiểm tra lại, không gửi request AI mới
                      </button>
                    </span>
                  ) : (
                    states[polling.data?.status ?? "QUEUED"]
                  )}
                  {polling.data?.errorCode && (
                    <p>
                      Mã lỗi: {polling.data.errorCode}. Không tự gọi lại; kiểm
                      tra CKey trước khi tạo tác vụ khác.
                    </p>
                  )}
                </div>
              )}
              {result?.status === "SUCCEEDED" && proposal && (
                <div className="space-y-3">
                  <p>{proposal.proposal?.summaryVi ?? proposal.summaryVi}</p>
                  {proposal.findings?.map((f, i) => (
                    <p key={i} className="text-sm">
                      {f.layer ?? f.category}: {f.message ?? f.observation}{" "}
                      {f.recommendation}
                    </p>
                  ))}
                  {proposal.previewDocument && (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Preview document={doc} />
                        <Preview document={proposal.previewDocument} />
                      </div>
                      <p className="text-sm">
                        {proposal.proposal?.operations.length} thay đổi được đề
                        xuất.
                      </p>
                      {proposal.proposal?.warningsVi.map((w, i) => (
                        <p key={i} className="text-amber-800">
                          {w}
                        </p>
                      ))}
                      <p className="text-xs">
                        Nền đề xuất:{" "}
                        {proposal.proposal?.backgroundPrompt || "Không đổi nền"}
                        . Áp dụng không gọi model ảnh.
                      </p>
                      <button
                        className={primary}
                        disabled={
                          busy ||
                          dirty ||
                          result.designVersion !== saved?.version
                        }
                        onClick={() =>
                          void run(async () => {
                            if (!saved) return;
                            open(
                              await api.studioWorkspaceControllerApply(
                                saved.id,
                                {
                                  expectedVersion: saved.version,
                                  jobId: result.id,
                                },
                              ),
                            );
                            toast.success("Đã áp dụng đề xuất");
                          })
                        }
                      >
                        Áp dụng
                      </button>
                      <button
                        className={button}
                        onClick={() => setResult(undefined)}
                      >
                        Hủy đề xuất
                      </button>
                      {dirty && (
                        <p>
                          Thiết kế đã chỉnh thêm. Lưu và tạo đề xuất mới; không
                          áp dụng kết quả cũ.
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}
              {result?.status === "SUCCEEDED" && result.resultAssetId && (
                <div className="max-w-sm">
                  <ImageAsset id={result.resultAssetId} />
                  <button
                    className={button}
                    disabled={busy || result.designVersion !== saved?.version}
                    onClick={() => {
                      const n = structuredClone(doc);
                      n.background.assetId = result.resultAssetId;
                      edit(n);
                      setResult(undefined);
                    }}
                  >
                    Dùng làm nền (không thay lớp sản phẩm)
                  </button>
                </div>
              )}
            </section>
          </div>
          {showHistory && saved && (
            <section className="rounded border border-line bg-white p-4">
              <h2>Lịch sử bất biến</h2>
              {revisions.isError ? (
                <p>Không tải được lịch sử</p>
              ) : revisions.isPending ? (
                <p>Đang tải…</p>
              ) : (
                <>
                  {revisions.data.items.map((r) => (
                    <div
                      key={r.version}
                      className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2"
                    >
                      <span>
                        v{r.version} · {r.source} ·{" "}
                        {new Date(r.createdAt).toLocaleString("vi-VN")}
                      </span>
                      <button
                        className={button}
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            if (!(await confirmDiscard())) return;
                            open(
                              await api.studioWorkspaceControllerRestore(
                                saved.id,
                                {
                                  expectedVersion: saved.version,
                                  revisionVersion: r.version,
                                },
                              ),
                            );
                            toast.success("Đã khôi phục thành phiên bản mới");
                          })
                        }
                      >
                        Khôi phục
                      </button>
                    </div>
                  ))}
                  <Pager
                    page={revisionPage}
                    total={revisions.data.total}
                    change={setRevisionPage}
                  />
                </>
              )}
            </section>
          )}
        </fieldset>
      )}
      {tab === "brand" && (
        <section className="max-w-xl space-y-4 rounded border border-line bg-white p-5">
          <h2 className="font-medium">Nhận diện shop</h2>
          <p className="text-sm">
            Cập nhật ở đây không tự đổi thiết kế đã lưu.
          </p>
          {brandQuery.isError && (
            <p className="text-red-700">
              Không đọc được nhận diện shop.{" "}
              <button onClick={() => void brandQuery.refetch()}>Tải lại</button>
            </p>
          )}
          {brand.logoAssetId && <ImageAsset id={brand.logoAssetId} />}
          <label className="block">
            Logo
            <input
              disabled={busy}
              className="block w-full text-sm"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f)
                  void run(async () => {
                    const a = await upload(f, "LOGO");
                    setBrand({ ...brand, logoAssetId: a.id });
                  });
              }}
            />
          </label>
          <button
            className={button}
            onClick={() => setBrand({ ...brand, logoAssetId: null })}
          >
            Bỏ logo khỏi nhận diện
          </button>
          <div className="flex gap-4">
            {brand.colors.map((c, i) => (
              <label key={i} className="text-sm">
                Màu {i + 1}
                <input
                  className="block"
                  type="color"
                  value={c}
                  onChange={(e) => {
                    const colors = [...brand.colors] as [
                      string,
                      string,
                      string,
                    ];
                    colors[i] = e.target.value;
                    setBrand({ ...brand, colors });
                  }}
                />
              </label>
            ))}
          </div>
          <select
            aria-label="Font nhận diện"
            className={field}
            value={brand.font}
            onChange={(e) =>
              setBrand({
                ...brand,
                font: e.target.value as StudioBrandDto["font"],
              })
            }
          >
            <option>Be Vietnam Pro</option>
            <option>Cormorant Garamond</option>
          </select>
          <button
            className={primary}
            disabled={busy || brandQuery.isError}
            onClick={() =>
              void run(async () => {
                await api.studioWorkspaceControllerSaveBrand(brand);
                toast.success("Đã lưu nhận diện shop");
                void brandQuery.refetch();
              })
            }
          >
            Lưu nhận diện
          </button>
        </section>
      )}
      {tab === "library" && (
        <section className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["designs", "Thiết kế"],
                ["templates", "Mẫu riêng"],
                ["assets", "Ảnh và bản xuất"],
                ["jobs", "Tác vụ AI"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                className={library === key ? primary : button}
                onClick={() => {
                  setLibrary(key);
                  setPage(1);
                }}
              >
                {label}
              </button>
            ))}
            <button
              className={button}
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const d = await save();
                  await api.studioWorkspaceControllerTemplate({
                    designId: d.id,
                    expectedVersion: d.version,
                    name: name.slice(0, 110) + " · mẫu",
                  });
                  toast.success("Đã lưu mẫu, bỏ sản phẩm và giá cũ");
                  void cache.invalidateQueries({
                    queryKey: ["studio-templates"],
                  });
                })
              }
            >
              Lưu thiết kế hiện tại thành mẫu
            </button>
          </div>
          {(library === "designs"
            ? designs
            : library === "templates"
              ? templates
              : library === "assets"
                ? assets
                : jobs
          ).isPending && <p>Đang tải thư viện…</p>}
          {(library === "designs"
            ? designs
            : library === "templates"
              ? templates
              : library === "assets"
                ? assets
                : jobs
          ).isError && (
            <p role="alert" className="text-red-700">
              Không tải được thư viện.{" "}
              <button
                className={button}
                onClick={() =>
                  void cache.invalidateQueries({
                    queryKey: [`studio-${library}`],
                  })
                }
              >
                Tải lại
              </button>
            </p>
          )}
          {library === "designs" && designs.data && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {designs.data.items.map((d) => (
                  <article
                    key={d.id}
                    className="space-y-2 rounded border border-line bg-white p-3"
                  >
                    <Preview document={d.document} />
                    <p>
                      {d.name} · v{d.version}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className={button}
                        onClick={() =>
                          void run(async () => {
                            if (await confirmDiscard()) open(d);
                          })
                        }
                      >
                        Mở
                      </button>
                      <button
                        className={button}
                        onClick={() => {
                          setComparison(d);
                          setTab("design");
                        }}
                      >
                        So sánh
                      </button>
                      <button
                        className={button}
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            if (
                              !(await ask(
                                "Xóa mềm thiết kế? Lịch sử vẫn được giữ.",
                              ))
                            )
                              return;
                            await api.studioWorkspaceControllerDelete(d.id);
                            void designs.refetch();
                          })
                        }
                      >
                        Xóa
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              {!designs.data.total && (
                <p>Chưa có thiết kế. Tạo và lưu nháp để bắt đầu.</p>
              )}
              <Pager page={page} total={designs.data.total} change={setPage} />
            </>
          )}
          {library === "templates" && templates.data && (
            <>
              <p className="text-sm">
                Chọn sản phẩm mới ở khu vực Thiết kế trước khi dùng mẫu. Mẫu
                không giữ ảnh sản phẩm và giá cũ.
              </p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {templates.data.items.map((t) => (
                  <article
                    key={t.id}
                    className="space-y-2 rounded border border-line bg-white p-3"
                  >
                    <Preview document={t.document} />
                    <p>{t.name}</p>
                    <button
                      className={button}
                      disabled={busy || !productId}
                      onClick={() =>
                        void run(async () => {
                          if (!(await confirmDiscard())) return;
                          const d =
                            await api.studioWorkspaceControllerInstantiate(
                              t.id,
                              {
                                name: t.name.slice(0, 110) + " · mới",
                                productId,
                              },
                            );
                          open(d);
                        })
                      }
                    >
                      Dùng với sản phẩm đã chọn
                    </button>
                    <button
                      className={button}
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await api.studioWorkspaceControllerDeleteTemplate(
                            t.id,
                          );
                          void templates.refetch();
                        })
                      }
                    >
                      Xóa mẫu
                    </button>
                  </article>
                ))}
              </div>
              {!templates.data.total && <p>Chưa có mẫu riêng.</p>}
              <Pager
                page={page}
                total={templates.data.total}
                change={setPage}
              />
            </>
          )}
          {library === "assets" && assets.data && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {assets.data.items.map((a) => (
                  <article
                    key={a.id}
                    className="space-y-2 rounded border border-line bg-white p-3"
                  >
                    <ImageAsset id={a.id} />
                    <p className="text-xs">
                      {a.kind} · {a.width} × {a.height} ·{" "}
                      {new Date(a.createdAt).toLocaleString("vi-VN")}
                      {a.designVersion ? ` · v${a.designVersion}` : ""}
                    </p>
                    {["GENERATED", "SOURCE"].includes(a.kind) && (
                      <button
                        className={button}
                        onClick={() => {
                          const n = structuredClone(doc);
                          n.background.assetId = a.id;
                          edit(n);
                          setTab("design");
                        }}
                      >
                        Dùng làm nền
                      </button>
                    )}
                    <button
                      className={button}
                      onClick={() =>
                        void run(async () => {
                          const blob = (
                            await axios.get<Blob>(
                              `/seller/studio/assets/${a.id}/file`,
                              { responseType: "blob" },
                            )
                          ).data;
                          prepareDownload(
                            blob,
                            `studio-${a.id}.${a.mime === "image/png" ? "png" : "webp"}`,
                          );
                        })
                      }
                    >
                      Tải xuống
                    </button>
                    <button
                      className={button}
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await api.studioControllerDelete(a.id);
                          void assets.refetch();
                        })
                      }
                    >
                      Xóa
                    </button>
                  </article>
                ))}
              </div>
              {!assets.data.total && (
                <p>
                  Chưa có ảnh. Ảnh cũ được giữ như tài sản, không giả lập các
                  lớp đã gộp.
                </p>
              )}
              <Pager page={page} total={assets.data.total} change={setPage} />
            </>
          )}
          {library === "jobs" && jobs.data && (
            <>
              <div className="space-y-2">
                {jobs.data.items.map((j) => (
                  <article
                    key={j.id}
                    className="rounded border border-line bg-white p-3"
                  >
                    <p>
                      {j.action} · {states[j.status]} ·{" "}
                      {new Date(j.createdAt).toLocaleString("vi-VN")}
                    </p>
                    <p className="text-sm">{j.prompt}</p>
                    {j.errorCode && (
                      <p className="text-red-700">{j.errorCode}</p>
                    )}
                    <button
                      className={button}
                      onClick={() => {
                        setActiveJob(j.id);
                        setResult(j);
                        setTab("design");
                      }}
                    >
                      Xem kết quả
                    </button>
                  </article>
                ))}
              </div>
              {!jobs.data.total && <p>Chưa có tác vụ AI.</p>}
              <Pager page={page} total={jobs.data.total} change={setPage} />
            </>
          )}
        </section>
      )}
    </div>
  );
}
