import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  adminCampaignControllerCreate,
  adminCampaignControllerUpdate,
} from "@/api/hooks";
import { errorMessage } from "@/features/auth/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { SelectField } from "@/components/ui/SelectField";
import {
  CAMPAIGN_LIMITS,
  campaignSlugs,
  isoDate,
  localDate,
  type Campaign,
  type CampaignInput,
} from "@/features/admin/utils/campaign";

/**
 * Tạo / sửa chiến dịch sàn. v2: mỗi chiến dịch một khung giờ = thời gian chạy; giới hạn SKU/suất là
 * hằng số chung của sàn (CAMPAIGN_LIMITS); không còn mô tả, giá trần và danh mục áp dụng.
 */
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
  const [bannerUrl, setBannerUrl] = useState(campaign?.bannerUrl ?? "");
  const [times, setTimes] = useState({
    registerEndAt: campaign ? localDate(campaign.registerEndAt) : "",
    startAt: campaign ? localDate(campaign.startAt) : "",
    endAt: campaign ? localDate(campaign.endAt) : "",
  });
  const [minDiscount, setMinDiscount] = useState(
    String(campaign?.minDiscountPercent ?? 10),
  );
  const [perUser, setPerUser] = useState(String(campaign?.perUserLimit ?? 3));
  const textOnly =
    !!campaign && !["DRAFT", "UPCOMING"].includes(campaign.status);
  const scheduleLocked = textOnly || hasRegistrations;
  const save = useMutation({
    mutationFn: async () => {
      const text = {
        name: name.trim(),
        bannerUrl: bannerUrl.trim() || null,
      };
      if (campaign && textOnly)
        return (await adminCampaignControllerUpdate(campaign.id, text)).data;
      const rules = {
        ...text,
        slug,
        registerEndAt: isoDate(times.registerEndAt),
        minDiscountPercent: Number(minDiscount),
        perUserLimit: Number(perUser),
      };
      // Đã có đăng ký thì không gửi lại thời gian chạy (server không cho đổi).
      if (campaign && scheduleLocked)
        return (await adminCampaignControllerUpdate(campaign.id, rules)).data;
      const input: CampaignInput = {
        ...rules,
        startAt: isoDate(times.startAt),
        endAt: isoDate(times.endAt),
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
        <Field
          label="URL banner (không bắt buộc)"
          type="url"
          maxLength={500}
          value={bannerUrl}
          onChange={(e) => setBannerUrl(e.target.value)}
        />
        {textOnly && (
          <p className="text-sm text-ink-soft">
            Chiến dịch đã chạy, kết thúc hoặc hủy: chỉ sửa tên và banner.
          </p>
        )}
        <fieldset disabled={textOnly} className="min-w-0 space-y-4">
          <h3 className="font-semibold">
            Lịch đăng ký và diễn ra · giờ Việt Nam (UTC+7)
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            {(
              [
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
              Đã có đăng ký: không thay đổi thời gian chạy.
            </p>
          )}
          <h3 className="font-semibold">Điều kiện tham gia</h3>
          <div className="grid gap-4 sm:grid-cols-2">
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
          <p className="text-xs text-ink-soft">
            Giới hạn chung của sàn: mỗi shop tối đa {CAMPAIGN_LIMITS.maxSkusPerShop} SKU, mỗi SKU tối đa{" "}
            {CAMPAIGN_LIMITS.maxQuotaPerSku} suất.
          </p>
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
