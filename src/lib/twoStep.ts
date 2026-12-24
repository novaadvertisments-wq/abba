// Two-step login with an authenticator app (6-digit codes that change every 30 seconds).
// Built on the login system's own multi-factor feature; nothing secret is kept in the app.
import { supabase } from "@/lib/supabase";

export type TwoStepState = { enrolled: boolean; factorId: string | null; needsCode: boolean };

export async function twoStepState(): Promise<TwoStepState> {
  try {
    const { data: f } = await supabase.auth.mfa.listFactors();
    const verified = f?.totp?.find((x) => x.status === "verified") ?? null;
    const { data: a } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    return {
      enrolled: !!verified,
      factorId: verified?.id ?? null,
      needsCode: !!verified && a?.currentLevel === "aal1" && a?.nextLevel === "aal2",
    };
  } catch {
    return { enrolled: false, factorId: null, needsCode: false };
  }
}

export type Enrol = { factorId: string; secret: string; uri: string };

export async function startTwoStep(): Promise<{ ok: true; enrol: Enrol } | { ok: false; message: string }> {
  try {
    // clear any half-finished set-up first
    const { data: f } = await supabase.auth.mfa.listFactors();
    for (const x of f?.all ?? []) if (x.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: x.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "ABBA " + Date.now() });
    if (error || !data) return { ok: false, message: "Could not start two-step login. Try again in a moment." };
    return { ok: true, enrol: { factorId: data.id, secret: data.totp.secret, uri: data.totp.uri } };
  } catch {
    return { ok: false, message: "Could not start two-step login. Check your internet and try again." };
  }
}

export async function confirmCode(factorId: string, code: string): Promise<{ ok: boolean; message?: string }> {
  const clean = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(clean)) return { ok: false, message: "Type the 6 numbers from your authenticator app." };
  try {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: clean });
    if (error) return { ok: false, message: "That code is wrong or has expired. Wait for a new one and try again." };
    return { ok: true };
  } catch {
    return { ok: false, message: "Check your internet and try again." };
  }
}

// Turning it off needs a fresh code, so a stolen, unlocked phone cannot remove it.
export async function stopTwoStep(factorId: string, code: string): Promise<{ ok: boolean; message?: string }> {
  const r = await confirmCode(factorId, code);
  if (!r.ok) return r;
  try {
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) return { ok: false, message: "Could not turn it off. Try again." };
    return { ok: true };
  } catch {
    return { ok: false, message: "Check your internet and try again." };
  }
}
