// "Use my location": asks the phone where it is once, turns that into a city and area name,
// and forgets the coordinates. Only the words are ever saved.
import * as Location from "expo-location";

export type Place = { city: string; area: string };

export async function findMyPlace(): Promise<{ ok: true; place: Place } | { ok: false; message: string }> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== "granted") {
      return { ok: false, message: "Location is off for ABBA. You can type your place instead." };
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const found = await Location.reverseGeocodeAsync({
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
    });
    const g = found[0];
    if (!g) return { ok: false, message: "We could not name this place. You can type it instead." };
    const city = (g.city || g.subregion || g.region || "").trim();
    const area = (g.district || g.name || g.street || "").trim();
    if (!city) return { ok: false, message: "We could not name this place. You can type it instead." };
    return { ok: true, place: { city, area: area === city ? "" : area } };
  } catch {
    return { ok: false, message: "We could not get your location. Check that GPS is on, or type your place." };
  }
}

// Match a found city to the quick-pick list ("Accra", "Kumasi" ...), ignoring case and "Metropolis" style endings.
export function matchCity(found: string, known: readonly string[]): string {
  const f = found.toLowerCase();
  return known.find((k) => k !== "Other" && (f.includes(k.toLowerCase()) || k.toLowerCase().includes(f))) ?? "";
}
