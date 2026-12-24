// Day 41: accounts the Nova must verify again (three low-view posts in a row).
import { supabase } from "./supabase";

export type Hold = { account_id: string; service: string; handle: string; since: string };

export async function loadMyHolds(): Promise<Hold[]> {
  try {
    const { data, error } = await supabase.rpc("my_holds");
    return error ? [] : ((data ?? []) as Hold[]);
  } catch {
    return [];
  }
}
