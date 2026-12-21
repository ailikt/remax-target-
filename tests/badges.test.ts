import { beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { FileStore } from "@/lib/data/file-store";
import { setStore } from "@/lib/data";
import { getStandings } from "@/lib/services/competition";
import { computeBadges, topBadges } from "@/lib/badges";

beforeEach(() => setStore(new FileStore(fs.mkdtempSync(path.join(os.tmpdir(), "tl-bd-")))));

describe("rozetler", () => {
  it("canlı sıralamadan hesaplanır", async () => {
    const { st } = await getStandings("comp-2026");
    const b = computeBadges(st);
    const leader = st.consultants.find((c) => c.officeRank === 1)!;
    const ids = (id: string) => (b[id] ?? []).map((x) => x.id);
    expect(ids(leader.consultantId)).toContain("ofis-lideri");
    for (const l of st.leagues) {
      const first = st.consultants.find((c) => c.leagueId === l.leagueId && c.leagueRank === 1 && c.revenue > 0);
      if (first) expect(ids(first.consultantId)).toContain("lig-lideri");
    }
    for (const c of st.consultants) {
      expect(ids(c.consultantId).includes("ilk-islem")).toBe(c.txCount >= 1);
      expect(ids(c.consultantId).includes("milyon")).toBe(c.revenue >= 1_000_000);
      expect(ids(c.consultantId).includes("baraj")).toBe(c.meetsLeagueMin && !!c.leagueMin);
    }
    // Yükselen yıldız ve istikrar için yayın gerekir
    expect(Object.values(b).flat().some((x) => x.id === "yukselen" || x.id === "istikrar")).toBe(false);
    expect(topBadges(b[leader.consultantId], 1)[0].id).toBe("ofis-lideri");
  });

  it("yükselen yıldız ve istikrar yayınlanmış haftalardan", async () => {
    const { st } = await getStandings("comp-2026");
    const target = st.consultants.find((c) => c.leagueRank === 2)!;
    // Önceki hafta: herkes aynı, hedef danışman 500.000 TL daha düşük
    const prev = structuredClone(st);
    prev.consultants.forEach((c) => { if (c.consultantId === target.consultantId) c.revenue -= 500_000; });
    const b = computeBadges(st, [prev, st, st]);
    expect(b[target.consultantId].map((x) => x.id)).toContain("yukselen");
    expect(Object.entries(b).filter(([, l]) => l.some((x) => x.id === "yukselen")).map(([id]) => id)).toEqual([target.consultantId]);
    expect(b[target.consultantId].map((x) => x.id)).toContain("istikrar");
  });
});
