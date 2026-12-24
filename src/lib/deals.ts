// Day 34: paying for a deal, and proving it was posted. The database decides everything (amounts, dates, who is paid);
// the app only asks and shows. Money moves only through the Day 21 ledger.
import * as ImagePicker from "expo-image-picker";
import { Linking } from "react-native";

import { supabase } from "./supabase";
import { fingerprint, readPickedBytes } from "./verification";

type Failure = { ok: false; message: string };
const FAIL: Failure = { ok: false, message: "Something went wrong. Check your internet and try again." };
const MAX_BYTES = 5 * 1024 * 1024;

function fromError(error: { message: string }): Failure {
  // The database writes plain sentences meant for people (for example "It is too early. ..."). Anything else is generic.
  const m = error.message ?? "";
  return /^[A-Z][^{}]{5,200}$/.test(m) && !/function|relation|column|violates|permission|syntax/i.test(m) ? { ok: false, message: m } : FAIL;
}

// ---------------------------------------------------------------- alerts (in-app reminders)
export type Alert = { id: string; kind: string; title: string; body: string; ref_id: string | null; created_at: string; unread: boolean };

export async function loadAlerts(): Promise<{ ok: true; alerts: Alert[] } | Failure> {
  try {
    const { data, error } = await supabase.rpc("my_alerts");
    if (error) return FAIL;
    return { ok: true, alerts: (data ?? []) as Alert[] };
  } catch {
    return FAIL;
  }
}

export async function markAlertsRead(id?: string): Promise<void> {
  try {
    await supabase.rpc("mark_alerts_read", { p_id: id ?? null });
  } catch {
    // not important
  }
}

// ---------------------------------------------------------------- the business pays
// Four kinds of deal use the same payment and delivery engine (Day 34, Day 37).
export type DealKind = "single" | "group" | "bundle" | "ambassador";
export type Payable = {
  kind: DealKind;
  deal_id: string;
  title: string;
  nova_name: string;
  amount_pesewas: number;
  state: "unpaid" | "pending" | "paid";
  payment_id: string | null;
  since: string;
};

export async function loadPayables(): Promise<{ ok: true; items: Payable[] } | Failure> {
  try {
    const { data, error } = await supabase.rpc("business_payables");
    if (error) return FAIL;
    return { ok: true, items: ((data ?? []) as Payable[]).map((p) => ({ ...p, amount_pesewas: Number(p.amount_pesewas) })) };
  } catch {
    return FAIL;
  }
}

// Asks the server to start the payment (it works out the amount) and opens Paystack's page.
export async function startPayment(p: Payable): Promise<{ ok: true } | Failure> {
  try {
    // The phone only says WHICH deal. The server works out the amount, the owner and (for ambassador deals) the month.
    const body =
      p.kind === "single" ? { negotiation_id: p.deal_id }
      : p.kind === "group" ? { group_id: p.deal_id }
      : p.kind === "bundle" ? { bundle_id: p.deal_id }
      : { ambassador_id: p.deal_id };
    const { data, error } = await supabase.functions.invoke("paystack-init", { body });
    if (error || !data?.authorization_url) {
      let msg = typeof data?.error === "string" ? data.error : "";
      // When the server answers with an error code, the sentence it wrote is inside the error. Read it if it is there.
      if (!msg && error && typeof (error as { context?: { json?: () => Promise<unknown> } }).context?.json === "function") {
        try {
          const j = (await (error as { context: { json: () => Promise<unknown> } }).context.json()) as { error?: unknown };
          if (typeof j?.error === "string") msg = j.error;
        } catch {
          // keep the default message below
        }
      }
      if (!msg || /Payment could not start/i.test(msg)) {
        return { ok: false, message: "Payments are not switched on yet. Your deal is saved, and you will get an alert when you can pay." };
      }
      return { ok: false, message: msg };
    }
    await Linking.openURL(String(data.authorization_url));
    return { ok: true };
  } catch {
    return FAIL;
  }
}

export function ghs(pesewas: number): string {
  return `GHS ${(pesewas / 100).toLocaleString("en-GH", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export type BusinessDelivery = {
  id: string;
  kind: DealKind;
  title: string;
  nova_name: string;
  service: string;
  days: number;
  state: "awaiting_start" | "running" | "settled";
  outcome: "paid" | "partial" | "refunded" | null;
  verified_days: number | null;
  pool_pesewas: number;
  released_pesewas: number;
  refunded_pesewas: number;
  start_due_at: string;
  posted_at: string | null;
  end_due_at: string | null;
};

export async function loadBusinessDeliveries(): Promise<{ ok: true; items: BusinessDelivery[] } | Failure> {
  try {
    const { data, error } = await supabase.rpc("business_deliveries");
    if (error) return FAIL;
    return {
      ok: true,
      items: ((data ?? []) as BusinessDelivery[]).map((d) => ({ ...d, pool_pesewas: Number(d.pool_pesewas), released_pesewas: Number(d.released_pesewas), refunded_pesewas: Number(d.refunded_pesewas) })),
    };
  } catch {
    return FAIL;
  }
}

// ---------------------------------------------------------------- the Nova proves the posting
export type MyDelivery = {
  id: string;
  kind: DealKind;
  title: string;
  business_name: string;
  service: string;
  days: number;
  state: "awaiting_start" | "running" | "settled";
  outcome: "paid" | "partial" | "refunded" | null;
  start_due_at: string;
  grace_hours: number;
  posted_at: string | null;
  end_open_at: string | null;
  end_due_at: string | null;
  pool_pesewas: number;
  verified_days: number | null;
  released_pesewas: number;
  start_status: string | null;
  end_status: string | null;
  next_step: "send_start" | "send_end" | "wait_end" | "checking" | "done";
  paid_at: string;
  bundle_id: string | null;
  ambassador_id: string | null;
};

export type UnpaidDeal = { kind: DealKind; deal_id: string; title: string; business_name: string; since: string };

export async function loadMyDeals(): Promise<{ ok: true; deliveries: MyDelivery[]; unpaid: UnpaidDeal[] } | Failure> {
  try {
    const [d, u] = await Promise.all([supabase.rpc("my_deliveries"), supabase.rpc("my_unpaid_deals")]);
    if (d.error || u.error) return FAIL;
    const deliveries = ((d.data ?? []) as MyDelivery[]).map((x) => ({ ...x, pool_pesewas: Number(x.pool_pesewas), released_pesewas: Number(x.released_pesewas) }));
    return { ok: true, deliveries, unpaid: (u.data ?? []) as UnpaidDeal[] };
  } catch {
    return FAIL;
  }
}

// Picks a screenshot, uploads it, records it, and asks the server to read it (in the background).
export async function sendDeliveryProof(
  userId: string,
  deliveryId: string,
  kind: "start" | "end",
  endEarly = false,
): Promise<{ ok: true; sent: boolean } | Failure> {
  let uploaded = "";
  try {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.85 });
    if (picked.canceled || !picked.assets?.[0]) return { ok: true, sent: false };
    const asset = picked.assets[0];
    const mime = asset.mimeType === "image/png" || asset.mimeType === "image/webp" ? asset.mimeType : "image/jpeg";
    const buffer = await readPickedBytes(asset.uri);
    if (buffer.byteLength < 1024) return { ok: false, message: "The phone gave us an empty picture. Please choose the screenshot again." };
    if (buffer.byteLength > MAX_BYTES) return { ok: false, message: "That screenshot is too big. Choose one under 5 MB." };
    const hash = fingerprint(new Uint8Array(buffer));
    const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
    const path = `${userId}/${hash}.${ext}`;
    let up = await supabase.storage.from("verification-shots").upload(path, buffer, { contentType: mime });
    if (up.error && /network|fetch|timeout|failed/i.test(up.error.message)) {
      up = await supabase.storage.from("verification-shots").upload(path, buffer, { contentType: mime });
    }
    if (up.error) {
      return /exist|duplicate/i.test(up.error.message) ? { ok: false, message: "This screenshot has already been used. Send a new screenshot." } : FAIL;
    }
    uploaded = path;
    const { error } = await supabase.rpc("submit_delivery_proof", {
      p_delivery: deliveryId, p_kind: kind, p_path: path, p_hash: hash, p_bytes: buffer.byteLength, p_end_early: endEarly,
    });
    if (error) {
      await supabase.storage.from("verification-shots").remove([path]).catch(() => undefined);
      return fromError(error);
    }
    uploaded = "";
    supabase.functions.invoke("read-shot", { body: { file_path: path } }).catch(() => undefined);
    return { ok: true, sent: true };
  } catch {
    if (uploaded) await supabase.storage.from("verification-shots").remove([uploaded]).catch(() => undefined);
    return FAIL;
  }
}

// What a reviewer sees for a flagged delivery screenshot.
export type DeliveryReview = {
  shot_id: string; delivery_id: string; kind: "start" | "end"; title: string; service: string; nova_name: string;
  file_path: string; flags: string[]; age_hours: number | null; views: number | null; created_at: string;
};

export async function loadDeliveryReviews(): Promise<{ ok: true; items: DeliveryReview[] } | Failure> {
  try {
    const { data, error } = await supabase.rpc("delivery_review_queue");
    if (error) return FAIL;
    return { ok: true, items: (data ?? []) as DeliveryReview[] };
  } catch {
    return FAIL;
  }
}

export async function decideDelivery(shotId: string, accept: boolean, note: string): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc("delivery_review_decide", { p_shot: shotId, p_accept: accept, p_note: note });
    return error ? fromError(error) : { ok: true };
  } catch {
    return FAIL;
  }
}

// ---------------------------------------------------------------- words for dates
export function whenText(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  return `${day}, ${time} (Ghana time)`;
}
