"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function Login() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const id = String(form.get("id")).trim().toLowerCase();
    const { error } = await createClient().auth.signInWithPassword({
      email: id.includes("@") ? id : `${id}@srtextile.com`,
      password: String(form.get("password")),
    });
    if (error) {
      setError("Could not sign in. Check your admin ID and password.");
      setBusy(false);
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  const input = "mt-1 w-full rounded border border-slate-300 bg-white p-3 text-slate-900 focus:outline-2 focus:outline-teal-600";
  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 p-4">
      <form onSubmit={signIn} className="w-full max-w-sm space-y-4 border-t-8 border-teal-600 bg-white p-8 text-slate-700">
        <h1 className="text-3xl font-bold text-blue-950">SR Textile</h1>
        <label className="block">Admin ID
          <input name="id" required autoComplete="username" className={input} />
        </label>
        <label className="block">Password
          <input name="password" type="password" required autoComplete="current-password" className={input} />
        </label>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button disabled={busy} className="w-full rounded bg-blue-950 p-3 font-semibold text-white disabled:opacity-60">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
