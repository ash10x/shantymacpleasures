"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Package,
  Users,
  Activity,
  Settings,
  LogOut,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  ShieldCheck,
  Mail,
  ExternalLink,
  ShoppingCart,
  Tag,
  Images,
  Shapes,
  Megaphone,
  Truck,
  Cookie,
  HelpCircle,
  MessageCircle,
} from "lucide-react";
import type { SessionPayload } from "@/server/lib/auth";
import type { LucideIcon } from "lucide-react";

type NavItem = { href: string; label: string; icon: LucideIcon; superAdminOnly?: boolean; group: string };
const navItems: NavItem[] = [
  { href: "/admin/dashboard", label: "Overview", icon: LayoutDashboard, group: "Overview" },
  { href: "/admin/dashboard/products", label: "Products", icon: Package, group: "Catalog" },
  { href: "/admin/dashboard/categories", label: "Categories", icon: Shapes, group: "Catalog" },
  { href: "/admin/dashboard/gallery", label: "Gallery", icon: Images, group: "Catalog" },
  { href: "/admin/dashboard/orders", label: "Orders", icon: ShoppingCart, group: "Sales" },
  { href: "/admin/dashboard/customers", label: "Customers", icon: Users, group: "Sales" },
  { href: "/admin/dashboard/coupons", label: "Coupons", icon: Tag, group: "Sales" },
  { href: "/admin/dashboard/shipping", label: "Shipping", icon: Truck, group: "Sales" },
  { href: "/admin/dashboard/campaigns?view=dashboard", label: "Campaign Dashboard", icon: Megaphone, group: "Marketing" },
  { href: "/admin/dashboard/campaigns?view=campaigns", label: "Seasonal Campaigns", icon: Tag, group: "Marketing" },
  { href: "/admin/dashboard/campaigns?view=templates", label: "Campaign Templates", icon: Shapes, group: "Marketing" },
  { href: "/admin/dashboard/campaigns?view=banners", label: "Promotional Banners", icon: Images, group: "Marketing" },
  { href: "/admin/dashboard/discounts", label: "Discounts & Promotions", icon: Tag, group: "Marketing" },
  { href: "/admin/dashboard/campaigns?view=scheduling", label: "Campaign Scheduling", icon: Activity, group: "Marketing" },
  { href: "/admin/dashboard/messages", label: "Messages", icon: Mail, group: "Content" },
  { href: "/admin/dashboard/faqs", label: "FAQs", icon: HelpCircle, group: "Content" },
  { href: "/admin/dashboard/cookies", label: "Cookie Banner", icon: Cookie, group: "Content" },
  { href: "/admin/dashboard/whatsapp", label: "WhatsApp Button", icon: MessageCircle, group: "Content" },
  { href: "/admin/dashboard/users", label: "Users", icon: Users, superAdminOnly: true, group: "System" },
  { href: "/admin/dashboard/activity", label: "Activity", icon: Activity, group: "System" },
  { href: "/admin/dashboard/settings", label: "Settings", icon: Settings, group: "System" },
];

type DashboardSidebarProps = {
  unreadCount: number;
  pathname: string;
  session: SessionPayload;
  onLogout: () => void;
  onNavigate: () => void;
};

function DashboardSidebar({
  unreadCount,
  pathname,
  session,
  onLogout,
  onNavigate,
}: Readonly<DashboardSidebarProps>) {
  const searchParams = useSearchParams();
  const currentView = searchParams.get("view") || "dashboard";
  const visibleNav = navItems.filter(
    (item) => !item.superAdminOnly || session.role === "super_admin",
  );
  const groups = [...new Set(visibleNav.map((i) => i.group))];
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const toggle = (g: string) => setCollapsed((prev) => ({ ...prev, [g]: !prev[g] }));

  return (
    <aside className="flex h-full w-full flex-col border-r border-white/10 bg-slate-950 text-white">
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-6 py-6">
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl shadow-lg" style={{ background: "linear-gradient(135deg, var(--cp-primary, #ec4899), var(--cp-accent, #7c3aed))", boxShadow: "0 10px 20px color-mix(in srgb, var(--cp-primary, #ec4899) 20%, transparent)" }}>
            <ShieldCheck size={16} className="text-white" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight tracking-tight">Shanty Mac</p>
            <p className="text-xs text-slate-400">Admin Panel</p>
          </div>
        </div>
      </div>

      <nav className="admin-sidebar-nav min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-4">
        {groups.map((group) => {
          const items = visibleNav.filter((i) => i.group === group);
          const isCollapsed = !!collapsed[group];
          return (
            <div key={group} className="mb-2">
              <button
                type="button"
                onClick={() => toggle(group)}
                className="flex w-full items-center justify-between px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-300"
              >
                {group}
                {isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
              </button>
              {!isCollapsed && (
                <div className="space-y-1">
                  {items.map(({ href, label, icon: Icon }) => {
                    const [hrefPath, hrefQuery] = href.split("?");
                    const targetView = hrefQuery ? new URLSearchParams(hrefQuery).get("view") : null;
                    const isIndex = hrefPath === "/admin/dashboard";
                    const active = targetView
                      ? pathname === hrefPath && currentView === targetView
                      : isIndex
                        ? pathname === hrefPath
                        : pathname === hrefPath || pathname.startsWith(`${hrefPath}/`);

                    return (
                      <Link
                        key={href}
                        href={href}
                        onClick={onNavigate}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                          active
                            ? "border border-white/10 bg-white/10 text-white shadow-inner"
                            : "text-slate-400 hover:bg-white/5 hover:text-white"
                        }`}
                      >
                        <Icon size={17} className="shrink-0" />
                        {label}
                        {href === "/admin/dashboard/messages" && unreadCount > 0 && (
                          <span className="ml-auto rounded-full bg-pink-500 px-1.5 py-0.5 text-xs font-bold leading-none text-white">
                            {unreadCount}
                          </span>
                        )}
                        {active && href !== "/admin/dashboard/messages" && <ChevronRight size={14} className="ml-auto opacity-60" />}
                        {active && href === "/admin/dashboard/messages" && unreadCount === 0 && <ChevronRight size={14} className="ml-auto opacity-60" />}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-white/10 px-3 py-4">
        <div className="mb-2 rounded-xl bg-white/5 px-3 py-3">
          <p className="text-xs font-semibold text-white truncate">{session.username}</p>
          <p className="text-xs capitalize text-slate-400">{session.role.replace("_", " ")}</p>
        </div>
        <Link
          href="/"
          className="mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-400 transition-all hover:bg-white/5 hover:text-white"
        >
          <ExternalLink size={17} />
          View Site
        </Link>
        <button
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-400 transition-all hover:bg-red-500/10 hover:text-red-300"
        >
          <LogOut size={17} />
          Sign out
        </button>
      </div>
    </aside>
  );
}

export default function DashboardShell({
  children,
  session,
  unreadCount = 0,
}: {
  children: React.ReactNode;
  session: SessionPayload;
  unreadCount?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin");
  };

  return (
    <div className="admin-shell flex h-dvh overflow-hidden">
      {/* Desktop sidebar */}
      <div className="hidden h-full shrink-0 md:flex md:w-72">
        <DashboardSidebar
          unreadCount={unreadCount}
          pathname={pathname}
          session={session}
          onLogout={handleLogout}
          onNavigate={() => setSidebarOpen(false)}
        />
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-50 flex h-full w-72 max-w-[85vw]">
            <DashboardSidebar
              unreadCount={unreadCount}
              pathname={pathname}
              session={session}
              onLogout={handleLogout}
              onNavigate={() => setSidebarOpen(false)}
            />
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Main */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex shrink-0 items-center gap-4 border-b border-slate-200/70 bg-white/75 px-4 py-4 backdrop-blur md:px-6">
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen(true)}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 shadow-sm transition hover:text-slate-800 md:hidden"
          >
            <Menu size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Dashboard</p>
            <p className="truncate text-sm text-slate-600 sm:text-base">
              Welcome back, <strong className="font-semibold text-slate-900">{session.username}</strong>
            </p>
          </div>
        </header>

        {/* Content */}
        <main className="admin-main flex-1">{children}</main>
      </div>
    </div>
  );
}
