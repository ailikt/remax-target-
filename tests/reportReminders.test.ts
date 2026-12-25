import { describe, expect, it } from "vitest";
import { isSunday, pendingReportListings } from "@/lib/reportReminders";
import type { Listing, ListingReport } from "@/lib/types";

const L = (id: string, status: Listing["status"] = "active") => ({ id, consultant_id: "c", title: id, status } as Listing);
const R = (listing_id: string, created: string, ids?: string[]) => ({ listing_id, created_at: created + "T10:00:00Z", listing_ids: ids ?? null } as ListingReport);

describe("pazar hatırlatması", () => {
  it("pazar günü tespiti", () => {
    expect(isSunday("2026-12-27")).toBe(true);
    expect(isSunday("2026-12-28")).toBe(false);
  });
  it("son 7 günde raporsuz aktif ilanlar", () => {
    const ls = [L("a"), L("b"), L("c"), L("d", "closed"), L("e")];
    const rs = [R("a", "2026-12-21"), R("b", "2026-12-20"), R("c", "2026-12-25", ["c", "e"])];
    expect(pendingReportListings(ls, rs, "2026-12-27").map((l) => l.id)).toEqual(["b"]);
  });
});
