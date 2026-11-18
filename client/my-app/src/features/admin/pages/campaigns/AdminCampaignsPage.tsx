import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  adminCampaignControllerList,
  type AdminCampaignControllerListParams
} from "@/api/hooks";
import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/SelectField";
import { AdminCampaignForm } from "@/features/admin/components/campaigns/AdminCampaignForm";
import {
  campaignSlugs,
  campaignStatuses,
  dateLabel
} from "@/features/admin/utils/campaign";
import { rootKey } from "@/features/admin/constants/campaignQuery";
import { ErrorPanel } from "@/features/admin/components/campaigns/CampaignRules";
import { CampaignDetails } from "@/features/admin/components/campaigns/CampaignDetails";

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
