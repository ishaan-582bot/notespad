"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      // Enroll if needed; if the nest is full (third account), we sign out.
      const enrollRes = await fetch("/api/enroll", { method: "POST" });
      const enrollJson = await enrollRes.json().catch(() => ({}));

      if (!enrollRes.ok) {
        if (enrollJson?.reason === "NEST_FULL") {
          setError("This nest is full 🪺");
          await supabase.auth.signOut();
          return;
        }
        setError(enrollJson?.message ?? enrollJson?.error ?? "Enrollment failed");
        await supabase.auth.signOut();
        return;
      }

      router.push("/");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-foreground/10 bg-background/70 p-6">
        <div>
          <h1 className="font-serif text-3xl tracking-tight">Welcome back</h1>
          <p className="mt-1 text-sm text-muted">
            Log in to your shared NestPad.
          </p>
        </div>

        <form className="mt-6 flex flex-col gap-4" onSubmit={onSubmit}>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium">Email</span>
            <input
              className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 px-3 text-sm outline-none focus:border-accent"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              autoComplete="email"
              required
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium">Password</span>
            <input
              className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 px-3 text-sm outline-none focus:border-accent"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              autoComplete="current-password"
              required
            />
          </label>

          {error ? (
            <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-200">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="h-[44px] rounded-2xl bg-accent text-background font-medium transition-colors hover:opacity-95 disabled:opacity-60"
          >
            {busy ? "Signing in..." : "Log in"}
          </button>

          <button
            type="button"
            onClick={() => router.push("/signup")}
            className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 font-medium transition-colors hover:bg-foreground/5"
          >
            Create an account
          </button>
        </form>
      </div>
    </div>
  );
}

