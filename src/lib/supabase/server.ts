import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./env";

export function createSupabaseServerClient() {
  const cookieStore = cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: async () => cookieStore.getAll(),
      setAll: async (cookiesToSet) => {
        // Next's cookieStore.set is sync; wrap in async to satisfy the API.
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(
            {
              name,
              value,
              ...(options ?? {}),
            } as unknown as Parameters<typeof cookieStore.set>[0],
          );
        });
      },
    },
  });
}

