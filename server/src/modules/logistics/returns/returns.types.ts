import {
  type Prisma,
  type ReturnReason,
} from '../../../../generated/prisma/client.js';

export interface CreateReturnInput {
  orderId: number;
  items: Array<{ snapshotId: number; quantity: number }>;
  reason: ReturnReason;
  note?: string;
  images?: string[];
}

export const returnInclude = {
  items: true,
  refunds: true,
} satisfies Prisma.ReturnRequestInclude;

/** Khoản trừ ví shop khi hoàn tiền trả hàng — dùng để báo biến động số dư (UC36). */
export type WalletDeduction = {
  shopId: number;
  orderId: number;
  returnId: number;
  amount: number;
  balanceAfter: number;
};

export type Tx = Prisma.TransactionClient;
