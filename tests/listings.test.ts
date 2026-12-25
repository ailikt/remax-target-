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

    // Haftalık toplu güncelleme: portal tablosu + sayılar + çoklu pazarlama + notlar
    const wk = form({ listing_id: l.id, as_of: "2026-12-13", st_remax_ref: "P1", st_remax_views: "1.631", st_hepsiemlak_views: "817" });
    await L.saveWeekly(u1, wk);
    const wk2 = form({ listing_id: l.id, as_of: "2026-12-20", st_remax_ref: "P1", st_remax_views: "1663", st_hepsiemlak_views: "849", st_hepsiemlak_fav: "0", st_hepsiemlak_note: "Telefon 2",
      cnt_call: "5", cnt_showing: "6", cnt_whatsapp: "23", offer_amount: "700.000", offer_status: "countered", txt_feedback: "Fiyatı yüksek buldular", txt_marketing_note: "23 WhatsApp mesajı geldi" });
    wk2.append("mk", "photo"); wk2.append("mk", "social");
    const res = await L.saveWeekly(u1, wk2);
    expect(res).toEqual({ statCount: 2, actCount: 8 });
    await L.saveWeekly(u1, form({ listing_id: l.id, as_of: "2026-12-20", st_remax_views: "1670" })); // aynı gün düzeltme → üzerine yazar
    await expect(L.saveWeekly(u1, form({ listing_id: l.id }))).rejects.toThrow(/bilgi/);
    await expect(L.saveWeekly(u2, wk2)).rejects.toThrow(/yetki/);
    const l2 = await L.saveListing(u1, form({ title: "İkinci arsa", owner_name: "Ayşe" }));
    const lOther = await L.saveListing(u2, form({ title: "Başkasının ilanı" }));
    const multi = form({ listing_id: l.id, period_start: "2026-12-14", period_end: "2026-12-20" });
    multi.append("listing_ids", l2.id); multi.append("listing_ids", lOther.id);
    const mr = await L.createReport(u1, multi);
    const mp = (await L.publicReport(mr.token))!;
    expect(mp.items.map((x) => x.listing.title)).toEqual(["Test 3+1", "İkinci arsa"]); // başkasının ilanı eklenemez
    const remax = mp.items[0].stats.rows.find((x) => x.platform.id === "remax")!;
    expect(remax.cur!.views).toBe(1670);
    expect(remax.viewsDiff).toBe(39);
    expect(mp.items[0].stats.rows.find((x) => x.platform.id === "hepsiemlak")!.viewsDiff).toBe(32);
    expect(mp.items[0].activities.filter((a) => a.kind === "whatsapp")[0].quantity).toBe(23);

    // Linkten ekleme (ağ yerine sahte okuyucu)
    const fake = async (url: string) => ({ url, platform: url.includes("emlakjet") ? "emlakjet" : "hepsiemlak", title: "Bostanlı Satılık 3+1", price: 8500000, kind: "sale" as const, district: "İzmir, Karşıyaka", portfolio_no: null, ref: url.includes("emlakjet") ? "19699860" : "134354-3338" });
    const { listing: ll } = await L.addListingFromLink(u1, form({ url: "https://www.hepsiemlak.com/x/134354-3338", owner_name: "Gülsüm", owner_phone: "05321112233" }), fake);
    expect(ll).toMatchObject({ title: "Bostanlı Satılık 3+1", price: 8500000, district: "İzmir, Karşıyaka", owner_name: "Gülsüm", consultant_id: c1.id });
    await L.attachListingLink(u1, form({ listing_id: ll.id, url: "https://www.emlakjet.com/ilan/x-19699860" }), fake);
    const refs = (await getStore().list("listing_stats", { listing_id: ll.id })).map((x) => `${x.platform}:${x.ref}`).sort();
    expect(refs).toEqual(["emlakjet:19699860", "hepsiemlak:134354-3338"]);
    await expect(L.attachListingLink(u2, form({ listing_id: ll.id, url: "https://www.emlakjet.com/ilan/x-1" }), fake)).rejects.toThrow(/yetki/);

    await L.revokeReport(u1, r.id);
    expect(await L.publicReport(r.token)).toBeNull();

    await L.deleteListing(u1, l.id);
    expect(await getStore().list("listing_activities", { listing_id: l.id })).toHaveLength(0);
  });
});
