"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      // Preflight capacity check so we can show the friendly message.
      const preflightRes = await fetch("/api/preflight");
      const preflightJson = await preflightRes.json().catch(() => ({}));
      if (!preflightRes.ok) {
        setError("Could not check nest capacity. Please try again.");
        return;
      }
      if (preflightJson?.full) {
        setError("This nest is full 🪺");
        return;
      }

      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      // Enroll immediately after signup (requires session cookies).
      const enrollRes = await fetch("/api/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName }),
      });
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
          <h1 className="font-serif text-3xl tracking-tight">Create your nest</h1>
          <p className="mt-1 text-sm text-muted">
            This workspace is for exactly two people.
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
              autoComplete="new-password"
              required
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium">Display name</span>
            <input
              className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 px-3 text-sm outline-none focus:border-accent"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              type="text"
              autoComplete="nickname"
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
            {busy ? "Joining..." : "Sign up"}
          </button>

          <button
            type="button"
            onClick={() => router.push("/login")}
            className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 font-medium transition-colors hover:bg-foreground/5"
          >
            I already have an account
          </button>
        </form>
      </div>
    </div>
  );
}

