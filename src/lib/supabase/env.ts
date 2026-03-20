function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing environment variable ${name}. Check your .env.local / hosting config.`,
    );
  }
  return value;
}

export const SUPABASE_URL = requiredEnv("NEXT_PUBLIC_SUPABASE_URL");
export const SUPABASE_ANON_KEY = requiredEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
export const SUPABASE_SERVICE_ROLE_KEY = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");

export const NESTPAD_SINGLETON_NEST_ID = "00000000-0000-0000-0000-000000000001";

