-- Bỏ tính năng chiến dịch sàn (Campaign, CampaignRegistration) để thu gọn phạm vi đề tài.
-- Flash sale do chiến dịch sinh ra trước đây vẫn giữ lại như flash sale thường của shop.
ALTER TABLE "Promotion" DROP COLUMN IF EXISTS "campaignId";
DROP TABLE IF EXISTS "CampaignRegistration";
DROP TABLE IF EXISTS "Campaign";
DROP TYPE IF EXISTS "CampaignRegistrationStatus";
DROP TYPE IF EXISTS "CampaignStatus";
-- Job định kỳ của chiến dịch không còn handler.
DELETE FROM "BackgroundJob" WHERE "type" = 'campaign:tick';
