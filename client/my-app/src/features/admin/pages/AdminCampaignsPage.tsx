import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  adminCampaignControllerList,
  adminCampaignControllerDetail,
  adminCampaignControllerRegistrations,
  adminCampaignControllerPublish,
  adminCampaignControllerCancel,
  adminCampaignControllerReview,
  type AdminCampaignControllerListParams,
  type AdminCampaignControllerRegistrationsParams,
  type AdminCampaignControllerRegistrations200Item,
} from "../../../api/hooks";
import { errorMessage } from "../../auth/lib/AuthContext";
import { Button } from "../../../shared/ui/Button";
import { Field } from "../../../shared/ui/Field";
import { SelectField } from "../../../shared/ui/SelectField";
import { AdminCampaignForm } from "./AdminCampaignForm";
import {
  campaignSlugs,
  campaignStatuses,
  registrationStatuses,
  dateLabel,
  money,
  type Campaign,
} from "./campaign-utils";

const rootKey = ["admin-campaigns"];
type Registration = AdminCampaignControllerRegistrations200Item;

export function AdminCampaignsPage() {
  const [params, setParams] = useSearchParams();
  const selectedId = Number(params.get("campaign")) || null;
  const [status, setStatus] =
    useState<AdminCampaignControllerListParams["status"]>();
  const [slug, setSlug] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: [...rootKey, "list", status, slug, page],
    queryFn: async () =>
      (
        await adminCampaignControllerList({
          status,
          slug: slug || undefined,
          page,
          limit: 10,
        })
      ).data,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: rootKey });
  const select = (id: number | null) => {
    setCreating(false);
    setParams(id ? { campaign: String(id) } : {});
  };
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Chiến dịch sàn</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Lên lịch sự kiện và duyệt sản phẩm đăng ký từ các shop.
          </p>
        </div>
        <Button
          onClick={() => {
            select(null);
            setCreating(true);
          }}
        >
          Tạo chiến dịch
        </Button>
      </header>
      {creating ? (
        <AdminCampaignForm
          hasRegistrations={false}
          onClose={() => setCreating(false)}
          onSaved={(id) => {
            toast.success("Đã lưu bản nháp");
            void refresh();
            select(id);
          }}
        />
      ) : selectedId ? (
        <CampaignDetails
          key={selectedId}
          id={selectedId}
          onClose={() => select(null)}
        />
      ) : (
        <>
          <div className="grid items-end gap-3 rounded-xl bg-white p-4 sm:grid-cols-[1fr_1fr_auto]">
            <SelectField
              label="Trạng thái chiến dịch"
              value={status ?? ""}
              onChange={(e) => {
                setStatus(
                  e.target.value
                    ? (e.target
                        .value as AdminCampaignControllerListParams["status"])
                    : undefined,
                );
                setPage(1);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(campaignStatuses).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Trang sự kiện"
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả trang</option>
              {campaignSlugs.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </SelectField>
            <Button
              variant="ghost"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
            >
              Làm mới
            </Button>
          </div>
          {query.isPending ? (
            <p role="status">Đang tải chiến dịch…</p>
          ) : query.isError ? (
            <ErrorPanel
              error={query.error}
              retry={() => void query.refetch()}
            />
          ) : (
            <section className="rounded-xl bg-white p-4">
              <p className="mb-3 text-sm text-ink-soft">
                {query.data.total} chiến dịch
              </p>
              {!query.data.items.length ? (
                <p className="py-8 text-center text-ink-soft">
                  Chưa có chiến dịch phù hợp.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="tbl min-w-[650px]">
                    <thead>
                      <tr>
                        <th>Chiến dịch</th>
                        <th>Trạng thái</th>
                        <th>Lịch chạy (giờ VN)</th>
                        <th>Đăng ký đang xử lý / đã duyệt</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {query.data.items.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <strong>{c.name}</strong>
                            <div className="text-xs text-ink-soft">
                              #{c.id} · /events/{c.slug}
                            </div>
                          </td>
                          <td>{campaignStatuses[c.status]}</td>
                          <td>
                            {dateLabel(c.startAt)}
                            <br />
                            {dateLabel(c.endAt)}
                          </td>
                          <td>{c._count?.registrations ?? "—"}</td>
                          <td>
                            <Button
                              variant="ghost"
                              onClick={() => select(c.id)}
                            >
                              Chi tiết #{c.id}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="mt-4 flex items-center justify-end gap-3">
                <Button
                  variant="ghost"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Trang trước
                </Button>
                <span className="text-sm">
                  Trang {page}/{Math.max(1, Math.ceil(query.data.total / 10))}
                </span>
                <Button
                  variant="ghost"
                  disabled={page * 10 >= query.data.total}
                  onClick={() => setPage(page + 1)}
                >
                  Trang sau
                </Button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function CampaignDetails({ id, onClose }: { id: number; onClose: () => void }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<"publish" | "cancel" | null>(null);
  const [reason, setReason] = useState("");
  const [filter, setFilter] =
    useState<AdminCampaignControllerRegistrationsParams["status"]>();
  const [reviewing, setReviewing] = useState<{
    reg: Registration;
    decision: "APPROVE" | "REJECT";
  } | null>(null);
  const [note, setNote] = useState("");
  const query = useQuery({
    queryKey: [...rootKey, "detail", id],
    queryFn: async () => (await adminCampaignControllerDetail(id)).data,
  });
  // Keep the unfiltered list so completed/withdrawn registrations also lock the schedule.
  const regs = useQuery({
    queryKey: [...rootKey, "registrations", id],
    queryFn: async () => (await adminCampaignControllerRegistrations(id)).data,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: rootKey });
  const change = useMutation({
    mutationFn: (action: "publish" | "cancel") =>
      action === "publish"
        ? adminCampaignControllerPublish(id)
        : adminCampaignControllerCancel(id, { reason: reason.trim() }),
    onSuccess: () => {
      toast.success(
        confirm === "publish" ? "Đã công bố chiến dịch" : "Đã hủy chiến dịch",
      );
      setConfirm(null);
      setReason("");
      void refresh();
    },
    onError: () => {
      void refresh();
    },
  });
  const review = useMutation({
    mutationFn: ({
      reg,
      decision,
    }: {
      reg: Registration;
      decision: "APPROVE" | "REJECT";
    }) =>
      adminCampaignControllerReview(reg.id, {
        decision,
        note: note.trim() || null,
      }),
    onSuccess: () => {
      toast.success("Đã lưu quyết định");
      setReviewing(null);
      setNote("");
      void refresh();
    },
    onError: () => {
      void refresh();
    },
  });
  if (query.isPending) return <p role="status">Đang tải chi tiết…</p>;
  if (query.isError)
    return (
      <>
        <Button variant="ghost" onClick={onClose}>
          Về danh sách
        </Button>
        <ErrorPanel error={query.error} retry={() => void query.refetch()} />
      </>
    );
  const c = query.data;
  const hasRegistrations = !regs.isSuccess || regs.data.length > 0;
  const filtered =
    regs.data?.filter((r) => !filter || r.status === filter) ?? [];
  const cannotApprove = !["UPCOMING", "RUNNING"].includes(c.status);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" onClick={onClose}>
          Về danh sách
        </Button>
        <Button
          variant="ghost"
          onClick={() => void refresh()}
          disabled={query.isFetching || regs.isFetching}
        >
          Làm mới chi tiết
        </Button>
      </div>
      <section className="space-y-4 rounded-xl border border-line bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">{c.name}</h2>
            <p className="mt-1 text-sm text-ink-soft">
              #{id} · {campaignStatuses[c.status]} ·{" "}
              <Link className="underline" to={`/events/${c.slug}`}>
                /events/{c.slug}
              </Link>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="soft"
              disabled={change.isPending || review.isPending}
              onClick={() => {
                setEditing(!editing);
                setConfirm(null);
              }}
            >
              Sửa chiến dịch
            </Button>
            {c.status === "DRAFT" && (
              <Button
                disabled={change.isPending || editing}
                onClick={() => {
                  change.reset();
                  setConfirm("publish");
                }}
              >
                Công bố
              </Button>
            )}
            {!["ENDED", "CANCELLED"].includes(c.status) && (
              <Button
                variant="ghost"
                disabled={change.isPending || editing}
                onClick={() => {
                  change.reset();
                  setReason("");
                  setConfirm("cancel");
                }}
              >
                Hủy chiến dịch
              </Button>
            )}
          </div>
        </div>
        {c.description && (
          <p className="whitespace-pre-wrap text-sm">{c.description}</p>
        )}
        <div className="grid gap-3 rounded-lg bg-paper-emit p-4 text-sm sm:grid-cols-2">
          <div>
            <strong>Nhận đăng ký</strong>
            <p>
              {dateLabel(c.registerStartAt)} → {dateLabel(c.registerEndAt)}
            </p>
          </div>
          <div>
            <strong>Diễn ra · giờ VN</strong>
            <p>
              {dateLabel(c.startAt)} → {dateLabel(c.endAt)}
            </p>
          </div>
        </div>
        <CampaignRules campaign={c} />
        <ul className="space-y-1 text-sm">
          {c.slots.map((s, i) => (
            <li key={s.id}>
              <strong>{s.label || `Khung ${i + 1}`}</strong>:{" "}
              {dateLabel(s.startAt)} → {dateLabel(s.endAt)}
            </li>
          ))}
        </ul>
        {c.cancelReason && (
          <p className="rounded-lg bg-red-50 p-3 text-sm">
            Lý do hủy: {c.cancelReason}
          </p>
        )}
        {confirm && (
          <form
            className="space-y-3 rounded-lg border border-amber-300 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!change.isPending) change.mutate(confirm);
            }}
          >
            <h3 className="font-semibold">
              {confirm === "publish"
                ? "Công bố để các shop thấy và đăng ký?"
                : "Hủy chiến dịch và dừng giá ưu đãi liên quan?"}
            </h3>
            {confirm === "cancel" && (
              <Field
                label="Lý do hủy"
                required
                minLength={3}
                maxLength={300}
                value={reason}
                disabled={change.isPending}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
            {change.isError && (
              <p role="alert" className="text-sm text-error">
                {errorMessage(change.error)}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={change.isPending}
                onClick={() => setConfirm(null)}
              >
                Quay lại
              </Button>
              <Button type="submit" loading={change.isPending}>
                {confirm === "publish" ? "Xác nhận công bố" : "Xác nhận hủy"}
              </Button>
            </div>
          </form>
        )}
      </section>
      {editing && (
        <AdminCampaignForm
          campaign={c}
          hasRegistrations={hasRegistrations}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            toast.success("Đã cập nhật chiến dịch");
            void refresh();
          }}
        />
      )}
      <section className="space-y-4 rounded-xl border border-line bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Đăng ký SKU</h2>
            {regs.isSuccess && (
              <p className="mt-1 text-sm text-ink-soft">
                {regs.data.length} đăng ký ·{" "}
                {new Set(regs.data.map((r) => r.sellerId)).size} shop ·{" "}
                {regs.data.filter((r) => r.status === "PENDING").length} chờ
                duyệt
              </p>
            )}
          </div>
          <SelectField
            label="Lọc đăng ký"
            value={filter ?? ""}
            onChange={(e) =>
              setFilter(
                e.target.value
                  ? (e.target
                      .value as AdminCampaignControllerRegistrationsParams["status"])
                  : undefined,
              )
            }
          >
            <option value="">Tất cả</option>
            {Object.entries(registrationStatuses).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </SelectField>
        </div>
        {regs.isPending ? (
          <p role="status">Đang tải đăng ký…</p>
        ) : regs.isError ? (
          <ErrorPanel error={regs.error} retry={() => void regs.refetch()} />
        ) : !filtered.length ? (
          <p className="py-6 text-center text-ink-soft">
            Chưa có đăng ký phù hợp.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl min-w-[800px]">
              <thead>
                <tr>
                  <th>Shop / Sản phẩm</th>
                  <th>Khung giờ</th>
                  <th>Giá đăng ký</th>
                  <th>Suất / Tồn hiện tại</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link className="underline" to={`/shop/${r.sellerId}`}>
                        Shop #{r.sellerId}
                      </Link>
                      <div>
                        {r.sku.product.translations[0]?.name ||
                          `Sản phẩm #${r.productId}`}
                      </div>
                      <div className="text-xs text-ink-soft">
                        SKU #{r.skuId} · {r.sku.value}
                      </div>
                    </td>
                    <td>
                      {r.slot.label || `Khung #${r.slotId}`}
                      <div className="text-xs text-ink-soft">
                        {dateLabel(r.slot.startAt)}
                        <br />
                        {dateLabel(r.slot.endAt)}
                      </div>
                    </td>
                    <td>
                      <span className="text-ink-soft">
                        {money(r.originalPrice)}
                      </span>{" "}
                      → <strong>{money(r.campaignPrice)}</strong>
                      <div className="text-xs">
                        Giảm{" "}
                        {r.originalPrice > 0
                          ? Math.floor(
                              (1 - r.campaignPrice / r.originalPrice) * 100,
                            )
                          : 0}
                        %
                      </div>
                      {r.sku.price !== r.originalPrice && (
                        <div className="text-xs text-amber-700">
                          Giá hiện tại: {money(r.sku.price)}
                        </div>
                      )}
                    </td>
                    <td>
                      {r.quota} suất / {r.sku.stock} tồn
                    </td>
                    <td>
                      {registrationStatuses[r.status]}
                      {r.reviewNote && (
                        <p className="max-w-52 whitespace-normal text-xs text-ink-soft">
                          {r.reviewNote}
                        </p>
                      )}
                      {r.reviewedAt && (
                        <p className="text-xs text-ink-soft">
                          {dateLabel(r.reviewedAt)}
                        </p>
                      )}
                    </td>
                    <td>
                      {r.status === "PENDING" && (
                        <div className="flex flex-col gap-2">
                          <Button
                            variant="soft"
                            disabled={
                              cannotApprove ||
                              review.isPending ||
                              change.isPending
                            }
                            onClick={() => {
                              review.reset();
                              setNote("");
                              setReviewing({ reg: r, decision: "APPROVE" });
                            }}
                          >
                            Duyệt #{r.id}
                          </Button>
                          <Button
                            variant="ghost"
                            disabled={review.isPending || change.isPending}
                            onClick={() => {
                              review.reset();
                              setNote("");
                              setReviewing({ reg: r, decision: "REJECT" });
                            }}
                          >
                            Từ chối #{r.id}
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {reviewing && (
          <form
            className="space-y-3 rounded-lg border border-accent p-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!review.isPending) review.mutate(reviewing);
            }}
          >
            <h3 className="font-semibold">
              {reviewing.decision === "APPROVE" ? "Duyệt" : "Từ chối"} đăng ký #
              {reviewing.reg.id} · SKU #{reviewing.reg.skuId}
            </h3>
            <p className="text-sm">
              {money(reviewing.reg.campaignPrice)} · {reviewing.reg.quota} suất.
              Hệ thống kiểm lại điều kiện khi duyệt.
            </p>
            <Field
              label={
                reviewing.decision === "REJECT"
                  ? "Lý do từ chối"
                  : "Ghi chú duyệt (không bắt buộc)"
              }
              required={reviewing.decision === "REJECT"}
              maxLength={300}
              value={note}
              disabled={review.isPending}
              onChange={(e) => setNote(e.target.value)}
            />
            {review.isError && (
              <p role="alert" className="text-sm text-error">
                {errorMessage(review.error)}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={review.isPending}
                onClick={() => setReviewing(null)}
              >
                Đóng quyết định
              </Button>
              <Button type="submit" loading={review.isPending}>
                Xác nhận{" "}
                {reviewing.decision === "APPROVE" ? "duyệt" : "từ chối"}
              </Button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

function CampaignRules({ campaign: c }: { campaign: Campaign }) {
  return (
    <p className="text-sm leading-relaxed">
      Giảm tối thiểu <strong>{c.minDiscountPercent}%</strong> · Giá tối đa{" "}
      <strong>
        {c.maxPrice == null ? "không giới hạn" : money(c.maxPrice)}
      </strong>{" "}
      · {c.maxSkusPerShop} SKU/shop · {c.maxQuotaPerSku} suất/SKU ·{" "}
      {c.perUserLimit} suất/người.
      <br />
      Danh mục:{" "}
      {c.categoryIds.length
        ? c.categoryIds.map((id) => `#${id}`).join(", ")
        : "Tất cả"}
      .
    </p>
  );
}

function ErrorPanel({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div
      role="alert"
      className="space-y-3 rounded-lg border border-red-200 bg-white p-4"
    >
      <p className="text-sm text-error">{errorMessage(error)}</p>
      <Button variant="ghost" onClick={retry}>
        Thử tải lại
      </Button>
    </div>
  );
}
