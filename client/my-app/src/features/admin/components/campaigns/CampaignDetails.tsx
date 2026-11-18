import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  adminCampaignControllerDetail,
  adminCampaignControllerRegistrations,
  adminCampaignControllerPublish,
  adminCampaignControllerCancel,
  adminCampaignControllerReview,
  type AdminCampaignControllerRegistrationsParams
} from '@/api/hooks';
import { errorMessage } from '@/features/auth/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { SelectField } from '@/components/ui/SelectField';
import { AdminCampaignForm } from '@/features/admin/components/campaigns/AdminCampaignForm';
import {
  campaignStatuses,
  registrationStatuses,
  dateLabel,
  money
} from '@/features/admin/utils/campaign';
import { rootKey, type Registration } from '@/features/admin/constants/campaignQuery';
import { CampaignRules, ErrorPanel } from '@/features/admin/components/campaigns/CampaignRules';

export function CampaignDetails({ id, onClose }: { id: number; onClose: () => void }) {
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
        <div className="grid gap-3 rounded-lg bg-paper-emit p-4 text-sm sm:grid-cols-2">
          <div>
            <strong>Nhận đăng ký</strong>
            <p>
              đến {dateLabel(c.registerEndAt)}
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
                        {r.sku.product.name ||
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
