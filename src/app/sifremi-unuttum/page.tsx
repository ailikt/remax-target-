import Link from "next/link";
import { Crest } from "@/components/Brand";
import { ResetForm } from "./ResetForm";

export const dynamic = "force-dynamic";
export default function ForgotPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Crest className="mx-auto h-16 w-16" />
          <h1 className="h-display mt-4 text-3xl font-bold">Şifremi unuttum</h1>
          <p className="mt-2 text-sm text-white/60">Talebiniz yönetime iletilir; size geçici bir şifre verilir.</p>
        </div>
        <div className="card-gold p-6"><ResetForm /></div>
        <p className="mt-4 text-center text-sm"><Link href="/giris" className="text-gold-300 underline">← Giriş ekranına dön</Link></p>
      </div>
    </main>
  );
}
