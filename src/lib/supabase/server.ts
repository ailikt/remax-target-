import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Kullanıcı oturumlu Supabase istemcisi (anon key + çerez) — yalnızca kimlik doğrulama için */
export async function supabaseAuthClient() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          /* Server Component içinde çağrıldığında yoksayılır */
        }
      },
    },
  });
}
