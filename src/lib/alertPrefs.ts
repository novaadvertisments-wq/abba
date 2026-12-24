// One switch per person for phone pop-up alerts. The server enforces it; alerts still show inside the app.
import { registerForPush } from "./push";
import { supabase } from "./supabase";

export async function loadAlertPref(): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("my_alert_pref");
    return error ? true : data !== false;
  } catch {
    return true;
  }
}

export async function saveAlertPref(on: boolean): Promise<boolean> {
  try {
    const { error } = await supabase.rpc("set_alert_pref", { p_on: on });
    if (error) return false;
    if (on) void registerForPush();
    return true;
  } catch {
    return false;
  }
}
