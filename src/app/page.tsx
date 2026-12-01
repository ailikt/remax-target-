import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
export default async function Home() {
  const u = await getSessionUser();
  redirect(!u ? "/giris" : u.role !== "consultant" ? "/admin" : "/panel");
}
