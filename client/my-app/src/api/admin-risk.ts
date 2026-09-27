import axios from 'axios';
import { useQuery } from '@tanstack/react-query';

export type RiskRule = 'BUYER_CANCEL' | 'SELLER_CANCEL' | 'SELLER_RETURN';
export type RiskStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED' | 'EXPIRED';
export type RiskPriority = 'MEDIUM' | 'HIGH';

export interface RiskCase {
  id: number;
  subjectType: 'BUYER' | 'SELLER';
  subjectId: number;
  rule: RiskRule;
  status: RiskStatus;
  priority: RiskPriority;
  eventCount: number;
  denominator: number;
  ratio: number;
  snapshotValue: number;
  evidence: { windowDays: number; orderIds: number[]; distinctDays: number; note: string };
  createdAt: string;
  updatedAt: string;
}

export interface RiskDetail extends RiskCase {
  subject: { id: number; name: string; shopName: string | null } | null;
  events: Array<{ id: number; action: string; actorId: number | null; reason: string | null; createdAt: string }>;
}

const base = '/manage/admin/risk-cases';
export const riskApi = {
  list: async (params: { status?: string; activeOnly?: boolean; priority?: string; rule?: string; page: number }) =>
    (await axios.get<{ data: RiskCase[]; total: number; page: number; limit: number }>(base, { params })).data,
  detail: async (id: number) => (await axios.get<RiskDetail>(`${base}/${id}`)).data,
  summary: async () => (await axios.get<{ open: number; high: number }>(`${base}/summary`)).data,
  scan: async () => (await axios.post<{ subjects: number; changed: number; expired: number }>(`${base}/scan`)).data,
  review: async (id: number, status: RiskStatus, reason?: string) => (await axios.patch(`${base}/${id}/review`, { status, reason })).data,
  aiSummary: async (id: number) => (await axios.post<{ summary: string; model: string }>(`${base}/${id}/ai-summary`)).data,
};

export function useRiskSummary() {
  return useQuery({ queryKey: ['admin-risk-summary'], queryFn: riskApi.summary, retry: 1 });
}
