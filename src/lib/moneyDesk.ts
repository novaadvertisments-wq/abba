// The Money desk (Day 38): the owner pays Novas and refunds businesses by hand, and records it here.
// The database checks that the person is an admin on every call; this file only asks.
import { supabase } from "./supabase";

export type PayoutRow = {
  nova_id: string; nova_name: string; network: string; momo_number: string; account_name: string;
  owed_pesewas: number; parts: number; oldest: string; has_details: boolean;
};
export type RefundRow = {
  refund_id: string; business_name: string; amount_pesewas: number; reason: string; status: "awaiting_approval" | "approved";
  payment_ref: string; created_at: string; own_request: boolean;
};
export type DeskSummary = {
  cash_pesewas: number; held_pesewas: number; owed_to_novas_pesewas: number; owed_to_businesses_pesewas: number;
  abba_cut_total_pesewas: number; abba_cut_this_month_pesewas: number; paid_to_novas_pesewas: number; refunded_pesewas: number; adds_up: boolean;
};

const FAIL = "Something went wrong. Check your internet and try again.";
const n = (v: unknown) => Number(v ?? 0);

export const ghs = (pesewas: number) =>
  "GHS " + (pesewas / 100).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function sentence(error: { message?: string } | null): string {
  const m = error?.message ?? "";
  return m && m.length < 140 && !/permission|function|relation|column|violates/i.test(m) ? m : FAIL;
}

export async function loadDesk(): Promise<{ ok: true; payouts: PayoutRow[]; refunds: RefundRow[]; summary: DeskSummary | null } | { ok: false; message: string }> {
  try {
    const [p, r, s] = await Promise.all([supabase.rpc("admin_payout_desk"), supabase.rpc("admin_refund_desk"), supabase.rpc("admin_money_desk")]);
    if (p.error) return { ok: false, message: sentence(p.error) };
    if (r.error) return { ok: false, message: sentence(r.error) };
    const payouts = ((p.data ?? []) as PayoutRow[]).map((x) => ({ ...x, owed_pesewas: n(x.owed_pesewas) }));
    const refunds = ((r.data ?? []) as RefundRow[]).map((x) => ({ ...x, amount_pesewas: n(x.amount_pesewas) }));
    const raw = ((s.data ?? []) as Record<string, unknown>[])[0];
    const summary = raw && !s.error
      ? ({
          cash_pesewas: n(raw.cash_pesewas), held_pesewas: n(raw.held_pesewas), owed_to_novas_pesewas: n(raw.owed_to_novas_pesewas),
          owed_to_businesses_pesewas: n(raw.owed_to_businesses_pesewas), abba_cut_total_pesewas: n(raw.abba_cut_total_pesewas),
          abba_cut_this_month_pesewas: n(raw.abba_cut_this_month_pesewas), paid_to_novas_pesewas: n(raw.paid_to_novas_pesewas),
          refunded_pesewas: n(raw.refunded_pesewas), adds_up: raw.adds_up === true,
        } as DeskSummary)
      : null;
    return { ok: true, payouts, refunds, summary };
  } catch {
    return { ok: false, message: FAIL };
  }
}

async function call(fn: string, args: Record<string, unknown>): Promise<{ ok: boolean; message: string }> {
  try {
    const { error } = await supabase.rpc(fn, args);
    return error ? { ok: false, message: sentence(error) } : { ok: true, message: "" };
  } catch {
    return { ok: false, message: FAIL };
  }
}

export const markPaid = (nova: string, expected: number, ref: string) => call("admin_mark_paid", { p_nova: nova, p_expected: expected, p_ref: ref });
export const decideRefund = (id: string, approve: boolean) => call("admin_refund_decide", { p_refund: id, p_approve: approve });
export const markRefundDone = (id: string, expected: number, ref: string) => call("admin_mark_refund_done", { p_refund: id, p_expected: expected, p_ref: ref });
