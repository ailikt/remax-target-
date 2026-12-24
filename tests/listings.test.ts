import { beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { FileStore } from "@/lib/data/file-store";
import { getStore, setStore } from "@/lib/data";
import * as L from "@/lib/services/listings";
import type { SessionUser } from "@/lib/auth/session";

beforeEach(() => setStore(new FileStore(fs.mkdtempSync(path.join(os.tmpdir(), "tl-il-")))));
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

describe("ilan raporları", () => {
  it("yetki, faaliyet, rapor ve gizlilik", async () => {
    const [c1, c2] = (await getStore().list("consultants")).sort((a, b) => a.code.localeCompare(b.code));
    const u1: SessionUser = { id: "u1", email: "a", role: "consultant", consultant_id: c1.id, display_name: c1.full_name };
    const u2: SessionUser = { id: "u2", email: "b", role: "consultant", consultant_id: c2.id, display_name: c2.full_name };
    const broker: SessionUser = { id: "u3", email: "c", role: "viewer", consultant_id: null, display_name: "Broker" };
    const l = await L.saveListing(u1, form({ title: "Test 3+1", owner_name: "Ayşe", owner_phone: "+90 532 111 22 33", price: "8.500.000" }));
    expect(l.owner_phone).toBe("0532 111 22 33");
    expect(l.price).toBe(8500000);
    await expect(L.saveListing(u1, form({ title: "X", owner_phone: "123" }))).rejects.toThrow(/telefon/);

    expect(await L.loadListing(u2, l.id)).toBeNull();
    expect(await L.loadListing(broker, l.id)).not.toBeNull();
    await expect(L.addActivity(u2, form({ listing_id: l.id, kind: "call", quantity: "3" }))).rejects.toThrow(/yetki/);
    await expect(L.addActivity(broker, form({ listing_id: l.id, kind: "call", quantity: "3" }))).rejects.toThrow(/yetki/);

    await L.addActivity(u1, form({ listing_id: l.id, kind: "call", quantity: "3", activity_date: "2026-12-20" }));
    await L.addActivity(u1, form({ listing_id: l.id, kind: "showing", quantity: "2", activity_date: "2026-12-21" }));
    await L.addActivity(u1, form({ listing_id: l.id, kind: "call", quantity: "9", activity_date: "2026-11-01" }));
    await expect(L.addActivity(u1, form({ listing_id: l.id, kind: "offer" }))).rejects.toThrow(/zorunlu/);
    await L.addActivity(u1, form({ listing_id: l.id, kind: "price", amount: "8.200.000", activity_date: "2026-12-21" }));
    expect((await getStore().get("listings", l.id))!.price).toBe(8200000);

    const r = await L.createReport(u1, form({ listing_id: l.id, period_start: "2026-12-15", period_end: "2026-12-21" }));
    const pub = await L.publicReport(r.token, { countView: true });
    expect(pub!.activities.map((a) => a.kind)).toEqual(["call", "showing", "price"]);
    expect(pub!.sinceStart).toHaveLength(4);
    expect((await getStore().get("listing_reports", r.id))!.view_count).toBe(1);
    expect(await L.publicReport("yanlis-anahtar-xxxxxxxxxxxx")).toBeNull();

    await L.revokeReport(u1, r.id);
    expect(await L.publicReport(r.token)).toBeNull();

    await L.deleteListing(u1, l.id);
    expect(await getStore().list("listing_activities", { listing_id: l.id })).toHaveLength(0);
  });
});
