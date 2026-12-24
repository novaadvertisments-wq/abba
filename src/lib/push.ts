// Day 41: phone alerts. Works only in a real build of the app (not Expo Go on Android): there it quietly does nothing.
import Constants from "expo-constants";
import { Platform } from "react-native";

import { supabase } from "./supabase";

let lastToken = "";

export async function registerForPush(): Promise<void> {
  try {
    if (Platform.OS === "web") return;
    // expo-notifications is loaded only when present, so the app still runs without it.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const N = require("expo-notifications");
    if (Constants.appOwnership === "expo" && Platform.OS === "android") return; // Expo Go: remote alerts are not supported
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return;
    if (Platform.OS === "android") {
      await N.setNotificationChannelAsync("default", { name: "ABBA", importance: N.AndroidImportance.DEFAULT });
    }
    let { status } = await N.getPermissionsAsync();
    if (status !== "granted") status = (await N.requestPermissionsAsync()).status;
    if (status !== "granted") return;
    const token: string = (await N.getExpoPushTokenAsync({ projectId })).data;
    if (!token || token === lastToken) return;
    const { error } = await supabase.rpc("save_push_token", { p_token: token, p_platform: Platform.OS });
    if (!error) lastToken = token;
  } catch {
    // Never let alerts break the app.
  }
}

export async function forgetPush(): Promise<void> {
  try {
    if (lastToken) await supabase.rpc("forget_push_token", { p_token: lastToken });
    lastToken = "";
  } catch {
    lastToken = "";
  }
}
