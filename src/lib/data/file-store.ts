import fs from "node:fs";
import path from "node:path";
import type { Store, TableName, Tables } from "./store";
import { buildDemoSeed } from "./demo-seed";

type DB = { [K in TableName]: Tables[K][] } & { _version: number };

/** DEMO veri deposu — gerçek verilerden tamamen ayrı, yerel JSON dosyası. */
export class FileStore implements Store {
  private dir: string;
  private file: string;
  private cache: DB | null = null;
  private mtime = 0;
  private chain: Promise<unknown> = Promise.resolve();

  constructor(dir?: string) {
    this.dir = dir ?? process.env.DEMO_DATA_DIR ?? (process.env.VERCEL ? "/tmp/target-league-demo" : path.join(process.cwd(), ".data", "demo"));
    this.file = path.join(this.dir, "demo-db.json");
  }

  private load(): DB {
    if (!fs.existsSync(this.file)) {
      fs.mkdirSync(this.dir, { recursive: true });
      const seed = buildDemoSeed() as unknown as DB;
      seed._version = 1;
      fs.writeFileSync(this.file, JSON.stringify(seed));
    }
    const st = fs.statSync(this.file);
    if (!this.cache || st.mtimeMs !== this.mtime) {
      this.cache = JSON.parse(fs.readFileSync(this.file, "utf8")) as DB;
      this.mtime = st.mtimeMs;
    }
    return this.cache;
  }

  private persist(db: DB, bump = true) {
    if (bump) db._version++;
    const tmp = this.file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, this.file);
    this.mtime = fs.statSync(this.file).mtimeMs;
    this.cache = db;
  }

  private write<T>(fn: (db: DB) => T, bump = true): Promise<T> {
    const run = this.chain.then(() => {
      const db = this.load();
      const out = fn(db);
      this.persist(db, bump);
      return out;
    });
    this.chain = run.catch(() => undefined);
    return run;
  }

  reset() {
    if (fs.existsSync(this.file)) fs.rmSync(this.file);
    this.cache = null;
  }

  async list<K extends TableName>(table: K, filter?: Partial<Tables[K]>): Promise<Tables[K][]> {
    const rows = (this.load()[table] ?? []) as Tables[K][];
    const out = filter
      ? rows.filter((r) => Object.entries(filter).every(([k, v]) => (r as unknown as Record<string, unknown>)[k] === v))
      : rows;
    return structuredClone(out);
  }

  async get<K extends TableName>(table: K, id: string) {
    const r = (this.load()[table] as Tables[K][]).find((x) => (x as { id: string }).id === id);
    return r ? structuredClone(r) : null;
  }

  insert<K extends TableName>(table: K, rows: Tables[K][]) {
    return this.write((db) => {
      const arr = (db[table] ??= [] as never) as Tables[K][];
      for (const r of rows) {
        if (arr.some((x) => (x as { id: string }).id === (r as { id: string }).id)) throw new Error(`Yinelenen kayıt: ${table}`);
        arr.push(structuredClone(r));
      }
    }, table !== "access_log"); // giriş kayıtları ekranları yenilemesin
  }

  update<K extends TableName>(table: K, id: string, patch: Partial<Tables[K]>) {
    return this.write((db) => {
      const arr = db[table] as Tables[K][];
      const i = arr.findIndex((x) => (x as { id: string }).id === id);
      if (i < 0) throw new Error("Kayıt bulunamadı");
      arr[i] = { ...arr[i], ...patch };
      return structuredClone(arr[i]);
    });
  }

  remove<K extends TableName>(table: K, id: string) {
    return this.write((db) => {
      (db as unknown as Record<string, unknown[]>)[table] = (db[table] as { id: string }[]).filter((x) => x.id !== id);
    });
  }

  async version() {
    return String(this.load()._version);
  }

  async saveFile(bucket: "avatars" | "documents", name: string, data: Buffer) {
    const d = path.join(this.dir, "uploads", bucket);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, path.basename(name)), data);
    return `/api/files/${bucket}/${encodeURIComponent(path.basename(name))}`;
  }

  async readFile(bucket: "avatars" | "documents", name: string) {
    const p = path.join(this.dir, "uploads", bucket, path.basename(name));
    if (!fs.existsSync(p)) return null;
    const ext = path.extname(p).toLowerCase();
    const types: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".pdf": "application/pdf" };
    return { data: fs.readFileSync(p), contentType: types[ext] ?? "application/octet-stream" };
  }
}
