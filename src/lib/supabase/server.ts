import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { createClient as createPlainClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/** For signed-in dashboard pages: reads the user's session cookie. */
export async function createClient() {
  const store = await cookies();
  return createServerClient(URL, KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: the middleware refreshes the session instead
        }
      },
    },
  });
}

/** For public pages: no cookies, so pages can be cached and served fast. */
export function createPublicClient() {
  return createPlainClient(URL, KEY, { auth: { persistSession: false } });
}
