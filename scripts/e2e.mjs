// Uçtan uca demo testi: node scripts/e2e.mjs  (BASE_URL varsayılan http://localhost:3100)
// Sunucu ayrı DEMO_DATA_DIR ile, temiz demo verisiyle başlatılmalıdır.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
import ExcelJS from "exceljs";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const OUT = process.env.E2E_OUT ?? fs.mkdtempSync(path.join(os.tmpdir(), "tl-e2e-"));
const results = [];
let failed = 0;

async function step(name, fn) {
  try {
    await fn();
    results.push(`✔ ${name}`); console.log(`✔ ${name}`);
  } catch (e) {
    failed++;
    results.push(`✘ ${name}\n    ${String(e?.message ?? e).split("\n")[0]}`);
    console.log(results[results.length - 1]);
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
ctx.setDefaultTimeout(12000);
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());

const flash = async () => (await page.locator('[data-flash], p[role="alert"]').last().textContent({ timeout: 8000 }))?.trim();
const hasFlash = async (txt) => {
  try { await page.locator('[data-flash], p[role="alert"]').filter({ hasText: txt }).first().waitFor({ timeout: 8000 }); return true; }
  catch { return false; }
};
const goto = async (p) => { await page.goto(BASE + p); await page.waitForLoadState("networkidle"); };
const body = () => page.locator("body").textContent();

async function login(email, pass = "Demo1234!") {
  await page.context().clearCookies();
  await goto("/giris");
  await page.fill("#email", email);
  await page.fill("#password", pass);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/giris")), page.click("button:has-text('Giriş Yap')")]);
}

await step("Hatalı şifre reddedilir", async () => {
  await goto("/giris");
  await page.fill("#email", "admin@demo.targetleague");
  await page.fill("#password", "yanlis");
  await page.click("button:has-text('Giriş Yap')");
  expect((await hasFlash("hatalı")), "hata mesajı yok");
});

await step("Yetkisiz erişim girişe yönlenir", async () => {
  await page.context().clearCookies();
  await goto("/admin");
  expect(page.url().includes("/giris"), "yönlendirme yok: " + page.url());
});

await step("Yönetici girişi + genel bakış", async () => {
  await login("admin@demo.targetleague");
  expect(page.url().endsWith("/admin"), page.url());
  const t = await body();
  expect(t.includes("Yapılacaklar") && t.includes("Ofis Ciro Şampiyonu"), "panel içeriği yok");
  expect(t.includes("Eşitlik"), "Kırmızı lig eşitliği gösterilmiyor");
});

for (const p of ["/admin/danismanlar", "/admin/takimlar", "/admin/islemler", "/admin/ciro", "/admin/aktarim", "/admin/referanslar", "/admin/kararlar", "/admin/yayin", "/admin/yarisma", "/admin/raporlar", "/admin/kayitlar", "/siralama", "/panel"]) {
  await step(`Sayfa açılıyor: ${p}`, async () => {
    const r = await page.goto(BASE + p);
    expect(r.status() === 200, `HTTP ${r.status()}`);
    expect(!(await body()).includes("Application error"), "uygulama hatası");
  });
}

await step("Danışman ekleme (TL029, Mavi Lig, Fırtına)", async () => {
  await goto("/admin/danismanlar");
  const f = page.locator("form").filter({ has: page.locator("button:has-text('Danışman ekle')") });
  await f.locator('[name="code"]').fill("TL029");
  await f.locator('[name="full_name"]').fill("Test Danışman");
  await f.locator('[name="league_id"]').selectOption({ label: "Mavi Lig" });
  await f.locator('[name="team_id"]').selectOption({ label: "Fırtına Takımı" });
  await f.locator("button:has-text('Danışman ekle')").click();
  expect((await hasFlash("eklendi")), "eklenmedi");
});

await step("Aynı danışman kodu ikinci kez eklenemez", async () => {
  const f = page.locator("form").filter({ has: page.locator("button:has-text('Danışman ekle')") });
  await f.locator('[name="code"]').fill("TL029");
  await f.locator('[name="full_name"]').fill("Kopya");
  await f.locator("button:has-text('Danışman ekle')").click();
  expect((await hasFlash("zaten")), "tekrar engellenmedi");
});

let tl029 = "";
await step("Danışman düzenleme + lig kilidi (gerekçesiz değişiklik reddedilir)", async () => {
  await goto("/admin/danismanlar?q=TL029");
  await page.click("a:has-text('Düzenle')");
  await page.waitForURL(/danismanlar\/.+/);
  tl029 = page.url().split("/").pop();
  const f = page.locator("form").filter({ has: page.locator("button:has-text('Değişiklikleri kaydet')") });
  await f.locator('[name="league_id"]').selectOption({ label: "Gladyatör Lig" });
  await f.locator("button:has-text('Değişiklikleri kaydet')").click();
  expect((await hasFlash("sabittir")), "lig kilidi çalışmadı");
  await f.locator('[name="league_id"]').selectOption({ label: "Mavi Lig" });
  await f.locator('[name="phone"]').fill("0555 000 00 00");
  await f.locator("button:has-text('Değişiklikleri kaydet')").click();
  await page.waitForTimeout(300);
  expect((await hasFlash("güncellendi")), "güncellenmedi");
});

await step("Profil fotoğrafı yükleme", async () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const f = page.locator("form").filter({ has: page.locator("button:has-text('Yükle')") });
  await f.locator('[name="photo"]').setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: png });
  await f.locator("button:has-text('Yükle')").click();
  expect((await hasFlash("yüklendi")), "foto yüklenmedi");
  await page.reload();
  expect(await page.locator('img[alt="Test Danışman"]').count() > 0, "foto görünmüyor");
});

await step("Aktiflik: belgesiz onay reddedilir, belgeyle onaylanır", async () => {
  const f = page.locator("form").filter({ has: page.locator("button:has-text('Belgeyle doğrula')") });
  await f.locator("button:has-text('Belgeyle doğrula')").click();
  expect((await hasFlash("belge")), "belgesiz onay engellenmedi");
  await f.locator('[name="document"]').setInputFiles({ name: "aktiflik.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });
  await f.locator("button:has-text('Belgeyle doğrula')").click();
  await page.waitForTimeout(300);
  expect((await hasFlash("doğrulandı")), "onaylanmadı");
});

await step("Danışman hesabı oluşturma", async () => {
  const f = page.locator("form").filter({ has: page.locator("button:has-text('Hesap oluştur')") });
  await f.locator('[name="email"]').fill("tl029@demo.targetleague");
  await f.locator('[name="password"]').fill("TestSifre123");
  await f.locator("button:has-text('Hesap oluştur')").click();
  expect((await hasFlash("kaydedildi")), "hesap oluşmadı");
});

const addTx = async (ref, amount, status = "completed", checks = true) => {
  await goto("/admin/islemler");
  const f = page.locator("#form form");
  await f.locator('[name="consultant_id"]').selectOption({ label: "TL029 · Test Danışman" });
  await f.locator('[name="external_ref"]').fill(ref);
  await f.locator('[name="transaction_date"]').fill("2026-11-20");
  await f.locator('[name="amount"]').fill(String(amount));
  await f.locator('[name="status"]').selectOption(status);
  for (const k of ["title_deed_transferred", "office_share_collected", "documents_verified"]) if (checks) await f.locator(`[name="${k}"]`).check();
  await f.locator("button:has-text('İşlemi kaydet')").click();
  return flash();
};

await step("İşlem ekleme (tamamlanmış, doğrulanmış)", async () => {
  expect((await addTx("E2E-001", 1100000))?.includes("kaydedildi"), "işlem eklenmedi");
});
await step("Aynı işlem numarası ikinci kez eklenemez", async () => {
  expect((await addTx("e2e-001", 1100000))?.includes("zaten kayıtlı"), "tekrar engellenmedi");
});
await step("Kapora işlemi ciroya dahil edilmez", async () => {
  await addTx("E2E-002", 500000, "deposit", false);
  await goto("/admin/islemler?q=E2E-002");
  expect((await body()).includes("Kapora — ciroya dahil edilmez"), "kapora uyarısı yok");
});
await step("İşlem filtreleri (uygunluk=hayır)", async () => {
  await goto("/admin/islemler?uygunluk=hayir");
  const t = await body();
  expect(t.includes("E2E-002") && !t.includes("E2E-001"), "filtre çalışmıyor");
});
await step("Hatalı kaydı düzeltme (tutar güncelleme)", async () => {
  await goto("/admin/islemler?q=E2E-001");
  await page.click("a:has-text('Düzenle')");
  await page.waitForURL(/duzenle=/);
  const f = page.locator("#form form");
  await f.locator('[name="amount"]').fill("1150000");
  await f.locator("button:has-text('İşlemi güncelle')").click();
  expect((await hasFlash("güncellendi")), "güncellenmedi");
});
await step("İşlem iptal + geri alma", async () => {
  await goto("/admin/islemler?q=E2E-002");
  const row = page.locator("tr", { hasText: "E2E-002" });
  await row.locator('[name="reason"]').fill("Test iptal");
  await row.locator("button:has-text('İptal')").click();
  await page.waitForTimeout(500);
  await goto("/admin/islemler?q=E2E-002");
  expect((await body()).includes("İptal: Test iptal"), "iptal edilmedi");
  await page.locator("tr", { hasText: "E2E-002" }).locator("button:has-text('Geri al')").click();
  await page.waitForTimeout(500);
  await goto("/admin/islemler?q=E2E-002");
  expect(!(await body()).includes("İptal: Test iptal"), "geri alınmadı");
});

await step("Manuel toplam: onay kutusu zorunlu; kaydedilir ve çift sayım yapılmaz", async () => {
  await goto("/admin/ciro");
  const f = page.locator("form").filter({ has: page.locator("button:has-text('Toplamı kaydet')") });
  await f.locator('[name="consultant_id"]').selectOption({ index: 1 }); // TL001
  await f.locator('[name="verified_total"]').fill("3200000");
  await f.locator('[name="completed_count"]').fill("5");
  await f.locator('[name="as_of_date"]').fill("2026-11-27");
  await f.locator('[name="confirmed"]').check();
  await f.locator("button:has-text('Toplamı kaydet')").click();
  expect((await hasFlash("kaydedildi")), "toplam kaydedilmedi");
  await goto("/siralama?sekme=ofis&q=TL001");
  expect((await body()).includes("3.200.000 TL"), "toplam ciro sıralamaya yansımadı");
});

await step("Referans ekleme ve onaylama", async () => {
  await goto("/admin/referanslar");
  const f = page.locator("form").filter({ has: page.getByRole("button", { name: "Ekle", exact: true }) });
  await f.locator('[name="referrer_consultant_id"]').selectOption({ label: "Melis Tunç" });
  await f.locator('[name="recruit_name"]').fill("E2E Yeni Danışman");
  await f.locator('[name="recruit_join_date"]').fill("2026-11-27");
  await f.getByRole("button", { name: "Ekle", exact: true }).click();
  expect((await hasFlash("eklendi")), "referans eklenmedi");
  await page.reload();
  await page.locator("tr", { hasText: "E2E Yeni Danışman" }).locator("button:has-text('Onayla')").click();
  await page.locator("tr", { hasText: "E2E Yeni Danışman" }).locator(".badge", { hasText: "Onaylandı" }).waitFor();
  await page.reload();
  expect((await body()).includes("Melis Tunç: 4/4"), "referans hedefi güncellenmedi");
  // bekleyen 'Derya Ay' hâlâ bekliyor
});

await step("Eşitlik → yönetim kararı (Kırmızı Lig)", async () => {
  await goto("/admin/kararlar");
  const f = page.locator("form").filter({ has: page.locator("button:has-text('Kararı kaydet')") }).first();
  await f.locator('[name="winner_id"]').selectOption({ label: "İrem Güneş" });
  await f.locator('[name="note"]').fill("E2E yönetim kurulu kararı");
  await f.locator("button:has-text('Kararı kaydet')").click();
  await page.getByText("Karar: İrem Güneş").waitFor();
  await goto("/siralama");
  expect((await body()).includes("Eşitlik yönetim kararıyla çözüldü"), "karar sıralamaya yansımadı");
});

await step("Takım oluşturma ve düzenleme", async () => {
  await goto("/admin/takimlar");
  const f = page.locator("form").filter({ has: page.locator("button:has-text('Oluştur')") });
  await f.locator('[name="name"]').fill("E2E Takımı");
  await f.locator("button:has-text('Oluştur')").click();
  expect((await hasFlash("kaydedildi")), "takım oluşmadı");
  await page.reload();
  expect((await body()).includes("E2E Takımı"), "takım listede yok");
  expect((await body()).includes("Takım lideri belirlenmemiş"), "lider uyarısı yok");
});

await step("Haftalık sıralama yayınlama + arşiv", async () => {
  await goto("/admin/yayin");
  await page.fill('[name="label"]', "E2E Haftası");
  await page.click("button:has-text('Yayınla')");
  expect((await hasFlash("yayınlandı")), "yayınlanmadı");
  await page.reload();
  const t = await body();
  expect(t.includes("E2E Haftası") && t.includes("Güncel yayın") && t.includes("Arşiv"), "arşiv durumu hatalı");
  await page.locator("tr", { hasText: "3. Hafta" }).locator("a:has-text('Görüntüle')").click();
  await page.waitForLoadState("networkidle");
  expect((await body()).includes("Yayınlanmış hafta: 3. Hafta"), "arşiv görüntülenemedi");
});

// --------------- Excel aktarımı
const dl = async (href) => {
  const [d] = await Promise.all([page.waitForEvent("download"), page.click(`a[href="${href}"]`)]);
  const p = path.join(OUT, d.suggestedFilename());
  await d.saveAs(p);
  return p;
};

let totalsFile = "";
await step("Toplam ciro şablonu indirme + düzenleme + ön izleme", async () => {
  await goto("/admin/aktarim");
  const p = await dl("/api/sablon/toplam");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(p);
  const ws = wb.worksheets[0];
  expect(ws.getRow(1).values.includes("Toplam Sezon Cirosu") && ws.getRow(1).values.includes("Onaylı Referans Sayısı"), "şablon sütunları eksik");
  ws.eachRow((row, i) => {
    if (i === 1) return;
    if (row.getCell(1).value === "TL020") { row.getCell(5).value = 1_050_000; row.getCell(6).value = 3; }
    if (row.getCell(1).value === "TL021") row.getCell(5).value = "abc";
  });
  ws.addRow(["XX999", "Bilinmeyen", "Mavi Lig", "", 100000, 1, "Aktif", 0]);
  totalsFile = path.join(OUT, "toplam-test.xlsx");
  await wb.xlsx.writeFile(totalsFile);
  const f = page.locator("form").filter({ has: page.locator('input[value="totals"]') });
  await f.locator('[name="file"]').setInputFiles(totalsFile);
  await f.locator('[name="as_of_date"]').fill("2026-11-27");
  await f.locator('[name="confirmed"]').check();
  await Promise.all([page.waitForURL(/onizleme=/), f.locator("button:has-text('Ön izleme oluştur')").click()]);
  await page.getByText("· ön izleme").first().waitFor();
  await page.locator("table").first().waitFor();
  const t = await body();
  expect(t.includes("Onay bekliyor — veritabanı henüz değişmedi"), "ön izleme yok");
  expect(t.includes("Danışman kodu sistemde bulunamadı"), "eşleşmeyen bildirilmedi");
  expect(t.includes("Toplam sezon cirosu geçersiz"), "hatalı satır bildirilmedi");
  expect(t.includes("Güncellenecek: 1"), "güncelleme sayısı hatalı: " + t.match(/Güncellenecek: \d+/));
});
await step("Ön izleme onaylanınca uygulanır", async () => {
  await page.click("button:has-text('Onayla ve uygula')");
  await page.locator(".badge", { hasText: "Uygulandı" }).first().waitFor();
  await goto("/siralama?sekme=ofis&q=TL020");
  expect((await body()).includes("1.050.000 TL"), "ciro güncellenmedi");
});
await step("Aynı dosya ikinci kez uygulanamaz (çift sayım engeli)", async () => {
  await goto("/admin/aktarim");
  const f = page.locator("form").filter({ has: page.locator('input[value="totals"]') });
  await f.locator('[name="file"]').setInputFiles(totalsFile);
  await f.locator('[name="confirmed"]').check();
  await Promise.all([page.waitForURL(/onizleme=/), f.locator("button:has-text('Ön izleme oluştur')").click()]);
  await page.getByText("· ön izleme").first().waitFor();
  await page.locator("table").first().waitFor();
  expect((await body()).includes("daha önce uygulandı"), "tekrar uyarısı yok");
  expect(await page.locator("button:has-text('Onayla ve uygula')").isDisabled(), "uygula butonu kapalı değil");
  await page.click("button:has-text('İptal et')");
  await page.locator(".badge", { hasText: "İptal edildi" }).first().waitFor();
});
await step("Doğrulama onayı olmadan toplam aktarımı yapılamaz", async () => {
  await goto("/admin/aktarim");
  const f = page.locator("form").filter({ has: page.locator('input[value="totals"]') });
  await f.locator('[name="file"]').setInputFiles(totalsFile);
  await f.evaluate((el) => el.querySelector('[name="confirmed"]').removeAttribute("required"));
  await f.locator("button:has-text('Ön izleme oluştur')").click();
  expect((await hasFlash("zorunludur")), "onay zorunluluğu çalışmadı");
});

await step("İşlem aktarımı (CSV): tekrar eden ve kayıtlı işlemler atlanır", async () => {
  await goto("/admin/aktarim");
  const csv = "İşlem No;Danışman Kodu;İşlem Tarihi;Ciro (TL);Durum;Tapu Devri;Ofis Payı Tahsil;Belge Doğrulandı;Açıklama\n" +
    "CSV-1;TL023;25.11.2026;600.000;Tamamlandı;Evet;Evet;Evet;Satış\n" +
    "CSV-1;TL023;25.11.2026;600.000;Tamamlandı;Evet;Evet;Evet;Tekrar\n" +
    "E2E-001;TL029;20.11.2026;1.150.000;Tamamlandı;Evet;Evet;Evet;Sistemde var\n" +
    "CSV-2;TL023;26.11.2026;200.000;Kapora;Hayır;Hayır;Hayır;Kapora\n" +
    "CSV-3;ZZ1;26.11.2026;200.000;Tamamlandı;Evet;Evet;Evet;Bilinmeyen\n";
  const p = path.join(OUT, "islemler.csv");
  fs.writeFileSync(p, "﻿" + csv);
  const f = page.locator("form").filter({ has: page.locator('input[value="transactions"]') });
  await f.locator('[name="file"]').setInputFiles(p);
  await Promise.all([page.waitForURL(/onizleme=/), f.locator("button:has-text('Ön izleme oluştur')").click()]);
  await page.getByText("· ön izleme").first().waitFor();
  await page.locator("table").first().waitFor();
  const t = await body();
  expect(t.includes("Eklenecek: 2"), "eklenecek sayısı hatalı " + t.match(/Eklenecek: \d+/));
  expect(t.includes("Tekrar · atlanacak: 2"), "tekrarlar yakalanmadı");
  expect(t.includes("Eşleşmedi: 1"), "eşleşmeyen yakalanmadı");
  expect(t.includes("ciroya DAHİL EDİLMEZ"), "kapora uyarısı yok");
  await page.click("button:has-text('Onayla ve uygula')");
  await page.locator(".badge", { hasText: "Uygulandı" }).first().waitFor();
  await goto("/siralama?sekme=ofis&q=TL023");
  expect((await body()).includes("1.030.000 TL"), "işlem cirosu eklenmedi (430k+600k)");
});

await step("Kurallar ve ödüller düzenlenir, ekranlara yansır", async () => {
  await goto("/admin/yarisma");
  await page.fill('[name="office_prize"]', "iPhone 18 Pro Max 1TB");
  await page.click("button:has-text('Kuralları kaydet')");
  expect((await hasFlash("kaydedildi")), "kurallar kaydedilmedi");
  await goto("/siralama");
  expect((await body()).includes("iPhone 18 Pro Max 1TB"), "ödül yansımadı");
});
await step("Sezon bitmeden sonuçlar kesinleştirilemez", async () => {
  await goto("/admin/yarisma");
  await page.selectOption('[name="status"]', "finalized");
  await page.click("button:has-text('Kuralları kaydet')");
  expect((await hasFlash("kesinleştirilemez")), "engel yok");
});
await step("Yeni yarışma oluşturma (kalıcı platform) + geri dönüş", async () => {
  await goto("/admin/yarisma");
  const f = page.locator("form").filter({ has: page.locator("button:has-text('Oluştur (taslak)')") });
  await f.locator('[name="name"]').fill("Bahar Kupası 2027");
  await f.locator('[name="start_date"]').fill("2027-03-01");
  await f.locator('[name="end_date"]').fill("2027-05-31");
  await f.locator('[name="copy_participants"]').check();
  await f.locator("button:has-text('Oluştur (taslak)')").click();
  expect((await hasFlash("oluşturuldu")), "oluşmadı");
  await goto("/admin");
  expect((await body()).includes("Bahar Kupası 2027"), "yeni yarışmaya geçilmedi");
  await page.selectOption('aside select[name="id"]', { label: "Şampiyonlar Sezonu 2026–2027" });
  await page.click("button:has-text('Değiştir')");
  await page.waitForLoadState("networkidle");
  await goto("/admin");
  expect((await body()).includes("Şampiyonlar Sezonu 2026–2027"), "geri dönülemedi");
});

await step("Excel ve PDF raporları", async () => {
  await goto("/admin/raporlar");
  const x = await dl("/api/rapor/excel");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(x);
  expect(wb.worksheets.map((w) => w.name).includes("Ofis Sıralaması"), "excel sayfaları eksik");
  const p = await dl("/api/rapor/pdf");
  expect(fs.readFileSync(p).subarray(0, 4).toString() === "%PDF", "PDF değil");
});

await step("Denetim kayıtları yöneticiyi ve tarihi gösterir", async () => {
  await goto("/admin/kayitlar?q=transaction");
  const t = await body();
  expect(t.includes("Demo Yönetici") && t.includes("transaction.create"), "denetim kaydı yok");
});

await page.screenshot({ path: path.join(OUT, "admin.png"), fullPage: false });
await goto("/siralama?sekme=takim");
await page.screenshot({ path: path.join(OUT, "teams.png"), fullPage: false });

// --------------- Danışman
await step("Danışman girişi: kendi paneli", async () => {
  await login("tl029@demo.targetleague", "TestSifre123");
  expect(page.url().endsWith("/panel"), page.url());
  const t = await body();
  expect(t.includes("Test Danışman") && t.includes("1.150.000 TL"), "kişisel ciro yok");
  expect(t.includes("Yarışma katılım şartları") && t.includes("Takımın ödül uygunluk durumu"), "bölümler eksik");
  expect(t.includes("Kapora — ciroya dahil edilmez"), "ciro detayı yok");
});
await step("Danışman yönetim paneline ve raporlara erişemez", async () => {
  await goto("/admin");
  expect(page.url().endsWith("/panel"), "admin erişimi engellenmedi");
  const r = await page.request.get(BASE + "/api/rapor/excel");
  expect(r.status() === 403, "rapor erişimi engellenmedi: " + r.status());
  const r2 = await page.request.get(BASE + "/api/sablon/toplam");
  expect(r2.status() === 403, "şablon erişimi engellenmedi");
});
await step("Danışman başka danışmanın panelini göremez (?danisman= yok sayılır)", async () => {
  await goto("/panel?danisman=c-TL001");
  expect((await body()).includes("Test Danışman"), "başka danışman görüntülendi");
});
await page.screenshot({ path: path.join(OUT, "panel.png"), fullPage: true });

await step("Sıralama sekmeleri ve filtreler", async () => {
  for (const s of ["genel", "ofis", "lig", "takim", "referans"]) {
    await goto(`/siralama?sekme=${s}`);
    expect(!(await body()).includes("Application error"), s);
  }
  await goto("/siralama?sekme=ofis&lig=lg-gladyator");
  const t = await body();
  expect(t.includes("Deniz Aksoy") && !t.includes("Melis Tunç"), "lig filtresi çalışmıyor");
});

await step("Mobil görünüm", async () => {
  const m = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await m.context().addCookies(await ctx.cookies());
  await m.goto(BASE + "/panel");
  await m.waitForLoadState("networkidle");
  const w = await m.evaluate(() => document.documentElement.scrollWidth);
  await m.screenshot({ path: path.join(OUT, "mobile.png"), fullPage: false });
  expect(w <= 392, "yatay taşma: " + w);
  await m.close();
});

await step("TV modu (16:9, otomatik geçiş)", async () => {
  const tv = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await tv.context().addCookies(await ctx.cookies());
  await tv.goto(BASE + "/tv?sure=3");
  await tv.waitForLoadState("networkidle");
  await tv.screenshot({ path: path.join(OUT, "tv-1.png") });
  const first = await tv.locator(".opacity-100 .h-display.text-7xl").first().innerText();
  await tv.waitForTimeout(4200);
  const second = await tv.locator(".opacity-100 .h-display.text-7xl").first().innerText();
  await tv.screenshot({ path: path.join(OUT, "tv-2.png") });
  expect(first !== second, `slayt değişmedi (${first})`);
  await tv.close();
});

await step("Tarayıcıda JS hatası yok", async () => expect(errors.length === 0, errors.join(" | ")));

await browser.close();
console.log(results.join("\n"));
console.log(`\n${results.length - failed}/${results.length} adım başarılı · ekran görüntüleri: ${OUT}`);
process.exit(failed ? 1 : 0);
