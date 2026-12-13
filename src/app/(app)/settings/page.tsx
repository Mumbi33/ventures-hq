"use client";

import { LogOut, RefreshCw } from "lucide-react";
import { DataCard, InstallCard, RemindersCard } from "@/components/SettingsCards";
import { Select } from "@/components/ui";
import { useStore } from "@/lib/store";
import { Button, Card, CardTitle, PageHeader } from "@/components/ui";

export default function SettingsPage() {
  const { data, mode, session, signOut, reload, notify, saveSettings } = useStore();

  return (
    <div className="grid gap-6">
      <PageHeader title="Settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>Account</CardTitle>
          {mode === "preview" ? (
            <p className="text-sm text-muted">You&apos;re in Preview mode with sample data. Nothing is saved.</p>
          ) : (
            <div className="grid gap-3">
              <div className="text-sm"><span className="text-muted">Signed in as</span> <span className="font-medium">{session?.user.email}</span></div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => void reload()}><RefreshCw size={15} /> Reload data</Button>
                <Button variant="secondary" onClick={() => void signOut()}><LogOut size={15} /> Sign out</Button>
              </div>
            </div>
          )}
        </Card>
        <Card>
          <CardTitle>Preferences</CardTitle>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium text-ink-soft">Currency for revenue and expenses</span>
            <Select className="sm:w-64" value={data.settings.currency} onChange={async (e) => { if (await saveSettings({ currency: e.target.value })) notify("success", "Currency saved"); }}>
              {["ZMW", "USD", "EUR", "GBP", "ZAR", "KES", "NGN"].map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <span className="text-xs text-muted">Changes how amounts are displayed; it does not convert existing values.</span>
          </label>
        </Card>
        <RemindersCard />
        <InstallCard />
        <DataCard />
      </div>
    </div>
  );
}
