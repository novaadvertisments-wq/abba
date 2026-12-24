// The Ivory report: a printable A4 statement with the key figures, the timeline and every delivery.
import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { logo } from "@/theme";
import { platformLabel } from "@/lib/novaProfile";
import { ghs, per1000, stateLabel, type Report } from "@/lib/reports";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const n = (v: number) => v.toLocaleString("en-GH");
const dmy = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "-");

async function logoData(): Promise<string | null> {
  try {
    const a = Asset.fromModule(logo.wordmarkBlack);
    await a.downloadAsync();
    const uri = a.localUri ?? a.uri;
    const buf = new Uint8Array(await new File(uri).arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return `data:image/png;base64,${btoa(bin)}`;
  } catch {
    return null;
  }
}

const CSS = `
@page{size:A4;margin:0}
*{box-sizing:border-box}
body{margin:0;font-family:Helvetica,Arial,sans-serif;color:#161B2E;background:#FBF8F2}
.page{width:210mm;height:297mm;padding:0 16mm;position:relative;page-break-after:always;overflow:hidden}
.bar{height:6mm;background:#161B2E;margin:0 -16mm}
.head{display:flex;justify-content:space-between;align-items:center;padding:8mm 0 5mm;border-bottom:.3mm solid #D9D2C3}
.brand{font-family:Georgia,serif;font-size:22pt;letter-spacing:3pt;font-weight:700}
.brand img{height:9mm}
.meta{text-align:right;font-size:8pt;color:#5B6070;line-height:1.5}
h1{font-family:Georgia,serif;font-size:11pt;letter-spacing:2.5pt;color:#1F6FB2;margin:9mm 0 1mm;font-weight:400}
h2{font-family:Georgia,serif;font-size:22pt;margin:0 0 7mm;font-weight:700}
h3{font-family:Georgia,serif;font-size:12pt;margin:7mm 0 3mm;border-bottom:.3mm solid #D9D2C3;padding-bottom:1.5mm}
.figs{display:flex;gap:3mm}
.fig{flex:1;background:#fff;border:.3mm solid #E4DDCE;border-radius:2mm;padding:4mm}
.fig b{display:block;font-family:Georgia,serif;font-size:17pt;color:#1F6FB2}
.fig span{font-size:7.5pt;color:#5B6070;letter-spacing:.5pt;text-transform:uppercase}
table{width:100%;border-collapse:collapse;font-size:8.5pt}
th{text-align:left;font-size:7pt;letter-spacing:.6pt;text-transform:uppercase;color:#5B6070;padding:1.5mm 1mm;border-bottom:.3mm solid #161B2E}
td{padding:1.8mm 1mm;border-bottom:.2mm solid #E4DDCE;vertical-align:top}
td.r,th.r{text-align:right}
.best{background:#fff;border-left:1.2mm solid #1F6FB2;padding:3mm 4mm;font-size:9pt;margin-top:4mm}
.bartrack{background:#EDE7DA;height:2.4mm;border-radius:1.2mm;position:relative}
.bartrack i{position:absolute;top:0;bottom:0;background:#1F6FB2;border-radius:1.2mm}
.foot{position:absolute;bottom:7mm;left:16mm;right:16mm;font-size:7pt;color:#7A7F8E;border-top:.3mm solid #D9D2C3;padding-top:2mm;display:flex;justify-content:space-between}
.note{font-size:8pt;color:#5B6070;margin-top:3mm}
`;

export function buildReportHtml(r: Report, who: string, logoUri: string | null, refNo: string): string {
  const t = r.totals;
  const period = r.days === 0 ? "All time" : `Last ${r.days} days`;
  const issued = dmy(new Date().toISOString());
  const head = `<div class="bar"></div><div class="head"><div class="brand">${logoUri ? `<img src="${logoUri}"/>` : "ABBA"}</div><div class="meta">Report ${esc(refNo)}<br/>${esc(period)}<br/>Issued ${esc(issued)}</div></div>`;
  const foot = (p: number) => `<div class="foot"><span>ABBA Advertising Marketplace · Report ${esc(refNo)} · Views counted only after ABBA verification</span><span>Page ${p}</span></div>`;

  const best = r.creators.find((c) => c.rank_score !== null);
  const topViews = Math.max(1, ...r.services.map((s) => s.views));
  const platforms = r.services.map((s) => `<tr><td>${esc(platformLabel(s.service))}</td><td class="r">${s.deals}</td><td class="r">${n(s.views)}</td><td class="r">${per1000(s.spent_pesewas, s.views)}</td><td class="r">${s.verified_days} / ${s.promised_days}</td><td class="r">${ghs(s.spent_pesewas)}</td><td style="width:30mm"><div class="bartrack"><i style="left:0;width:${Math.round((s.views / topViews) * 100)}%"></i></div></td></tr>`).join("");
  const creators = r.creators.map((c) => `<tr><td>${esc(c.nova)}${c.nova_id === best?.nova_id ? " ★" : ""}</td><td class="r">${c.deals}</td><td class="r">${n(c.views)}</td><td class="r">${c.cost_per_1000_pesewas !== null ? ghs(c.cost_per_1000_pesewas) : "-"}</td><td class="r">${c.completion_pct !== null ? c.completion_pct + "%" : "-"}</td><td class="r">${c.refund_pct}%</td><td class="r">${ghs(c.spent_pesewas)}</td></tr>`).join("");

  // timeline: every deal as a bar from payment to its end, on one shared axis
  const ds = r.deliveries.slice(0, 18);
  const stamps = ds.flatMap((d) => [d.created_at, d.end_due_at ?? d.settled_at ?? d.created_at]).map((x) => new Date(x).getTime());
  const lo = Math.min(...stamps, Date.now()), hi = Math.max(...stamps, lo + 86400000);
  const span = Math.max(1, hi - lo);
  const timeline = ds.map((d) => {
    const a = new Date(d.created_at).getTime(), b = new Date(d.end_due_at ?? d.settled_at ?? d.created_at).getTime();
    return `<tr><td style="width:55mm">${esc(d.title || platformLabel(d.service))}<br/><span style="color:#7A7F8E">${esc(d.nova)} · ${esc(stateLabel(d))}</span></td><td><div class="bartrack"><i style="left:${((a - lo) / span) * 100}%;width:${Math.max(2, ((b - a) / span) * 100)}%"></i></div></td><td class="r" style="width:36mm">${dmy(d.created_at)} to ${dmy(d.end_due_at ?? d.settled_at)}</td></tr>`;
  }).join("");

  const page1 = `<div class="page">${head}
<h1>STATEMENT OF ADVERTISING PERFORMANCE</h1><h2>${esc(who)}</h2>
<div class="figs">
<div class="fig"><b>${ghs(t.spent_pesewas)}</b><span>Total invested</span></div>
<div class="fig"><b>${n(t.views)}</b><span>Verified views</span></div>
<div class="fig"><b>${per1000(t.spent_pesewas, t.views)}</b><span>Cost per 1,000 views</span></div>
<div class="fig"><b>${ghs(t.refunded_pesewas)}</b><span>Money returned</span></div></div>
<h3>Delivery</h3>
<table><tr><th>Deals started</th><th>Completed</th><th>Running</th><th>Days promised</th><th>Days verified</th><th>Low-view deals</th></tr>
<tr><td>${t.deals}</td><td>${t.finished}</td><td>${t.running}</td><td>${t.promised_days}</td><td>${t.verified_days}</td><td>${t.low_views_deals}</td></tr></table>
${best ? `<div class="best"><b>Best value creator: ${esc(best.nova)}.</b> ${n(best.views)} verified views${best.cost_per_1000_pesewas !== null ? ` at ${ghs(best.cost_per_1000_pesewas)} per 1,000` : ""}${best.completion_pct !== null ? `, ${best.completion_pct}% of days kept` : ""}.</div>` : ""}
<h3>Results by platform</h3>
<table><tr><th>Platform</th><th class="r">Deals</th><th class="r">Views</th><th class="r">Per 1,000</th><th class="r">Days kept</th><th class="r">Spent</th><th></th></tr>${platforms}</table>
<h3>Creator comparison</h3>
<table><tr><th>Creator</th><th class="r">Deals</th><th class="r">Views</th><th class="r">Per 1,000</th><th class="r">Days kept</th><th class="r">Refunded</th><th class="r">Spent</th></tr>${creators}</table>
<div class="note">★ marks the best value: the most verified views for the money, counting only days that were kept.</div>
${foot(1)}</div>`;

  const rows = r.deliveries.map((d) => `<tr><td>${esc(d.title || platformLabel(d.service))}</td><td>${esc(platformLabel(d.service))}</td><td>${esc(d.nova)}</td><td>${esc(stateLabel(d))}</td><td class="r">${d.verified_days} / ${d.promised_days}</td><td class="r">${d.views !== null ? n(d.views) : "-"}</td><td class="r">${ghs(d.gross_pesewas)}</td><td class="r">${(d.refunded_pesewas ?? 0) > 0 ? ghs(d.refunded_pesewas) : "-"}</td></tr>`).join("");
  const refunds = r.refunds.length === 0 ? "<div class='note'>No refunds in this period.</div>" : `<table><tr><th>Date</th><th>Status</th><th>Reason</th><th class="r">Amount</th></tr>${r.refunds.map((x) => `<tr><td>${dmy(x.created_at)}</td><td>${x.status === "done" ? "Paid back" : x.status === "approved" ? "Approved" : x.status === "rejected" ? "Declined" : "Awaiting approval"}</td><td>${esc(x.reason)}</td><td class="r">${ghs(x.amount_pesewas)}</td></tr>`).join("")}</table>`;
  const page2 = `<div class="page">${head}<h3>Campaign timeline</h3><table>${timeline}</table>
<h3>Delivery report</h3>
<table><tr><th>Deal</th><th>Platform</th><th>Creator</th><th>Outcome</th><th class="r">Days</th><th class="r">Views</th><th class="r">Paid</th><th class="r">Returned</th></tr>${rows}</table>
<h3>Refunds</h3>${refunds}${foot(2)}</div>`;
  return `<!doctype html><html><head><meta charset="utf-8"/><style>${CSS}</style></head><body>${page1}${page2}</body></html>`;
}

export async function shareReportPdf(r: Report, who: string): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const refNo = `ABBA-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${String(r.totals.deals).padStart(3, "0")}`;
    const html = buildReportHtml(r, who, await logoData(), refNo);
    const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "ABBA report" });
    return { ok: true };
  } catch {
    return { ok: false, message: "Could not make the PDF. Please try again." };
  }
}
