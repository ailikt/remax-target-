import JSZip from "jszip";

/**
 * Yedek .xlsx okuyucu. ExcelJS'in açamadığı, standart dışı kaydedilmiş dosyalar için
 * (tablet/telefon uygulamaları, "Strict" biçim, ad alanı önekli XML, farklı dosya yolları).
 * Yalnızca ilk sayfanın hücre değerlerini okur.
 */
type Cell = string | number | boolean | null;

const decode = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&amp;/g, "&");

const attr = (tag: string, name: string) => tag.match(new RegExp(`(?:^|\\s)(?:\\w+:)?${name}\\s*=\\s*"([^"]*)"`))?.[1];

/** <t> parçalarını birleştirir (zengin metin, fonetik <rPh> hariç) */
const texts = (xml: string) => {
  const clean = xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "");
  return [...clean.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => decode(m[1])).join("");
};

function resolve(base: string, target: string) {
  if (target.startsWith("/")) return target.slice(1);
  const parts = base.split("/").slice(0, -1);
  for (const seg of target.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg && seg !== ".") parts.push(seg);
  }
  return parts.join("/");
}

function rels(xml: string | undefined, base: string) {
  const out: { id: string; type: string; target: string }[] = [];
  for (const m of (xml ?? "").matchAll(/<(?:\w+:)?Relationship\b([^>]*)\/?>/g)) {
    const id = attr(m[1], "Id"), type = attr(m[1], "Type") ?? "", target = attr(m[1], "Target");
    if (id && target) out.push({ id, type, target: resolve(base, target) });
  }
  return out;
}

function colIndex(ref: string) {
  const letters = ref.match(/^[A-Z]+/i)?.[0].toUpperCase() ?? "";
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export async function readXlsxLite(buf: Buffer): Promise<Cell[][]> {
  const zip = await JSZip.loadAsync(buf);
  const names = Object.keys(zip.files);
  const find = (path: string) => names.find((n) => n.replace(/^\//, "").toLowerCase() === path.toLowerCase());
  const read = async (path: string | undefined) => (path && find(path) ? zip.file(find(path)!)!.async("string") : undefined);

  const root = rels(await read("_rels/.rels"), "");
  let wbPath = root.find((r) => /officeDocument$/i.test(r.type))?.target;
  if (!wbPath || !find(wbPath)) wbPath = names.find((n) => /(^|\/)workbook\d*\.xml$/i.test(n));
  if (!wbPath) throw new Error("not-xlsx");
  const wbXml = (await read(wbPath))!;
  const wbDir = wbPath.split("/").slice(0, -1).join("/");
  const wbRels = rels(await read(`${wbDir ? wbDir + "/" : ""}_rels/${wbPath.split("/").pop()}.rels`), wbPath);

  const firstSheet = wbXml.match(/<(?:\w+:)?sheet\b([^>]*)\/?>/)?.[1];
  const rid = firstSheet ? attr(firstSheet, "id") : undefined;
  let sheetPath = wbRels.find((r) => r.id === rid)?.target;
  if (!sheetPath || !find(sheetPath)) sheetPath = names.filter((n) => /worksheets\/sheet\d*\.xml$/i.test(n)).sort()[0];
  if (!sheetPath) throw new Error("not-xlsx");

  const ssPath = wbRels.find((r) => /sharedStrings$/i.test(r.type))?.target ?? names.find((n) => /sharedStrings\.xml$/i.test(n));
  const ssXml = await read(ssPath);
  const shared = ssXml ? [...ssXml.matchAll(/<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/g)].map((m) => texts(m[1])) : [];

  const sheetXml = (await read(sheetPath))!;
  const rows: Cell[][] = [];
  let auto = 0;
  for (const rm of sheetXml.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    const rAttr = attr(rm[1], "r");
    const rIdx = rAttr ? Number(rAttr) - 1 : auto;
    auto = rIdx + 1;
    const row: Cell[] = [];
    let col = 0;
    for (const cm of (rm[2] ?? "").matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const ref = attr(cm[1], "r");
      const c = ref ? colIndex(ref) : col;
      col = c + 1;
      const t = attr(cm[1], "t");
      const inner = cm[2] ?? "";
      const v = inner.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1];
      let val: Cell = null;
      if (t === "s") val = v !== undefined ? shared[Number(v)] ?? null : null;
      else if (t === "inlineStr") val = texts(inner);
      else if (t === "str" || t === "e") val = v !== undefined ? decode(v) : null;
      else if (t === "b") val = v === "1";
      else if (v !== undefined && v !== "") { const n = Number(v); val = Number.isFinite(n) ? n : decode(v); }
      row[c] = val;
    }
    rows[rIdx] = Array.from(row, (x) => x ?? null);
  }
  return Array.from(rows, (r) => r ?? []);
}
