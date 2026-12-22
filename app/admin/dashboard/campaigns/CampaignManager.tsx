"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/server/lib/money";

type Product = { id: number; name: string; image: string; price: number; quantity: number; category: string };

type Section = {
  key: string;
  title: string;
  description: string;
  visible: boolean;
  image: string;
  productIds: number[];
  categories: string[];
  limit?: number;
};

type CampaignConfig = {
  discountIds?: number[];
  theme?: Record<string, string>;
  announcement?: { visible?: boolean; text?: string };
  hero?: { visible?: boolean; heading?: string; description?: string; image?: string; mobileImage?: string; cta?: string; href?: string };
  sections?: Section[];
  showFeaturedProducts?: boolean;
  showNewArrivals?: boolean;
  showCategories?: boolean;
  footer?: { visible?: boolean; style?: string };
  decorations?: { visible?: boolean };
};

type Campaign = {
  id: number;
  name: string;
  slug: string;
  description: string;
  type: string;
  notes: string;
  status: string;
  timezone: string;
  startsAt: string | null;
  endsAt: string | null;
  config: CampaignConfig;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: number | null;
};

type Draft = Omit<Campaign, "id" | "createdAt" | "updatedAt" | "createdBy" | "startsAt" | "endsAt"> & {
  id?: number;
  startsAt: string;
  endsAt: string;
};

type Preview = { name: string; description: string; config: CampaignConfig };

export const views = [
  { key: "dashboard", label: "Campaign Dashboard" },
  { key: "campaigns", label: "Seasonal Campaigns" },
  { key: "templates", label: "Campaign Templates" },
  { key: "banners", label: "Promotional Banners" },
  { key: "scheduling", label: "Campaign Scheduling" },
] as const;

export type CampaignView = (typeof views)[number]["key"];

const types: [string, string][] = [
  ["christmas", "Christmas"],
  ["valentines", "Valentine's Day"],
  ["easter", "Easter"],
  ["mothers-day", "Mother's Day"],
  ["fathers-day", "Father's Day"],
  ["summer", "Summer"],
  ["black-friday", "Black Friday"],
  ["cyber-monday", "Cyber Monday"],
  ["new-year", "New Year"],
  ["custom", "Custom"],
];

const palettes: Record<string, Record<string, string>> = {
  christmas: { primary: "#641B2B", secondary: "#D6B477", accent: "#193D32", background: "#FFF9F2", text: "#241A1C" },
  valentines: { primary: "#852C50", secondary: "#E3A5AE", accent: "#C66D7D", background: "#FFF6F4", text: "#351B25" },
  easter: { primary: "#66845E", secondary: "#E7C5A4", accent: "#B98CAE", background: "#FFFCF5", text: "#293329" },
  "mothers-day": { primary: "#854B60", secondary: "#D9B9A7", accent: "#A57A84", background: "#FFF9F7", text: "#33242B" },
  "fathers-day": { primary: "#294858", secondary: "#C8AA77", accent: "#547C7C", background: "#F8FAF8", text: "#1F2B30" },
  "black-friday": { primary: "#181818", secondary: "#D6B477", accent: "#641B2B", background: "#FAF8F4", text: "#171717" },
  "cyber-monday": { primary: "#202A68", secondary: "#45C8D7", accent: "#EC319F", background: "#F6FAFF", text: "#171B2F" },
  "new-year": { primary: "#22243D", secondary: "#D6B477", accent: "#70608C", background: "#FBF9F4", text: "#1C1D2B" },
  summer: { primary: "#146A69", secondary: "#E7C879", accent: "#DC806A", background: "#FFFDF5", text: "#203334" },
  custom: { primary: "#641B2B", secondary: "#D6B477", accent: "#193D32", background: "#FFF9F2", text: "#241A1C" },
};

const templates: { name: string; type: string }[] = [
  { name: "Christmas Celebration", type: "christmas" },
  { name: "Valentine's Day", type: "valentines" },
  { name: "Easter Collection", type: "easter" },
  { name: "Mother's Day", type: "mothers-day" },
  { name: "Father's Day", type: "fathers-day" },
  { name: "Summer Collection", type: "summer" },
  { name: "Black Friday", type: "black-friday" },
  { name: "Cyber Monday", type: "cyber-monday" },
  { name: "New Year Celebration", type: "new-year" },
  { name: "Custom Campaign", type: "custom" },
];

const statusClass = (status: string) =>
  status === "active"
    ? "admin-badge-green"
    : status === "scheduled"
      ? "admin-badge-amber"
      : status === "paused"
        ? "admin-badge-pink"
        : status === "expired"
          ? "admin-badge-purple"
          : "admin-badge-neutral";

const empty = (type = "custom"): Draft => ({
  name: "",
  slug: "",
  description: "",
  type,
  status: "draft",
  timezone: "America/Jamaica",
  startsAt: "",
  endsAt: "",
  notes: "",
  config: {
    theme: { ...(palettes[type] || palettes.custom) },
    announcement: { visible: true, text: "A little something special, just for you." },
    hero: {
      visible: true,
      heading: "A little more personal",
      description: "Discover something made for sharing.",
      image: "",
      mobileImage: "",
      cta: "Explore the collection",
      href: "/shop",
    },
    sections: [
      { key: "featured", title: "Thoughtfully chosen for the season", description: "Discover the collection.", visible: true, image: "", productIds: [], categories: [] },
    ],
    showFeaturedProducts: true,
    showNewArrivals: true,
    showCategories: true,
    footer: { visible: true, style: "seasonal" },
    decorations: { visible: true },
  },
});

const slugify = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function inputDate(value: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString() : "—";
}

export default function CampaignManager({
  campaigns: initial,
  products,
  categories,
  view = "dashboard",
}: {
  campaigns: Campaign[];
  products: Product[];
  categories: string[];
  view?: CampaignView;
}) {
  const [campaigns, setCampaigns] = useState(initial);
  const [edit, setEdit] = useState<Draft | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("updated");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const router = useRouter();

  const visible = useMemo(
    () =>
      campaigns
        .filter(
          (c) =>
            (filter === "all" || c.status === filter) &&
            `${c.name} ${c.type}`.toLowerCase().includes(search.toLowerCase()),
        )
        .sort((a, b) =>
          sort === "name"
            ? a.name.localeCompare(b.name)
            : sort === "start"
              ? (a.startsAt || "").localeCompare(b.startsAt || "")
              : (b.updatedAt || "").localeCompare(a.updatedAt || ""),
        ),
    [campaigns, filter, search, sort],
  );

  const counts: Record<string, number> = Object.fromEntries(
    ["active", "scheduled", "draft", "paused", "expired"].map((s) => [s, campaigns.filter((c) => c.status === s).length]),
  );

  const activeCampaign = campaigns.find((c) => c.status === "active") || null;
  const scheduledCampaigns = campaigns
    .filter((c) => c.status === "scheduled" || c.status === "paused")
    .sort((a, b) => (a.startsAt || "").localeCompare(b.startsAt || ""));
  const recentCampaigns = [...campaigns]
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
    .slice(0, 5);
  const datedCampaigns = [...campaigns]
    .filter((c) => c.startsAt || c.endsAt || ["scheduled", "active", "paused"].includes(c.status))
    .sort((a, b) => (a.startsAt || "9999").localeCompare(b.startsAt || "9999"));
  const bannerCampaigns = campaigns.filter((c) => c.config?.announcement?.visible || c.config?.hero?.visible);

  async function request(body: any, method: "POST" | "PATCH" = "POST"): Promise<{ ok: boolean; campaign?: Campaign }> {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/campaigns", {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Campaign request failed.");
      if (data.campaign) {
        const campaign = data.campaign as Campaign;
        setCampaigns((current) =>
          body.action === "duplicate"
            ? [campaign, ...current]
            : body.id
              ? current.map((c) => (c.id === body.id ? campaign : c))
              : [campaign, ...current],
        );
      } else if (body.action === "delete") {
        setCampaigns((current) => current.filter((c) => c.id !== body.id));
      }
      router.refresh();
      return { ok: true, campaign: data.campaign };
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : "Campaign request failed.", error: true });
      return { ok: false };
    } finally {
      setBusy(false);
    }
  }

  function toPayload(draft: Draft) {
    return {
      ...draft,
      startsAt: draft.startsAt ? new Date(draft.startsAt).toISOString() : null,
      endsAt: draft.endsAt ? new Date(draft.endsAt).toISOString() : null,
    };
  }

  async function saveDraft() {
    if (!edit) return;
    const payload = toPayload(edit);
    const result = edit.id
      ? await request({ ...payload, id: edit.id, action: "save" }, "PATCH")
      : await request(payload, "POST");
    if (result.ok) {
      setEdit(null);
      setMessage({ text: "Campaign saved.", error: false });
    }
  }

  async function saveAndPublish() {
    if (!edit) return;
    const payload = toPayload(edit);
    const first = edit.id
      ? await request({ ...payload, id: edit.id, action: "save" }, "PATCH")
      : await request(payload, "POST");
    if (!first.ok || !first.campaign) return;
    const future = first.campaign.startsAt && new Date(first.campaign.startsAt) > new Date();
    const action = future ? "schedule" : "activate";
    const result = await request({ id: first.campaign.id, action }, "PATCH");
    if (result.ok) {
      setEdit(null);
      setMessage({ text: future ? "Campaign saved and scheduled." : "Campaign saved and published.", error: false });
    }
  }

  function update(path: string, value: any) {
    setEdit((v) => {
      if (!v) return v;
      const keys = path.split(".");
      const copy: any = structuredClone(v);
      let cur = copy;
      for (const key of keys.slice(0, -1)) cur = cur[key];
      cur[keys.at(-1)!] = value;
      return copy;
    });
  }

  function typeChange(type: string) {
    if (!edit) return;
    setEdit({ ...edit, type, config: { ...edit.config, theme: { ...(palettes[type] || palettes.custom) } } });
  }

  function sectionChange(index: number, key: keyof Section, value: any) {
    setEdit((v) => {
      if (!v) return v;
      const config: CampaignConfig = structuredClone(v.config);
      const sections = config.sections || [];
      sections[index] = { ...sections[index], [key]: value };
      return { ...v, config: { ...config, sections } };
    });
  }

  async function action(c: Campaign, next: string) {
    if (next === "delete" && !window.confirm(`Delete “${c.name}” permanently?`)) return;
    if (next === "activate" && !window.confirm(`Publish “${c.name}” to the storefront now?`)) return;
    if (next === "deactivate" && !window.confirm(`Deactivate “${c.name}”? The storefront will return to its standard look.`)) return;
    const result = await request({ id: c.id, action: next }, "PATCH");
    if (!result.ok) return;
    const labels: Record<string, string> = {
      delete: "Campaign deleted.",
      activate: "Campaign published.",
      deactivate: "Campaign deactivated.",
      pause: "Campaign paused.",
      schedule: "Campaign scheduled.",
      duplicate: "Campaign duplicated as a draft.",
    };
    setMessage({ text: labels[next] || "Campaign updated.", error: false });
  }

  function primaryAction(c: Campaign) {
    if (c.status === "active") return { label: "Deactivate", action: "deactivate" };
    if (c.status === "scheduled") return { label: "Publish now", action: "activate" };
    const future = c.startsAt && new Date(c.startsAt) > new Date();
    return future ? { label: "Schedule", action: "schedule" } : { label: "Publish", action: "activate" };
  }

  const open = (c: Campaign) =>
    setEdit({ ...c, startsAt: inputDate(c.startsAt), endsAt: inputDate(c.endsAt), config: c.config || empty(c.type).config });

  const startEdit = (draft: Draft) => {
    setMessage(null);
    setEdit(draft);
  };

  const sectionProducts = (section: Section) =>
    (section.productIds || []).map((id) => products.find((p) => p.id === id)).filter(Boolean) as Product[];

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Marketing &amp; Promotions</h1>
          <p className="admin-page-copy">Create and schedule reusable seasonal storefront experiences.</p>
        </div>
        <button className="admin-button-primary" onClick={() => startEdit(empty())}>New campaign</button>
      </div>

      <nav aria-label="Campaign views" className="mb-5 flex flex-wrap gap-2 text-xs">
        {views.map((v) => (
          <Link
            key={v.key}
            href={v.key === "dashboard" ? "/admin/dashboard/campaigns" : `/admin/dashboard/campaigns?view=${v.key}`}
            className={`rounded-full border px-3 py-2 ${
              view === v.key
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {v.label}
          </Link>
        ))}
      </nav>

      {message && <p className={`mb-4 ${message.error ? "admin-banner-error" : "admin-banner-success"}`}>{message.text}</p>}

      {view === "dashboard" && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["Total campaigns", campaigns.length],
              ["Active", counts.active],
              ["Scheduled", counts.scheduled],
              ["Draft", counts.draft],
              ["Expired", counts.expired],
            ].map(([label, value]) => (
              <div key={label} className="admin-panel p-4">
                <div className="text-2xl font-bold text-slate-900">{value}</div>
                <div className="mt-1 text-sm text-slate-500">{label}</div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <section className="admin-panel p-5">
              <h2 className="text-lg font-semibold">Live on the storefront</h2>
              {activeCampaign ? (
                <div className="mt-3 space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <strong>{activeCampaign.name}</strong>
                    <span className={`admin-badge ${statusClass(activeCampaign.status)} capitalize`}>{activeCampaign.status}</span>
                  </div>
                  <p className="text-slate-500">{activeCampaign.config?.hero?.heading || activeCampaign.description || "No hero heading set."}</p>
                  <div className="flex gap-1">
                    {Object.entries(activeCampaign.config?.theme || {}).map(([key, value]) => (
                      <span key={key} title={key} className="h-5 w-5 rounded-full border border-slate-200" style={{ backgroundColor: value }} />
                    ))}
                  </div>
                  <p className="text-xs text-slate-400">
                    {formatDate(activeCampaign.startsAt)} to {formatDate(activeCampaign.endsAt)}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button className="admin-button-secondary" onClick={() => open(activeCampaign)}>Edit</button>
                    <button className="admin-button-secondary" onClick={() => action(activeCampaign, "pause")}>Pause</button>
                    <button className="admin-button-secondary" onClick={() => action(activeCampaign, "deactivate")}>Deactivate</button>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-500">No campaign is published. The storefront shows its standard look.</p>
              )}
            </section>

            <section className="admin-panel p-5">
              <h2 className="text-lg font-semibold">Upcoming schedule</h2>
              {scheduledCampaigns.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No campaigns are scheduled or paused.</p>
              ) : (
                <ul className="mt-3 space-y-2 text-sm">
                  {scheduledCampaigns.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <strong>{c.name}</strong>
                        <span className="block text-xs text-slate-400">
                          {formatDate(c.startsAt)} to {formatDate(c.endsAt)} · {c.timezone}
                        </span>
                      </span>
                      <span className={`admin-badge ${statusClass(c.status)} capitalize`}>{c.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="admin-panel mt-5 overflow-hidden">
            <div className="admin-panel-header">Recent campaigns</div>
            <div className="overflow-x-auto">
              <table className="admin-table min-w-[600px]">
                <thead>
                  <tr><th>Campaign</th><th>Status</th><th>Updated</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {recentCampaigns.map((c) => (
                    <tr key={c.id}>
                      <td><strong>{c.name}</strong><div className="text-xs text-slate-400">/{c.slug}</div></td>
                      <td><span className={`admin-badge ${statusClass(c.status)} capitalize`}>{c.status}</span></td>
                      <td>{c.updatedAt ? new Date(c.updatedAt).toLocaleDateString() : "—"}</td>
                      <td>
                        <button className="admin-button-secondary px-2 py-1 text-xs" onClick={() => open(c)}>Edit</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {recentCampaigns.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No campaigns yet. Create your first campaign.</p>}
            </div>
          </section>
        </>
      )}

      {view === "campaigns" && (
        <section className="admin-panel overflow-hidden">
          <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
            <input className="admin-field min-w-48 flex-1" placeholder="Search campaigns" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="admin-select" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All statuses</option>
              {["draft", "scheduled", "active", "paused", "expired"].map((x) => <option key={x}>{x}</option>)}
            </select>
            <select className="admin-select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="updated">Recently updated</option>
              <option value="name">Name</option>
              <option value="start">Start date</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="admin-table min-w-[900px]">
              <thead>
                <tr><th>Campaign</th><th>Type</th><th>Status</th><th>Dates</th><th>Updated</th><th>Created by</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {visible.map((c) => {
                  const primary = primaryAction(c);
                  return (
                    <tr key={c.id}>
                      <td><strong>{c.name}</strong><div className="text-xs text-slate-400">/{c.slug}</div></td>
                      <td className="capitalize">{c.type.replaceAll("-", " ")}</td>
                      <td><span className={`admin-badge ${statusClass(c.status)} capitalize`}>{c.status}</span></td>
                      <td className="text-xs">{formatDate(c.startsAt)}<br />to {formatDate(c.endsAt)}</td>
                      <td>{c.updatedAt ? new Date(c.updatedAt).toLocaleDateString() : "—"}</td>
                      <td>{c.createdBy ? `Admin #${c.createdBy}` : "System"}</td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          <button className="admin-button-secondary px-2 py-1 text-xs" onClick={() => setPreview(c)}>Preview</button>
                          <button className="admin-button-secondary px-2 py-1 text-xs" onClick={() => open(c)}>Edit</button>
                          <button className="admin-button-secondary px-2 py-1 text-xs" onClick={() => action(c, "duplicate")}>Duplicate</button>
                          {(c.status === "active" || c.status === "scheduled") && (
                            <button className="admin-button-secondary px-2 py-1 text-xs" onClick={() => action(c, "pause")}>Pause</button>
                          )}
                          <button className="admin-button-secondary px-2 py-1 text-xs" onClick={() => action(c, primary.action)}>{primary.label}</button>
                          <button className="admin-button-danger px-2 py-1 text-xs" onClick={() => action(c, "delete")}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {visible.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No campaigns match your filters.</p>}
          </div>
        </section>
      )}

      {view === "templates" && (
        <section className="admin-panel p-5">
          <h2 className="text-lg font-semibold">Campaign templates</h2>
          <p className="mb-4 text-sm text-slate-500">Choose a starter palette and layout, then edit every field before saving.</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((t) => {
              const palette = palettes[t.type] || palettes.custom;
              return (
                <article key={t.type} className="rounded-2xl border border-slate-200 p-4">
                  <div className="h-16 rounded-xl" style={{ background: `linear-gradient(135deg, ${palette.primary}, ${palette.accent})` }} />
                  <h3 className="mt-3 font-semibold">{t.name}</h3>
                  <p className="text-xs text-slate-500">Starter theme, announcement bar, hero and one homepage section.</p>
                  <div className="mt-3 flex gap-1">
                    {Object.entries(palette).map(([key, value]) => (
                      <span key={key} title={key} className="h-4 w-4 rounded-full border border-slate-200" style={{ backgroundColor: value }} />
                    ))}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      className="admin-button-secondary"
                      onClick={() => startEdit({ ...empty(t.type), name: t.name, slug: slugify(t.name) })}
                    >
                      Use template
                    </button>
                    <button
                      className="admin-button-secondary"
                      onClick={() => setPreview({ name: t.name, description: "", config: empty(t.type).config })}
                    >
                      Preview
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="mt-4 text-xs text-slate-400">Saved campaigns can be duplicated into editable drafts from the Seasonal Campaigns view.</p>
        </section>
      )}

      {view === "banners" && (
        <section className="admin-panel p-5">
          <h2 className="text-lg font-semibold">Promotional banners</h2>
          <p className="mb-4 text-sm text-slate-500">Announcement bars and hero banners from every campaign. Open a campaign to change its banners.</p>
          {bannerCampaigns.length === 0 && <p className="text-sm text-slate-500">No campaign has a visible banner.</p>}
          <div className="space-y-4">
            {bannerCampaigns.map((c) => {
              const theme = c.config?.theme || {};
              const announcement = c.config?.announcement;
              const hero = c.config?.hero;
              return (
                <article key={c.id} className="overflow-hidden rounded-2xl border border-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <strong>{c.name}</strong>
                      <span className={`admin-badge ${statusClass(c.status)} capitalize`}>{c.status}</span>
                    </div>
                    <button className="admin-button-secondary px-2 py-1 text-xs" onClick={() => open(c)}>Edit</button>
                  </div>
                  {announcement?.visible && (
                    <div className="px-4 py-3 text-center text-sm text-white" style={{ backgroundColor: theme.primary || "#641B2B" }}>
                      {announcement.text || "No announcement text set."}
                    </div>
                  )}
                  {hero?.visible && (
                    <div
                      className="flex min-h-48 items-center justify-center bg-cover bg-center p-6 text-center text-white"
                      style={{
                        backgroundColor: theme.accent || "#193D32",
                        backgroundImage: `linear-gradient(#0006,#0006),url('${hero.image || "/images/bg1.jpg"}')`,
                      }}
                    >
                      <div>
                        <h3 className="text-2xl font-bold">{hero.heading || c.name}</h3>
                        {hero.description && <p className="mt-2 text-sm text-white/90">{hero.description}</p>}
                        <span
                          className="mt-4 inline-block rounded-full px-4 py-2 text-sm font-semibold"
                          style={{ backgroundColor: theme.secondary || "#D6B477", color: theme.text || "#241A1C" }}
                        >
                          {hero.cta || "Explore"}
                        </span>
                        {hero.mobileImage && <p className="mt-3 text-xs text-white/70">Mobile image set: {hero.mobileImage}</p>}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {view === "scheduling" && (
        <section className="admin-panel overflow-hidden">
          <div className="border-b border-slate-100 p-4">
            <h2 className="text-lg font-semibold">Campaign scheduling</h2>
            <p className="text-sm text-slate-500">
              Activate and deactivate campaigns by hand. Automatic scheduling is off.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="admin-table min-w-[760px]">
              <thead>
                <tr><th>Campaign</th><th>Status</th><th>Starts</th><th>Ends</th><th>Timezone</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {datedCampaigns.map((c) => {
                  const primary = primaryAction(c);
                  return (
                    <tr key={c.id}>
                      <td><strong>{c.name}</strong><div className="text-xs text-slate-400">/{c.slug}</div></td>
                      <td><span className={`admin-badge ${statusClass(c.status)} capitalize`}>{c.status}</span></td>
                      <td className="text-xs">{formatDate(c.startsAt)}</td>
                      <td className="text-xs">{formatDate(c.endsAt)}</td>
                      <td className="text-xs">{c.timezone}</td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          <button className="admin-button-secondary px-2 py-1 text-xs" onClick={() => open(c)}>Edit</button>
                          {(c.status === "active" || c.status === "scheduled") && (
                            <button className="admin-button-secondary px-2 py-1 text-xs" onClick={() => action(c, "pause")}>Pause</button>
                          )}
                          <button className="admin-button-secondary px-2 py-1 text-xs" onClick={() => action(c, primary.action)}>{primary.label}</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {datedCampaigns.length === 0 && (
              <p className="p-8 text-center text-sm text-slate-500">No campaign has a start or end date yet. Edit a campaign to add dates.</p>
            )}
          </div>
        </section>
      )}

      {edit && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 p-3 sm:p-8">
          <div className="mx-auto max-w-5xl rounded-2xl bg-white p-5 shadow-2xl sm:p-8">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold">{edit.id ? "Edit campaign" : "Create campaign"}</h2>
                <p className="text-sm text-slate-500">Draft changes stay private until published or scheduled.</p>
              </div>
              <button className="admin-button-secondary" onClick={() => setEdit(null)}>Close</button>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-3">
                <h3 className="font-semibold">Campaign details</h3>
                <label className="admin-kicker block">
                  Name
                  <input className="admin-field mt-1 w-full" value={edit.name} onChange={(e) => update("name", e.target.value)} />
                </label>
                <label className="admin-kicker block">
                  Slug
                  <input className="admin-field mt-1 w-full" value={edit.slug} onChange={(e) => update("slug", e.target.value)} placeholder="generated-from-name" />
                </label>
                <label className="admin-kicker block">
                  Type
                  <select className="admin-select mt-1 w-full" value={edit.type} onChange={(e) => typeChange(e.target.value)}>
                    {types.map(([v, l]) => <option value={v} key={v}>{l}</option>)}
                  </select>
                </label>
                <label className="admin-kicker block">
                  Description
                  <textarea className="admin-textarea mt-1 w-full" value={edit.description} onChange={(e) => update("description", e.target.value)} />
                </label>
                <label className="admin-kicker block">
                  Internal notes
                  <textarea className="admin-textarea mt-1 w-full" value={edit.notes} onChange={(e) => update("notes", e.target.value)} />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div className="admin-kicker">
                    Status
                    <div className="mt-2">
                      <span className={`admin-badge ${statusClass(edit.status)} capitalize`}>{edit.id ? edit.status : "draft"}</span>
                    </div>
                  </div>
                  <label className="admin-kicker">
                    Timezone
                    <input className="admin-field mt-1 w-full" value={edit.timezone} onChange={(e) => update("timezone", e.target.value)} />
                  </label>
                  <label className="admin-kicker">
                    Start
                    <input type="datetime-local" className="admin-field mt-1 w-full" value={edit.startsAt} onChange={(e) => update("startsAt", e.target.value)} />
                  </label>
                  <label className="admin-kicker">
                    End
                    <input type="datetime-local" className="admin-field mt-1 w-full" value={edit.endsAt} onChange={(e) => update("endsAt", e.target.value)} />
                  </label>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold">Theme and hero</h3>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(edit.config.theme || {}).map(([key, val]) => (
                    <label key={key} className="admin-kicker capitalize">
                      {key}
                      <span className="mt-1 flex items-center gap-2">
                        <input type="color" value={val} onChange={(e) => update(`config.theme.${key}`, e.target.value)} className="h-10 w-12" />
                        <input className="admin-field min-w-0 flex-1" value={val} onChange={(e) => update(`config.theme.${key}`, e.target.value)} />
                      </span>
                    </label>
                  ))}
                </div>
                <label className="admin-kicker block">
                  Announcement
                  <input className="admin-field mt-1 w-full" value={edit.config.announcement?.text || ""} onChange={(e) => update("config.announcement.text", e.target.value)} />
                </label>
                <label className="admin-kicker block">
                  Hero heading
                  <input className="admin-field mt-1 w-full" value={edit.config.hero?.heading || ""} onChange={(e) => update("config.hero.heading", e.target.value)} />
                </label>
                <label className="admin-kicker block">
                  Hero description
                  <textarea className="admin-textarea mt-1 w-full" value={edit.config.hero?.description || ""} onChange={(e) => update("config.hero.description", e.target.value)} />
                </label>
                <label className="admin-kicker block">
                  Desktop hero image URL
                  <input className="admin-field mt-1 w-full" value={edit.config.hero?.image || ""} onChange={(e) => update("config.hero.image", e.target.value)} placeholder="https://… or /images/…" />
                </label>
                <label className="admin-kicker block">
                  Mobile hero image URL
                  <input className="admin-field mt-1 w-full" value={edit.config.hero?.mobileImage || ""} onChange={(e) => update("config.hero.mobileImage", e.target.value)} placeholder="https://… or /images/…" />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="admin-kicker">
                    Button label
                    <input className="admin-field mt-1 w-full" value={edit.config.hero?.cta || ""} onChange={(e) => update("config.hero.cta", e.target.value)} />
                  </label>
                  <label className="admin-kicker">
                    Button link
                    <input className="admin-field mt-1 w-full" value={edit.config.hero?.href || "/shop"} onChange={(e) => update("config.hero.href", e.target.value)} />
                  </label>
                </div>
                <label className="block text-sm">
                  <input type="checkbox" checked={!!edit.config.hero?.visible} onChange={(e) => update("config.hero.visible", e.target.checked)} /> Show hero
                  <span className="ml-4">
                    <input type="checkbox" checked={!!edit.config.announcement?.visible} onChange={(e) => update("config.announcement.visible", e.target.checked)} /> Show announcement
                  </span>
                </label>
                <label className="block text-sm">
                  <input type="checkbox" checked={edit.config.decorations?.visible !== false} onChange={(e) => update("config.decorations.visible", e.target.checked)} /> Show seasonal decorations (snow, hearts, sparkles and more)
                </label>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Homepage sections</h3>
              </div>
              <div className="flex flex-wrap gap-4 rounded-xl border border-slate-200 p-3">
                <label className="text-sm"><input type="checkbox" checked={edit.config.showFeaturedProducts !== false} onChange={(e) => update("config.showFeaturedProducts", e.target.checked)} /> Featured products</label>
                <label className="text-sm"><input type="checkbox" checked={edit.config.showNewArrivals !== false} onChange={(e) => update("config.showNewArrivals", e.target.checked)} /> New arrivals</label>
                <label className="text-sm"><input type="checkbox" checked={edit.config.showCategories !== false} onChange={(e) => update("config.showCategories", e.target.checked)} /> Shop by category</label>
              </div>
              <div className="flex items-center justify-between">
                <button
                  className="admin-button-secondary"
                  onClick={() =>
                    update("config.sections", [
                      ...(edit.config.sections || []),
                      { key: `section-${Date.now()}`, title: "New section", description: "", visible: true, image: "", productIds: [], categories: [] },
                    ])
                  }
                >
                  Add section
                </button>
              </div>
              {(edit.config.sections || []).map((section, i) => (
                <div key={section.key} className="grid gap-2 rounded-xl border border-slate-200 p-3 md:grid-cols-2">
                  <label className="admin-kicker">
                    Heading
                    <input className="admin-field mt-1 w-full" value={section.title} onChange={(e) => sectionChange(i, "title", e.target.value)} />
                  </label>
                  <label className="admin-kicker">
                    Description
                    <input className="admin-field mt-1 w-full" value={section.description} onChange={(e) => sectionChange(i, "description", e.target.value)} />
                  </label>
                  <label className="admin-kicker">
                    Image URL
                    <input className="admin-field mt-1 w-full" value={section.image} onChange={(e) => sectionChange(i, "image", e.target.value)} />
                  </label>
                  <label className="admin-kicker">
                    Collections
                    <select
                      multiple
                      className="admin-select mt-1 w-full"
                      value={(section.categories || []).map(String)}
                      onChange={(e) => sectionChange(i, "categories", Array.from(e.target.selectedOptions, (o) => o.value))}
                    >
                      {categories.map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </label>
                  <label className="admin-kicker md:col-span-2">
                    Existing products
                    <select
                      multiple
                      className="admin-select mt-1 w-full"
                      value={(section.productIds || []).map(String)}
                      onChange={(e) => sectionChange(i, "productIds", Array.from(e.target.selectedOptions, (o) => Number(o.value)))}
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} · {formatMoney(p.price)} · {p.quantity > 0 ? `${p.quantity} in stock` : "Unavailable"}
                        </option>
                      ))}
                    </select>
                  </label>
                  {sectionProducts(section).length > 0 && (
                    <p className="text-xs text-slate-500 md:col-span-2">
                      Selected: {sectionProducts(section).map((p) => p.name).join(", ")}
                    </p>
                  )}
                  <label className="text-sm">
                    <input type="checkbox" checked={section.visible} onChange={(e) => sectionChange(i, "visible", e.target.checked)} /> Show section
                  </label>
                  <label className="text-sm">
                    <button
                      className="text-red-600"
                      onClick={() => update("config.sections", (edit.config.sections || []).filter((_, n) => n !== i))}
                    >
                      Remove section
                    </button>
                  </label>
                </div>
              ))}
            </div>

            {message && <p className={`mt-4 ${message.error ? "admin-banner-error" : "admin-banner-success"}`}>{message.text}</p>}
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button className="admin-button-secondary" onClick={() => setPreview({ name: edit.name, description: edit.description, config: edit.config })}>Preview</button>
              <button className="admin-button-secondary" disabled={busy} onClick={saveDraft}>Save draft</button>
              <button className="admin-button-primary" disabled={busy} onClick={saveAndPublish}>Schedule / publish</button>
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-slate-950/70 p-3 sm:p-8">
          <div
            className="mx-auto max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            style={{ background: preview.config?.theme?.background || "#fff9f2", color: preview.config?.theme?.text || "#241a1c" }}
          >
            <div className="flex justify-between bg-slate-900 p-3 text-white">
              <b>Private campaign preview · desktop</b>
              <button onClick={() => setPreview(null)}>Close</button>
            </div>
            {preview.config?.announcement?.visible && (
              <div className="p-3 text-center text-sm text-white" style={{ background: preview.config?.theme?.primary }}>
                {preview.config.announcement.text}
              </div>
            )}
            {preview.config?.hero?.visible && (
              <div
                className="grid min-h-72 place-items-center bg-cover bg-center p-8 text-center text-white"
                style={{
                  backgroundImage: `linear-gradient(#0006,#0006),url('${preview.config.hero.image || "/images/bg1.jpg"}')`,
                  backgroundColor: preview.config?.theme?.accent || "#193d32",
                }}
              >
                <div>
                  <h1 className="text-4xl font-bold">{preview.config.hero.heading || preview.name}</h1>
                  <p className="mt-3">{preview.config.hero.description || preview.description}</p>
                  <span
                    className="mt-5 inline-block rounded-full px-5 py-3"
                    style={{ background: preview.config?.theme?.secondary, color: preview.config?.theme?.text }}
                  >
                    {preview.config.hero.cta || "Explore"}
                  </span>
                </div>
              </div>
            )}
            {(preview.config?.sections || [])
              .filter((s) => s.visible && (sectionProducts(s).length > 0 || s.image || (s.categories || []).length > 0))
              .map((s) => {
                const picked = sectionProducts(s);
                const fallback =
                  picked.length > 0
                    ? picked
                    : products.filter((p) => p.quantity > 0 && (s.categories || []).includes(p.category));
                return (
                  <section key={s.key} className="p-8 text-center">
                    <h2 className="text-2xl font-bold">{s.title}</h2>
                    <p className="mt-2">{s.description}</p>
                    {s.image && <img src={s.image} alt="" className="mx-auto mb-4 max-h-64 w-full rounded-xl object-cover" />}
                    <div className="mt-4 flex flex-wrap justify-center gap-3">
                      {fallback.slice(0, s.limit || 4).map((p) => (
                        <article key={p.id} className="w-44 rounded-xl bg-white p-3 text-slate-900 shadow">
                          <img src={p.image} alt="" className="h-32 w-full object-contain" />
                          <b className="block text-sm">{p.name}</b>
                          <span>{formatMoney(p.price)}</span>
                          <small className="block">{p.quantity > 0 ? "Available" : "Sold out"}</small>
                        </article>
                      ))}
                    </div>
                  </section>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
