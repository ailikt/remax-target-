"use client";
import { startTransition, useActionState, useRef, useState } from "react";
import Link from "next/link";
import { saveProfileAction } from "@/app/profil/actions";
import { Flash } from "./ui";

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

/** Telefondan gelen büyük fotoğrafı tarayıcıda 800px kare JPEG'e küçültür (hızlı yükleme) */
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const side = Math.min(bmp.width, bmp.height);
    const out = Math.min(800, side);
    const canvas = document.createElement("canvas");
    canvas.width = out; canvas.height = out;
    canvas.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], "profil.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file; // HEIC vb. okunamazsa olduğu gibi gönder
  }
}

export function ProfileForm({ name, photoUrl, birthDate, email, phone, licenseNo, first }: { name: string; photoUrl: string | null; birthDate: string | null; email: string | null; phone: string | null; licenseNo?: string | null; first: boolean }) {
  const [state, action, pending] = useActionState(saveProfileAction, null);
  const [preview, setPreview] = useState<string | null>(photoUrl);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("");

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    const small = await shrink(f);
    try { const dt = new DataTransfer(); dt.items.add(small); e.target.files = dt.files; } catch { /* eski tarayıcı: orijinal dosya gider */ }
    setPreview(URL.createObjectURL(small));
    setBusy(false);
  }

  return (
    <form
      // Form elle gönderilir: React'in otomatik form sıfırlaması hata durumunda girilenleri silmesin
      onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}
      className="space-y-6">
      <div className="flex flex-col items-center gap-3">
        <button type="button" onClick={() => fileRef.current?.click()} className="group relative" aria-label="Profil fotoğrafı seç">
          {preview
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={preview} alt="Profil fotoğrafı" className="h-32 w-32 rounded-full object-cover ring-4 ring-gold-400" />
            : <div className="flex h-32 w-32 items-center justify-center rounded-full bg-navy-800 text-4xl font-bold text-gold-300 ring-4 ring-gold-500/50">{initials}</div>}
          <span className="absolute -bottom-1 -right-1 flex h-10 w-10 items-center justify-center rounded-full bg-gold-500 text-lg text-[#050c1f] shadow-lg">📷</span>
        </button>
        <input ref={fileRef} type="file" name="photo" accept="image/*" onChange={onPick} className="sr-only" />
        <button type="button" onClick={() => fileRef.current?.click()} className="btn-ghost btn-sm">{busy ? "Hazırlanıyor…" : preview ? "Fotoğrafı değiştir" : "Fotoğraf ekle"}</button>
        <p className="text-center text-xs text-white/50">Yüzünüzün net göründüğü bir fotoğraf seçin. Sıralamalarda ve kutlama kartlarında kullanılır.</p>
      </div>

      <div>
        <span className="label">Doğum gününüz</span>
        <div className="flex gap-2">
          <select name="day" required defaultValue={birthDate ? Number(birthDate.slice(8, 10)) : ""} className="input w-24" aria-label="Gün">
            <option value="" disabled>Gün</option>{Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
          <select name="month" required defaultValue={birthDate ? Number(birthDate.slice(5, 7)) : ""} className="input flex-1" aria-label="Ay">
            <option value="" disabled>Ay</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <p className="mt-1 text-xs text-white/40">Yalnızca gün ve ay; yaşınız sorulmaz, gösterilmez.</p>
      </div>

      <div>
        <label className="label" htmlFor="pf-email">E-posta adresiniz</label>
        <input id="pf-email" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={email ?? ""} placeholder="ad.soyad@remax.com.tr" className="input w-full" />
      </div>

      <div>
        <label className="label" htmlFor="pf-phone">Cep telefonunuz</label>
        <input id="pf-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required defaultValue={phone ?? ""} placeholder="0532 123 45 67" className="input w-full" />
      </div>

      <div>
        <label className="label" htmlFor="pf-lic">Yetki belgesi no <span className="normal-case text-white/40">(isteğe bağlı)</span></label>
        <input id="pf-lic" name="license_no" maxLength={40} defaultValue={licenseNo ?? ""} placeholder="Ör. 3504571-046" className="input w-full" />
      </div>

      <p className="text-xs text-white/40">E-posta, telefon ve yetki belgesi numaranız ofis yönetimi tarafından ve mal sahiplerine gönderdiğiniz ilan raporlarında iletişim bilgisi olarak görünür. Giriş bilgileriniz (kullanıcı adı ve şifre) değişmez.</p>

      <Flash msg={state} />
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-gold flex-1" disabled={pending || busy}>{pending ? "Kaydediliyor…" : "Kaydet"}</button>
        {state?.ok
          ? <Link href="/panel" className="btn-ghost flex-1 text-center">Panelime git →</Link>
          : !first && <Link href="/panel" className="btn-ghost">Vazgeç</Link>}
      </div>
    </form>
  );
}
