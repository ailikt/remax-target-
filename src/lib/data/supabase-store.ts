import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Store, TableName, Tables } from "./store";
import { supabaseSecretKey } from "../config";

/**
 * GERÇEK veri deposu — Supabase PostgreSQL.
 * Service role anahtarı yalnızca sunucuda kullanılır; her çağrıdan önce uygulama katmanında rol kontrolü yapılır.
 * Tarayıcıdan doğrudan erişimde RLS politikaları (supabase/migrations) geçerlidir.
 */
export class SupabaseStore implements Store {
  private db: SupabaseClient;
  constructor() {
    this.db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, supabaseSecretKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async list<K extends TableName>(table: K, filter?: Partial<Tables[K]>) {
    const out: Tables[K][] = [];
    const page = 1000;
    for (let from = 0; ; from += page) {
      let q = this.db.from(table).select("*").range(from, from + page - 1);
      if (filter) for (const [k, v] of Object.entries(filter)) q = v === null ? q.is(k, null) : q.eq(k, v as string);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      out.push(...((data ?? []) as Tables[K][]));
      if (!data || data.length < page) break;
    }
    return out;
  }

  async get<K extends TableName>(table: K, id: string) {
    const { data, error } = await this.db.from(table).select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return (data as Tables[K]) ?? null;
  }

  async insert<K extends TableName>(table: K, rows: Tables[K][]) {
    if (!rows.length) return;
    const clean = rows.map((r) => { const { password_hash, ...rest } = r as unknown as Record<string, unknown>; void password_hash; return rest; });
    const { error } = await this.db.from(table).insert(clean);
    if (error) throw new Error(error.code === "23505" ? "Yinelenen kayıt (benzersizlik kuralı)" : error.message);
    if (table !== "access_log") await this.bump(); // giriş kayıtları ekranları yenilemesin
  }

  async update<K extends TableName>(table: K, id: string, patch: Partial<Tables[K]>) {
    const { data, error } = await this.db.from(table).update(patch as never).eq("id", id).select("*").single();
    if (error) throw new Error(error.message);
    await this.bump();
    return data as Tables[K];
  }

  async remove<K extends TableName>(table: K, id: string) {
    const { error } = await this.db.from(table).delete().eq("id", id);
    if (error) throw new Error(error.message);
    await this.bump();
  }

  private async bump() {
    await this.db.rpc("bump_data_version");
  }

  async version() {
    const { data } = await this.db.from("app_meta").select("value").eq("key", "data_version").maybeSingle();
    return String(data?.value ?? "0");
  }

  async saveFile(bucket: "avatars" | "documents", name: string, data: Buffer, contentType: string) {
    const { error } = await this.db.storage.from(bucket).upload(name, data, { contentType, upsert: true });
    if (error) throw new Error(error.message);
    return `/api/files/${bucket}/${encodeURIComponent(name)}`;
  }

  async readFile(bucket: "avatars" | "documents", name: string) {
    const { data, error } = await this.db.storage.from(bucket).download(name);
    if (error || !data) return null;
    return { data: Buffer.from(await data.arrayBuffer()), contentType: data.type || "application/octet-stream" };
  }

  /** Supabase Auth'un tuttuğu son giriş zamanları (özellik eklenmeden önceki girişler dahil) */
  async lastSignIns(): Promise<Record<string, string | null>> {
    const out: Record<string, string | null> = {};
    for (let page = 1; page < 20; page++) {
      const { data, error } = await this.db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error || !data) break;
      data.users.forEach((u) => (out[u.id] = u.last_sign_in_at ?? null));
      if (data.users.length < 1000) break;
    }
    return out;
  }

  admin() {
    return this.db.auth.admin;
  }
}
