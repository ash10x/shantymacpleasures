"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateWhatsAppContact, type WhatsAppContactInput } from "@/server/actions/adminWhatsAppContact";
import { MessageCircle, Check, Loader2 } from "lucide-react";

type Settings = {
  id: number;
  enabled: boolean;
  phoneNumber: string;
  message: string;
  label: string;
  position: string;
  updatedAt: Date;
};

function toInput(s: Settings): WhatsAppContactInput {
  return {
    enabled: s.enabled,
    phoneNumber: s.phoneNumber,
    message: s.message,
    label: s.label,
    position: s.position,
  };
}

export default function WhatsAppClient({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [form, setForm] = useState<WhatsAppContactInput>(toInput(settings));
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    startTransition(async () => {
      try {
        await updateWhatsAppContact(form);
        setSuccess("WhatsApp button saved.");
        setTimeout(() => setSuccess(""), 3000);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save WhatsApp button.");
      }
    });
  };

  return (
    <div className="admin-page max-w-3xl">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">WhatsApp Contact Button</h1>
          <p className="admin-page-copy">Manage the floating WhatsApp button shown to visitors.</p>
        </div>
      </div>

      {error && <div className="admin-banner-error mb-4">{error}</div>}
      {success && <div className="admin-banner-success mb-4 flex items-center gap-2"><Check size={15} />{success}</div>}

      <div className="admin-panel admin-panel-body">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-green-500 to-green-600">
            <MessageCircle size={15} className="text-white" />
          </div>
          <h2 className="text-base font-semibold text-slate-800">Button settings</h2>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
              className="accent-pink-600"
            />
            Enable WhatsApp button
          </label>

          <div>
            <label className="admin-kicker mb-1.5 block">Phone number (with country code)</label>
            <input
              className="admin-field"
              value={form.phoneNumber}
              onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              placeholder="+1 876 555 0123"
              maxLength={40}
            />
            <p className="mt-1 text-xs text-slate-500">Leave empty to hide the button. Include the country code, e.g. 18765550123.</p>
          </div>

          <div>
            <label className="admin-kicker mb-1.5 block">Pre-filled message</label>
            <textarea
              className="admin-field min-h-24"
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              maxLength={1000}
              required
            />
          </div>

          <div>
            <label className="admin-kicker mb-1.5 block">Button label (tooltip)</label>
            <input
              className="admin-field"
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              maxLength={80}
              required
            />
          </div>

          <div>
            <label className="admin-kicker mb-1.5 block">Position</label>
            <select
              className="admin-select w-full"
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
            >
              <option value="bottom-right">Bottom right</option>
              <option value="bottom-left">Bottom left</option>
            </select>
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
