// "Use my location": asks the phone for its real position once. The app never lets anyone type a place.
// The position is sent to ABBA, which rounds it to about 1 km, keeps it private, and only uses it to measure distance.
import * as Location from "expo-location";

export type Fix = { lat: number; lng: number; city: string; area: string; mocked: boolean; accuracy: number; takenAt: number };

export async function locateMe(): Promise<{ ok: true; fix: Fix } | { ok: false; message: string }> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== "granted") {
      return { ok: false, message: "Location is off for ABBA. Turn it on in your phone's settings, then try again." };
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const found = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    const g = found[0];
    const city = (g?.city || g?.subregion || g?.district || g?.region || "").trim();
    const area = (g?.district || g?.name || g?.street || "").trim();
    if (!city) return { ok: false, message: "We could not name this place. Move a little and try again." };
    return {
      ok: true,
      fix: {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        city,
        area: area === city ? "" : area,
        mocked: (pos as { mocked?: boolean }).mocked === true,
        accuracy: pos.coords.accuracy ?? 0,
        takenAt: pos.timestamp,
      },
    };
  } catch {
    return { ok: false, message: "We could not get your location. Check that GPS is on and try again." };
  }
}
