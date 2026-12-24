// Fingerprint / face / phone-PIN lock for the app. It is a lock on THIS phone: if someone picks up an unlocked
// phone, or steals a logged-in phone, they still need the fingerprint or PIN to open ABBA.
// It is not the same as two-step login (that one is in twoStep.ts).
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const KEY = "abba_app_lock";
export const LOCK_AFTER_MS = 30_000; // locks again after 30 seconds away from the app

export async function lockAvailable(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  } catch {
    return false;
  }
}

export async function lockIsOn(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    return (await SecureStore.getItemAsync(KEY)) === "1";
  } catch {
    return false;
  }
}

export async function askToUnlock(reason = "Open ABBA"): Promise<boolean> {
  try {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: "Cancel",
      disableDeviceFallback: false, // the phone's own PIN or pattern also works
    });
    return r.success;
  } catch {
    return false;
  }
}

// Turning it on or off needs the fingerprint once, so nobody else can switch it off.
export async function setLock(on: boolean): Promise<{ ok: boolean; message?: string }> {
  if (on && !(await lockAvailable())) {
    return { ok: false, message: "Set up a fingerprint, face or screen lock in your phone settings first." };
  }
  if (!(await askToUnlock(on ? "Turn on the ABBA lock" : "Turn off the ABBA lock"))) {
    return { ok: false, message: "That did not work. Nothing was changed." };
  }
  try {
    if (on) await SecureStore.setItemAsync(KEY, "1");
    else await SecureStore.deleteItemAsync(KEY);
  } catch {
    return { ok: false, message: "Could not save that. Try again." };
  }
  return { ok: true };
}
