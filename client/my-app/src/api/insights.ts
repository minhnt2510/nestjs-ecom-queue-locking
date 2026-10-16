import axios from "axios";
export interface InsightEvidence {
  source?: "orders" | "catalog";
  scope?: "period" | "current";
  id: string;
  title: string;
  values: Record<string, number | string | null>;
  target: "products" | "orders";
  signal: boolean;
}
interface Metrics {
  total: number;
  delivered: number;
  deliveredValue: number;
  averageDeliveredValue: number | null;
  cancelled: number;
  returned: number;
  cancelRatio: number | null;
  returnRatio: number | null;
  statuses: Record<string, number>;
}
export interface InsightSnapshot {
  dataQuality?: "INCOMPLETE" | "NO_ACTIVITY" | "AVAILABLE";
  question?: string;
  parentReportId?: string;
  readiness?: { productId: number; issues: string[] }[];
  days: number;
  capturedAt: string;
  daily?: {
    date: string;
    previousDate: string;
    orders: number;
    previousOrders: number;
    value: number;
    previousValue: number;
  }[];
  range: { start: string; end: string; previousStart: string };
  current: Metrics;
  previous: Metrics;
  changePercent: number | null;
  stock: number;
  evidence: InsightEvidence[];
  warnings: string[];
  excludedOrders: number;
  topProducts: {
    productId: number;
    name: string;
    quantity: number;
    value: number;
  }[];
}
export interface InsightOverview extends InsightSnapshot {
  capability: {
    configured: boolean;
    available: boolean;
    estimatedVnd: number | null;
    remainingVnd: number;
    budgetVnd: number;
    model: string;
    note: string;
  };
}
export interface InsightFinding {
  text: string;
  evidenceIds: string[];
}
export interface InsightReport {
  question?: string | null;
  id: string;
  days: number;
  status: string;
  createdAt: string;
  error: string | null;
  model: string;
  estimatedVnd: number;
  snapshot: InsightSnapshot;
  result: {
    summary: InsightFinding;
    findings: InsightFinding[];
    limitations: string[];
  } | null;
  actions: {
    id: string;
    title: string;
    reason: string;
    evidenceIds: string[];
    target: "products" | "orders";
    status: "TODO" | "DONE" | "SKIPPED";
    acceptedAt: string | null;
    completedAt: string | null;
    steps: { text: string; done: boolean }[];
    revision: number;
  }[];
}
export const insightsApi = {
  overview: async (days: number) =>
    (
      await axios.get<InsightOverview>("/seller/insights/overview", {
        params: { days },
      })
    ).data,
  reports: async (page: number) =>
    (
      await axios.get<{
        items: Pick<
          InsightReport,
          "id" | "days" | "createdAt" | "status" | "error" | "question"
        >[];
        total: number;
        page: number;
        limit: number;
      }>("/seller/insights/reports", { params: { page } })
    ).data,
  detail: async (id: string) =>
    (await axios.get<InsightReport>(`/seller/insights/reports/${id}`)).data,
  create: async (
    days: number,
    requestKey: string,
    question?: string,
    parentReportId?: string,
  ) =>
    (
      await axios.post<{ id: string }>("/seller/insights/reports", {
        days,
        requestKey,
        question,
        parentReportId,
      })
    ).data,
  action: async (
    report: string,
    action: string,
    input: {
      status?: string;
      accept?: true;
      step?: { index: number; done: boolean };
      revision?: number;
    },
  ) =>
    (
      await axios.patch<InsightReport>(
        `/seller/insights/reports/${report}/actions/${action}`,
        input,
      )
    ).data,
};
