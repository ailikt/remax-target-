"use client";
import { useActionState } from "react";
import { saveOwnBirthdayAction } from "@/app/panel/actions";
import { Flash } from "./ui";

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

/** Doğum tarihi olmayan danışmana: gün + ay sorulur (yıl sorulmaz) */
export function BirthdayPrompt({ current }: { current?: string | null }) {
  const [state, action, pending] = useActionState(saveOwnBirthdayAction, null);
  const curMonth = current ? Number(current.slice(5, 7)) : "";
  const curDay = current ? Number(current.slice(8, 10)) : "";
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <div><label className="label" htmlFor="bd-day">Gün</label>
        <select id="bd-day" name="day" required defaultValue={curDay} className="input w-24"><option value="" disabled>Gün</option>{Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select></div>
      <div><label className="label" htmlFor="bd-month">Ay</label>
        <select id="bd-month" name="month" required defaultValue={curMonth} className="input w-36"><option value="" disabled>Ay</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div>
      <button className="btn-gold" disabled={pending}>{pending ? "Kaydediliyor…" : "Kaydet"}</button>
      <div className="basis-full"><Flash msg={state} /></div>
    </form>
  );
}
