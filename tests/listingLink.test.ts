import { describe, expect, it } from "vitest";
import { checkUrl, parseListingHtml } from "@/lib/services/listingLink";

describe("ilan linki", () => {
  it("yalnızca emlak portallarına izin verir", () => {
    expect(() => checkUrl("https://evil.com/x")).toThrow(/desteklenmiyor/);
    expect(() => checkUrl("https://hepsiemlak.com.evil.com/x")).toThrow(/desteklenmiyor/);
    expect(() => checkUrl("http://169.254.169.254/")).toThrow();
    expect(() => checkUrl("https://www.hepsiemlak.com:8443/x")).toThrow();
    expect(checkUrl("https://www.sahibinden.com/ilan/x").platform).toBe("sahibinden");
  });
  it("JSON-LD ve og etiketlerinden bilgi çıkarır", () => {
    const html = `<html><head><title>x</title><meta property="og:title" content="Bostanlı Deniz Manzaralı Satılık 3+1 Daire | hepsiemlak">
      <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Product","name":"Bostanlı","offers":{"@type":"Offer","price":"8500000","priceCurrency":"TRY"}},
      {"@type":"BreadcrumbList","itemListElement":[{"name":"Emlak"},{"name":"İzmir"},{"name":"Karşıyaka"},{"name":"Bostanlı"},{"name":"Satılık Daire"}]}]}</script></head></html>`;
    const r = parseListingHtml(html, "https://www.hepsiemlak.com/izmir-karsiyaka-bostanli-satilik/daire/134354-3338");
    expect(r).toMatchObject({ platform: "hepsiemlak", title: "Bostanlı Deniz Manzaralı Satılık 3+1 Daire", price: 8500000, kind: "sale", district: "İzmir, Karşıyaka, Bostanlı", ref: "134354-3338" });
  });
  it("metin fiyatı, kiralık ve portföy no", () => {
    const html = `<meta name="description" content="Kiralık 2+1 daire 25.000 TL"><title>Alsancak Kiralık 2+1 - RE/MAX Target</title><div>Portföy No: P53168223</div>`;
    const r = parseListingHtml(html, "https://www.remax.com.tr/portfoy/alsancak-kiralik");
    expect(r).toMatchObject({ title: "Alsancak Kiralık 2+1", price: 25000, kind: "rent", portfolio_no: "P53168223", ref: "P53168223" });
    expect(parseListingHtml("<title>Arsa</title>", "https://www.emlakjet.com/ilan/banaz-tarla-19699860").ref).toBe("19699860");
  });
});
