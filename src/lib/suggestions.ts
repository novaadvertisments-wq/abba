// Smart suggestions: plain rules over the business's own history. No guessing, no outside data.
import { platformLabel } from "@/lib/novaProfile";
import { ghs, type Report } from "@/lib/reports";

export type Suggestion = { title: string; text: string };

export function buildSuggestions(r: Report): Suggestion[] {
  const out: Suggestion[] = [];
  const t = r.totals;
  if (t.deals < 2) return [{ title: "Keep going", text: "Suggestions appear after your second paid deal, once there is enough of your own history to learn from." }];

  const svc = r.services.filter((s) => s.views > 0).map((s) => ({ ...s, c: (s.spent_pesewas * 1000) / s.views }));
  if (svc.length >= 2) {
    svc.sort((a, b) => a.c - b.c);
    const best = svc[0], worst = svc[svc.length - 1];
    out.push({ title: `${platformLabel(best.service)} gave you the cheapest views`, text: `About ${ghs(best.c)} per 1,000 views, against ${ghs(worst.c)} on ${platformLabel(worst.service)}. Consider putting more of your next budget there.` });
  } else if (svc.length === 1) {
    out.push({ title: `${platformLabel(svc[0].service)} is working`, text: `About ${ghs(svc[0].c)} per 1,000 checked views so far. Try a second platform to compare.` });
  }

  const best = r.creators.find((c) => c.rank_score !== null);
  if (best) out.push({ title: `Work with ${best.nova} again`, text: `Best value for you${best.completion_pct !== null ? `, with ${best.completion_pct}% of days kept` : ""}. Save them under My Novas so they get the first places on your next group or bundle deal.` });

  if (t.promised_days > 0 && t.verified_days / t.promised_days < 0.85) {
    out.push({ title: "Many days were not kept", text: `${t.verified_days} of ${t.promised_days} promised days were verified. Prefer Novas with a high days-kept figure, or choose a shorter run.` });
  }
  if (t.spent_pesewas > 0 && t.refunded_pesewas / t.spent_pesewas > 0.1) {
    out.push({ title: "A lot of money came back", text: `${Math.round((t.refunded_pesewas / t.spent_pesewas) * 100)}% of what you paid was returned. Novas you have saved with no refunds are the safer choice.` });
  }
  if (t.low_views_deals > 0) {
    out.push({ title: "Some deals got fewer views than usual", text: `${t.low_views_deals} deal(s) fell below what that Nova normally gets. Check the delivery report before repeating them.` });
  }
  if (r.months.length >= 2) {
    const m = [...r.months].sort((a, b) => b.views - a.views)[0];
    out.push({ title: `${m.month} was your strongest month`, text: `${m.views.toLocaleString("en-GH")} checked views. Plan your big pushes for a similar period.` });
  }
  return out.slice(0, 5);
}
