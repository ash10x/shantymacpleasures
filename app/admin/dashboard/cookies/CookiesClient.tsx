"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateCookieBanner, type CookieBannerInput } from "@/server/actions/adminCookieBanner";
import { Cookie, Check, Loader2 } from "lucide-react";

type Settings = {
  id: number;
  enabled: boolean;
  message: string;
  acceptLabel: string;
  declineLabel: string;
  privacyLabel: string;
  privacyUrl: string;
  position: string;
  showDecline: boolean;
  updatedAt: Date;
};

function toInput(s: Settings): CookieBannerInput {
  return {
    enabled: s.enabled,
    message: s.message,
    acceptLabel: s.acceptLabel,
    declineLabel: s.declineLabel,
    privacyLabel: s.privacyLabel,
    privacyUrl: s.privacyUrl,
    position: s.position,
    showDecline: s.showDecline,
  };
}

export default function CookiesClient({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [form, setForm] = useState<CookieBannerInput>(toInput(settings));
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    startTransition(async () => {
      try {
        await updateCookieBanner(form);
        setSuccess("Cookie banner saved.");
        setTimeout(() => setSuccess(""), 3000);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save cookie banner.");
      }
    });
  };

  return (
    <div className="admin-page max-w-3xl">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Cookie Banner</h1>
          <p className="admin-page-copy">Manage the consent banner shown to visitors.</p>
        </div>
      </div>

      {error && <div className="admin-banner-error mb-4">{error}</div>}
      {success && <div className="admin-banner-success mb-4 flex items-center gap-2"><Check size={15} />{success}</div>}

      <div className="admin-panel admin-panel-body">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-pink-500 to-purple-600">
            <Cookie size={15} className="text-white" />
          </div>
          <h2 className="text-base font-semibold text-slate-800">Banner settings</h2>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
              className="accent-pink-600"
            />
            Enable cookie banner
          </label>

          <div>
            <label className="admin-kicker mb-1.5 block">Message</label>
            <textarea
              className="admin-field min-h-24"
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              maxLength={1000}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="admin-kicker mb-1.5 block">Accept button label</label>
              <input
                className="admin-field"
                value={form.acceptLabel}
                onChange={(e) => setForm({ ...form, acceptLabel: e.target.value })}
                maxLength={40}
                required
              />
            </div>
            <div>
              <label className="admin-kicker mb-1.5 block">Decline button label</label>
              <input
                className="admin-field"
                value={form.declineLabel}
                onChange={(e) => setForm({ ...form, declineLabel: e.target.value })}
                maxLength={40}
                required
              />
            </div>
            <div>
              <label className="admin-kicker mb-1.5 block">Privacy link label</label>
              <input
                className="admin-field"
                value={form.privacyLabel}
                onChange={(e) => setForm({ ...form, privacyLabel: e.target.value })}
                maxLength={80}
                required
              />
            </div>
            <div>
              <label className="admin-kicker mb-1.5 block">Privacy link URL</label>
              <input
                className="admin-field"
                value={form.privacyUrl}
                onChange={(e) => setForm({ ...form, privacyUrl: e.target.value })}
                maxLength={255}
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="admin-kicker mb-1.5 block">Position</label>
              <select
                className="admin-select w-full"
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
              >
                <option value="bottom">Bottom</option>
                <option value="top">Top</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 sm:mt-7">
              <input
                type="checkbox"
                checked={form.showDecline}
                onChange={(e) => setForm({ ...form, showDecline: e.target.checked })}
                className="accent-pink-600"
              />
              Show decline button
            </label>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="admin-button-primary mt-2 w-full disabled:opacity-60"
          >
            {isPending ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
            Save changes
          </button>
        </form>
      </div>
    </div>
  );
}
