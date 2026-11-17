import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  adminCampaignControllerCreate,
  adminCampaignControllerUpdate,
  useCategoryControllerFindAll,
} from "../../../api/hooks";
import { errorMessage } from "../../auth/lib/AuthContext";
import { Button } from "../../../shared/ui/Button";
import { Field } from "../../../shared/ui/Field";
import { SelectField } from "../../../shared/ui/SelectField";
import { pickName } from "../../../shared/lib/format";
import {
  campaignSlugs,
  isoDate,
  localDate,
  type Campaign,
  type CampaignInput,
} from "./campaign-utils";

export function AdminCampaignForm({
  campaign,
  hasRegistrations,
  onSaved,
  onClose,
}: {
  campaign?: Campaign;
  hasRegistrations: boolean;
  onSaved: (id: number) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(campaign?.name ?? "");
  const [slug, setSlug] = useState<CampaignInput["slug"]>(
    (campaign?.slug as CampaignInput["slug"]) ?? "flash-sale",
  );
  const [description, setDescription] = useState(campaign?.description ?? "");
  const [bannerUrl, setBannerUrl] = useState(campaign?.bannerUrl ?? "");
  const [times, setTimes] = useState({
    registerStartAt: campaign ? localDate(campaign.registerStartAt) : "",
    registerEndAt: campaign ? localDate(campaign.registerEndAt) : "",
    startAt: campaign ? localDate(campaign.startAt) : "",
    endAt: campaign ? localDate(campaign.endAt) : "",
  });
  const [slots, setSlots] = useState(
    campaign?.slots.map((s) => ({
      label: s.label ?? "",
      startAt: localDate(s.startAt),
      endAt: localDate(s.endAt),
    })) ?? [{ label: "", startAt: "", endAt: "" }],
  );
  const [minDiscount, setMinDiscount] = useState(
    String(campaign?.minDiscountPercent ?? 10),
  );
  const [maxPrice, setMaxPrice] = useState(
    campaign?.maxPrice?.toString() ?? "",
  );
  const [maxSkus, setMaxSkus] = useState(
    String(campaign?.maxSkusPerShop ?? 20),
  );
  const [maxQuota, setMaxQuota] = useState(
    String(campaign?.maxQuotaPerSku ?? 100),
  );
  const [perUser, setPerUser] = useState(String(campaign?.perUserLimit ?? 3));
  const [categoryIds, setCategoryIds] = useState<number[]>(
    campaign?.categoryIds ?? [],
  );
  const categories = useCategoryControllerFindAll({
    query: { select: (r) => r.data },
  });
  const textOnly =
    !!campaign && !["DRAFT", "UPCOMING"].includes(campaign.status);
  const scheduleLocked = textOnly || hasRegistrations;
  const save = useMutation({
    mutationFn: async () => {
      const text = {
        name: name.trim(),
        description: description.trim() || null,
        bannerUrl: bannerUrl.trim() || null,
      };
      if (campaign && textOnly)
        return (await adminCampaignControllerUpdate(campaign.id, text)).data;
      const rules = {
        ...text,
        slug,
        registerStartAt: isoDate(times.registerStartAt),
        registerEndAt: isoDate(times.registerEndAt),
        minDiscountPercent: Number(minDiscount),
        maxPrice: maxPrice ? Number(maxPrice) : null,
        categoryIds,
        maxSkusPerShop: Number(maxSkus),
        maxQuotaPerSku: Number(maxQuota),
        perUserLimit: Number(perUser),
      };
      // Do not send unchanged slots: the shared service forbids rewriting slots once any registration exists.
      if (campaign && scheduleLocked)
        return (await adminCampaignControllerUpdate(campaign.id, rules)).data;
      const input: CampaignInput = {
        ...rules,
        startAt: isoDate(times.startAt),
        endAt: isoDate(times.endAt),
        slots: slots.map((s) => ({
          label: s.label.trim() || null,
          startAt: isoDate(s.startAt),
          endAt: isoDate(s.endAt),
        })),
      };
      return (
        await (campaign
          ? adminCampaignControllerUpdate(campaign.id, input)
          : adminCampaignControllerCreate(input))
      ).data;
    },
    onSuccess: (saved) => onSaved(saved.id),
  });
  return (
    <form
      className="space-y-5 rounded-xl border border-line bg-white p-4 sm:p-6"
      aria-label={campaign ? "Sửa chiến dịch" : "Tạo chiến dịch"}
      onSubmit={(e) => {
        e.preventDefault();
        if (!save.isPending) save.mutate();
      }}
    >
      <h2 className="text-xl font-semibold">
        {campaign ? `Sửa chiến dịch #${campaign.id}` : "Tạo chiến dịch sàn"}
      </h2>
      <fieldset disabled={save.isPending} className="min-w-0 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Tên chiến dịch"
            required
            minLength={3}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <SelectField
            label="Trang sự kiện"
            value={slug}
            disabled={textOnly}
            onChange={(e) => setSlug(e.target.value as CampaignInput["slug"])}
          >
            {campaignSlugs.map((s) => (
              <option key={s} value={s}>
                /events/{s}
              </option>
            ))}
          </SelectField>
        </div>
        <label className="field-label block">
          Mô tả
          <textarea
            className="input mt-2 min-h-24 w-full"
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <Field
          label="URL banner (không bắt buộc)"
          type="url"
          maxLength={500}
          value={bannerUrl}
          onChange={(e) => setBannerUrl(e.target.value)}
        />
        {textOnly && (
          <p className="text-sm text-ink-soft">
            Chiến dịch đã chạy, kết thúc hoặc hủy: chỉ sửa tên, mô tả và banner.
          </p>
        )}
        <fieldset disabled={textOnly} className="min-w-0 space-y-4">
          <h3 className="font-semibold">
            Lịch đăng ký và diễn ra · giờ Việt Nam (UTC+7)
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["registerStartAt", "Mở đăng ký"],
                ["registerEndAt", "Đóng đăng ký"],
                ["startAt", "Bắt đầu chiến dịch"],
                ["endAt", "Kết thúc chiến dịch"],
              ] as const
            ).map(([key, label]) => (
              <Field
                key={key}
                label={label}
                type="datetime-local"
                required
                disabled={
                  scheduleLocked && (key === "startAt" || key === "endAt")
                }
                value={times[key]}
                onChange={(e) => setTimes({ ...times, [key]: e.target.value })}
              />
            ))}
          </div>
          {hasRegistrations && (
            <p className="text-sm text-ink-soft">
              Đã có đăng ký: không thay đổi thời gian chạy hoặc khung giờ.
            </p>
          )}
          <fieldset disabled={scheduleLocked} className="min-w-0 space-y-3">
            <legend className="mb-3 font-semibold">
              Khung giờ ({slots.length}/24)
            </legend>
            {slots.map((slot, i) => (
              <div
                key={i}
                className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-2"
              >
                <Field
                  label={`Tên khung ${i + 1}`}
                  maxLength={60}
                  value={slot.label}
                  onChange={(e) =>
                    setSlots(
                      slots.map((s, j) =>
                        i === j ? { ...s, label: e.target.value } : s,
                      ),
                    )
                  }
                />
                <div className="flex items-center justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={slots.length === 1}
                    onClick={() => setSlots(slots.filter((_, j) => i !== j))}
                  >
                    Bỏ khung {i + 1}
                  </Button>
                </div>
                <Field
                  label={`Bắt đầu khung ${i + 1}`}
                  type="datetime-local"
                  required
                  value={slot.startAt}
                  onChange={(e) =>
                    setSlots(
                      slots.map((s, j) =>
                        i === j ? { ...s, startAt: e.target.value } : s,
                      ),
                    )
                  }
                />
                <Field
                  label={`Kết thúc khung ${i + 1}`}
                  type="datetime-local"
                  required
                  value={slot.endAt}
                  onChange={(e) =>
                    setSlots(
                      slots.map((s, j) =>
                        i === j ? { ...s, endAt: e.target.value } : s,
                      ),
                    )
                  }
                />
              </div>
            ))}
            <Button
              type="button"
              variant="soft"
              disabled={slots.length >= 24}
              onClick={() =>
                setSlots([...slots, { label: "", startAt: "", endAt: "" }])
              }
            >
              Thêm khung giờ
            </Button>
          </fieldset>
          <h3 className="font-semibold">Điều kiện tham gia</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field
              label="Giảm tối thiểu (%)"
              type="number"
              min={0}
              max={90}
              step={1}
              required
              value={minDiscount}
              onChange={(e) => setMinDiscount(e.target.value)}
            />
            <Field
              label="Giá chiến dịch tối đa (đ)"
              type="number"
              min={1}
              step={1}
              helper="Để trống: không giới hạn"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
            <Field
              label="SKU tối đa mỗi shop"
              type="number"
              min={1}
              max={500}
              step={1}
              required
              value={maxSkus}
              onChange={(e) => setMaxSkus(e.target.value)}
            />
            <Field
              label="Suất tối đa mỗi SKU"
              type="number"
              min={1}
              max={100000}
              step={1}
              required
              value={maxQuota}
              onChange={(e) => setMaxQuota(e.target.value)}
            />
            <Field
              label="Suất tối đa mỗi người"
              type="number"
              min={1}
              max={100}
              step={1}
              required
              value={perUser}
              onChange={(e) => setPerUser(e.target.value)}
            />
          </div>
          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-medium">
              Danh mục áp dụng (không chọn = tất cả)
            </legend>
            {categories.isPending ? (
              <p role="status">Đang tải danh mục…</p>
            ) : categories.isError ? (
              <p role="alert">
                Không tải được danh mục; lựa chọn hiện có vẫn được giữ.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {categories.data?.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={categoryIds.includes(c.id)}
                      onChange={(e) =>
                        setCategoryIds(
                          e.target.checked
                            ? [...categoryIds, c.id]
                            : categoryIds.filter((id) => id !== c.id),
                        )
                      }
                    />
                    {pickName(c.translations) || `Danh mục #${c.id}`}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        </fieldset>
      </fieldset>
      {save.isError && (
        <p role="alert" className="text-sm text-error">
          {errorMessage(save.error)}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={save.isPending}
          onClick={onClose}
        >
          Đóng form
        </Button>
        <Button type="submit" loading={save.isPending}>
          {campaign ? "Lưu thay đổi" : "Lưu bản nháp"}
        </Button>
      </div>
    </form>
  );
}
