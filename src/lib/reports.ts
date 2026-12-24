// The business Reports tab: one call to the database, which only ever answers about the signed-in business's own deals.
import { supabase } from "@/lib/supabase";

export type ReportTotals = {
  deals: number; finished: number; running: number;
  spent_pesewas: number; refunded_pesewas: number; released_pesewas: number;
  promised_days: number; verified_days: number; views: number; low_views_deals: number;
};
export type ReportService = { service: string; deals: number; spent_pesewas: number; refunded_pesewas: number; views: number; promised_days: number; verified_days: number };
export type ReportMonth = { month: string; deals: number; spent_pesewas: number; views: number };
export type ReportDelivery = {
  id: string; title: string; service: string; kind: string; nova: string; state: string; outcome: string | null;
  promised_days: number; verified_days: number; views: number | null; low_views: boolean;
  gross_pesewas: number; released_pesewas: number | null; refunded_pesewas: number | null;
  created_at: string; start_due_at: string | null; posted_at: string | null; end_due_at: string | null; settled_at: string | null; note: string;
};
export type ReportCreator = {
  nova_id: string; nova: string; deals: number; spent_pesewas: number; views: number;
  completion_pct: number | null; refund_pct: number; cost_per_1000_pesewas: number | null; my_stars: number | null; rank_score: number | null;
};
export type ReportRefund = { amount_pesewas: number; status: string; reason: string; created_at: string };
export type Report = {
  days: number; totals: ReportTotals; services: ReportService[]; months: ReportMonth[];
  deliveries: ReportDelivery[]; creators: ReportCreator[]; refunds: ReportRefund[]; made_at: string;
};

export const ghs = (pesewas: number | null | undefined) => `₵${Math.round((pesewas ?? 0) / 100).toLocaleString("en-GH")}`;
export const per1000 = (pesewas: number, views: number) => (views > 0 ? ghs((pesewas * 1000) / views) : "-");

export async function loadReport(days: number): Promise<{ ok: true; report: Report } | { ok: false; message: string }> {
  try {
    const { data, error } = await supabase.rpc("business_report", { p_days: days });
    if (error || !data) return { ok: false, message: "Could not load your report. Check your internet and try again." };
    return { ok: true, report: data as Report };
  } catch {
    return { ok: false, message: "Could not load your report. Check your internet and try again." };
  }
}

export function stateLabel(d: Pick<ReportDelivery, "state" | "outcome">): string {
  if (d.state === "awaiting_start") return "Waiting to post";
  if (d.state === "running") return "Running";
  if (d.outcome === "paid") return "Completed and verified";
  if (d.outcome === "partial") return "Partly verified";
  if (d.outcome === "refunded") return "Not verified, refunded";
  return "Finished";
}
