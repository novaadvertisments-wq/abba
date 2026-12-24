import { Linking } from "react-native";

// Links typed by other people (a business's brief link, say) are only opened if they are web
// links. That blocks tricks like phone-call, app-intent or file links.
export function safeUrl(raw: string | null | undefined): string | null {
  const t = String(raw ?? "").trim();
  if (!t || t.length > 2000) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : "https://" + t;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export async function openSafeLink(raw: string | null | undefined): Promise<boolean> {
  const url = safeUrl(raw);
  if (!url) return false;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
