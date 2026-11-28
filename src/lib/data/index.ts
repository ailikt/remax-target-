import { dataMode } from "../config";
import type { Store } from "./store";
import { FileStore } from "./file-store";
import { SupabaseStore } from "./supabase-store";

const g = globalThis as unknown as { __tlStore?: Store };

export function getStore(): Store {
  if (!g.__tlStore) g.__tlStore = dataMode() === "supabase" ? new SupabaseStore() : new FileStore();
  return g.__tlStore;
}

/** Testler için */
export function setStore(s: Store) {
  g.__tlStore = s;
}
