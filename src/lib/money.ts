// Day 35: money is READ-ONLY in the app. There is no balance stored anywhere and nothing here can write to a money table.
// Every number below is added up by the database from payments, refunds, payouts and the ledger, for the signed-in person only.
// The phone only displays them; Paystack and the database decide what actually happens.
import { supabase } from "./supabase";

type Failure = { ok: false; message: string };
const FAIL: Failure = { ok: false, message: "Something went wrong. Check your internet and try again." };

export type MoneySummary = {
  paid_in: number; // a business: everything it has paid
  in_progress: number; // a business: still held for deals that are running
  refunded: number; // a business: refunded to it
  refund_waiting: number; // a business: refunds waiting for approval
  spent: number; // a business: paid, minus refunds, minus what is still held
  received: number; // a Nova: already sent to the Nova's Mobile Money
  coming: number; // a Nova: approved or waiting to be sent
  earning: number; // a Nova: still to earn on running deals
};

export async function loadMoneySummary(): Promise<{ ok: true; summary: MoneySummary } | Failure> {
  try {
    const { data, error } = await supabase.rpc("my_money_summary");
    if (error) return FAIL;
    const r = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
    const num = (k: string) => (typeof r?.[k] === "number" || typeof r?.[k] === "string" ? Number(r?.[k]) || 0 : 0);
    return {
      ok: true,
      summary: {
        paid_in: num("paid_in"), in_progress: num("in_progress"), refunded: num("refunded"), refund_waiting: num("refund_waiting"),
        spent: num("spent"), received: num("received"), coming: num("coming"), earning: num("earning"),
      },
    };
  } catch {
    return FAIL;
  }
}

export type PayoutDetails = { network: string; masked_number: string; account_name: string; changed_at: string };

export async function loadPayoutDetails(): Promise<{ ok: true; details: PayoutDetails | null } | Failure> {
  try {
    const { data, error } = await supabase.rpc("my_payout_details");
    if (error) return FAIL;
    const r = Array.isArray(data) ? data[0] : data;
    return { ok: true, details: r ? (r as PayoutDetails) : null };
  } catch {
    return FAIL;
  }
}

export async function savePayoutDetails(network: string, number: string, name: string): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc("set_my_payout_details", { p_network: network, p_number: number, p_name: name });
    if (error) return error.code === "P0001" && error.message ? { ok: false, message: error.message } : FAIL;
    return { ok: true };
  } catch {
    return FAIL;
  }
}
