"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, LockKeyhole } from "lucide-react";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { useStore } from "@/lib/store";
import { Button, Card, Field, Input } from "@/components/ui";

export default function LoginPage() {
  const { status, enterPreview } = useStore();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === "ready" || status === "loading" || status === "error") router.replace("/");
  }, [status, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await getSupabase()!.auth.signInWithPassword({ email: email.trim(), password });
    if (err) setError(err.message === "Invalid login credentials" ? "That email and password don't match. Please try again." : err.message);
    setBusy(false);
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[radial-gradient(ellipse_at_top_left,var(--color-sage-100),transparent_55%),radial-gradient(ellipse_at_bottom_right,var(--color-lavender-100),transparent_55%)] p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="font-display text-5xl font-semibold text-charcoal">2027</div>
          <div className="mt-1 text-sm font-medium uppercase tracking-[0.3em] text-muted">Ventures HQ</div>
        </div>
        <Card className="p-7">
          {supabaseConfigured ? (
            <form onSubmit={submit} className="grid gap-4">
              <h1 className="text-2xl font-semibold">Welcome back</h1>
              <Field label="Email">{(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
              <Field label="Password">{(id) => <Input id={id} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
              {error && <p className="rounded-xl bg-blush-50 px-3 py-2 text-sm text-blush-700">{error}</p>}
              <Button type="submit" disabled={busy} className="mt-1 w-full"><LockKeyhole size={16} />{busy ? "Signing in…" : "Sign in"}</Button>
            </form>
          ) : (
            <div className="grid gap-3">
              <h1 className="text-2xl font-semibold">Connect your database</h1>
              <p className="text-sm text-muted">
                This copy of the app was built without your Supabase connection values
                (<code className="rounded bg-sand px-1">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="rounded bg-sand px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>).
              </p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
                <li><strong>Online (Netlify):</strong> add both under Project configuration → Environment variables, then Deploys → Trigger deploy → Clear cache and deploy project.</li>
                <li><strong>On your computer:</strong> put them in <code className="rounded bg-sand px-1">.env.local</code> and restart <code className="rounded bg-sand px-1">npm run dev</code>.</li>
              </ul>
            </div>
          )}
          {/* Sample-data preview is a development/testing tool: shown on your computer (npm run dev), not on the live site. */}
          {process.env.NODE_ENV !== "production" && (
            <div className="mt-6 border-t border-sand pt-5 text-center">
              <Button variant="secondary" className="w-full" onClick={() => { enterPreview(); router.replace("/"); }}>
                <Eye size={16} /> Explore with sample data
              </Button>
              <p className="mt-2 text-xs text-muted">Preview mode uses sample data and saves nothing. (Only shown on your computer.)</p>
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}
