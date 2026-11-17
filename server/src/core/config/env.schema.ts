import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PAYMENT_MODE: z.literal('vnpay_sandbox').default('vnpay_sandbox'),
  PAYMENT_EXPIRY_WORKER: z.coerce.boolean().default(false),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z
    .string()
    .min(32)
    .default('your-secret-key-change-in-production'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32)
    .default('your-refresh-secret-key-change-in-production'),
  OTP_EXPIRES_IN: z.string().default('5m'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z
    .string()
    .default('Khoa Luan Tot Nghiep <onboarding@resend.dev>'),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: z
    .string()
    .default('http://localhost:3000/auth/google/callback'),
  SMTP_SERVICE: z.string().default('gmail'),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().optional(),
  AWS_REGION: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  AWS_BUCKET: z.string().optional(),
  /** GĐ3: khóa ký webhook hãng vận chuyển mô phỏng (không đặt thì suy ra từ JWT_SECRET). */
  SHIPPING_SIM_SECRET: z.string().min(16).optional(),
  VNPAY_TMN_CODE: z.string().length(8).optional(),
  VNPAY_HASH_SECRET: z.string().min(32).optional(),
  VNPAY_PAYMENT_URL: z
    .string()
    .url()
    .default('https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'),
  VNPAY_RETURN_URL: z.string().url().optional(),
  /** Chuyển khoản VietQR vào tài khoản của sàn: mã BIN ngân hàng (vd. 970422 MB), số tài khoản, tên chủ tài khoản. */
  // Không ràng buộc chặt ở đây để sai cấu hình VietQR không làm sập cả backend; kiểm tra lúc tạo giao dịch.
  VIETQR_ACQ_ID: z.string().optional(),
  VIETQR_ACCOUNT_NUMBER: z.string().optional(),
  VIETQR_ACCOUNT_NAME: z.string().optional(),
  VIETQR_TEMPLATE: z.string().default('compact2'),
  /** Khóa API do mình đặt khi tạo webhook trên SePay (header `Authorization: Apikey <khóa>`). */
  SEPAY_API_KEY: z.string().optional(),
  AI_PROVIDER: z.string().default('ckey'),
  KIE_IMAGE_EDIT_API_KEY: z.string().optional(),
  KIE_IMAGE_EDIT_MODEL: z
    .string()
    .default('gpt-image-2-5-flare-image-to-image'),
  KIE_IMAGE_EDIT_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(600000)
    .default(300000),
  KIE_IMAGE_EDIT_ESTIMATED_REQUEST_VND: z.coerce
    .number()
    .int()
    .positive()
    .default(800),
  CKEY_IMAGE_API_KEY: z.string().optional(),
  CKEY_IMAGE_BASE_URL: z.string().url().default('https://api.xah.io/v1'),
  CKEY_IMAGE_MODEL: z.string().default('wowztools/nano-banana-pro'),
  CKEY_IMAGE_OUTPUT_HOSTS: z.string().default('api.xah.io,flow.wowz.cloud'),
  CKEY_IMAGE_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(300000)
    .default(120000),
  STUDIO_TEST_BUDGET_VND: z.coerce.number().int().nonnegative().default(10000),
  CKEY_IMAGE_ESTIMATED_REQUEST_VND: z.coerce
    .number()
    .int()
    .positive()
    .default(110),
  INSIGHTS_BUDGET_VND: z.coerce.number().int().nonnegative().default(0),
  INSIGHTS_ESTIMATED_REQUEST_VND: z.coerce.number().int().positive().optional(),
  CKEY_TEXT_API_KEY: z.string().optional(),
  CKEY_TEXT_BASE_URL: z.string().url().default('https://api.xah.io/v1'),
  CKEY_TEXT_MODEL: z.string().default('rouyea98/qwen3.8-max'),
  CKEY_TEXT_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(300000)
    .default(120000),
  CKEY_TEXT_ESTIMATED_REQUEST_VND: z.coerce
    .number()
    .int()
    .positive()
    .optional(),
  CKEY_VISION_API_KEY: z.string().optional(),
  CKEY_VISION_BASE_URL: z.string().url().default('https://api.xah.io/v1'),
  CKEY_VISION_MODEL: z.string().default('gpt-5.4'),
  CKEY_VISION_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(300000)
    .default(120000),
  CKEY_VISION_ESTIMATED_REQUEST_VND: z.coerce
    .number()
    .int()
    .positive()
    .optional(),
  CKEY_VISION_VERIFIED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((x) => x === 'true'),
  OPENAI_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  GROQ_BASE_URL: z.string().default('https://api.groq.com/openai/v1'),
  GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
});

export type Env = z.infer<typeof envSchema>;
