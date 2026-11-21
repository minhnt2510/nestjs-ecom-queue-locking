import { errorMessage } from '@/features/auth/context/AuthContext';
import { Button } from '@/components/ui/Button';
import {
  type Campaign,
} from '@/features/admin/utils/campaign';
import { CAMPAIGN_LIMITS } from '@/features/admin/utils/campaign';

export function CampaignRules({ campaign: c }: { campaign: Campaign }) {
  return (
    <p className="text-sm leading-relaxed">
      Giảm tối thiểu <strong>{c.minDiscountPercent}%</strong> ·{" "}
      {CAMPAIGN_LIMITS.maxSkusPerShop} SKU/shop · {CAMPAIGN_LIMITS.maxQuotaPerSku} suất/SKU ·{" "}
      {c.perUserLimit} suất/người.
    </p>
  );
}

export function ErrorPanel({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div
      role="alert"
      className="space-y-3 rounded-lg border border-accent/30 bg-white p-4"
    >
      <p className="text-sm text-error">{errorMessage(error)}</p>
      <Button variant="ghost" onClick={retry}>
        Thử tải lại
      </Button>
    </div>
  );
}
