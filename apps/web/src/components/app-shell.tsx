import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { BarChart3, LayoutGrid, LogOut, Menu, Plus, Settings, X } from "lucide-react";
import { PLAN_RULES_HELPER } from "./plan-label";
import { appName } from "../lib/config";
import { useAuth } from "../lib/auth";
import { useProfile } from "../lib/queries";
import { cn, initials } from "../lib/utils";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { DemoBanner } from "./demo-banner";
import { buttonClasses, Progress } from "./ui";
import { planById } from "@app/shared";

const navItems = [
  { to: "/app", label: "Dashboard", icon: LayoutGrid, end: true },
  { to: "/app/lotti/nuovo", label: "Nuovo lotto", icon: Plus },
  { to: "/app/analisi", label: "Analisi", icon: BarChart3 },
  { to: "/app/impostazioni", label: "Impostazioni", icon: Settings },
];

export function AppShell() {
  const { user, signOutUser } = useAuth();
  const { data: profile } = useProfile();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const plan = planById(profile?.subscription.plan ?? "none");
  const used = profile?.usage.variantsGenerated ?? 0;
  const limit = profile?.usage.variantsLimit ?? PLAN_RULES_HELPER;
  const percent = limit > 0 ? (used / limit) * 100 : 0;
  const active = profile ? ["active", "trialing"].includes(profile.subscription.status) : false;

  const handleSignOut = async () => {
    await signOutUser();
    navigate("/");
  };

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center justify-between">
        <Logo to="/app" />
        <button
          type="button"
          className="rounded-lg p-2 text-muted hover:bg-elevated lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Chiudi il menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex flex-col gap-1" aria-label="Sezioni della app">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-elevated hover:text-fg",
                  isActive && "bg-surface text-fg shadow-soft",
                )
              }
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3">
        <Link
          to="/app/lotti/nuovo"
          className={buttonClasses("accent", "md", "w-full")}
          onClick={() => setOpen(false)}
        >
          <Plus className="h-4 w-4" /> Nuovo lotto
        </Link>

        <div className="rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">{plan ? plan.name : "Nessun piano"}</span>
            <Link to="/prezzi" className="text-muted underline-offset-2 hover:underline">
              {active ? "Gestisci" : "Attiva"}
            </Link>
          </div>
          <p className="mt-2 text-xs text-muted">
            {used} di {limit} varianti usate questo mese
          </p>
          <div className="mt-2">
            <Progress value={percent} label="Quota varianti usata" />
          </div>
          {!active ? (
            <p className="mt-2 text-[11px] font-medium text-warn">Abbonamento non attivo: generazione e invii bloccati.</p>
          ) : null}
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold">
            {initials(user?.displayName ?? "C")}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">{user?.displayName}</p>
            <p className="truncate text-[11px] text-muted">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-lg p-1.5 text-muted hover:bg-elevated hover:text-fg"
            aria-label="Esci dall'account"
            title="Esci"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-bg">
      <DemoBanner />
      <div className="mx-auto flex w-full max-w-[1400px]">
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-line bg-bg lg:block">
          {sidebar}
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-bg/90 px-4 backdrop-blur lg:px-8">
            <button
              type="button"
              className="rounded-lg border border-line p-2 text-muted lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Apri il menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <p className="hidden text-sm text-muted lg:block">{appName} · area riservata</p>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Link to="/app/lotti/nuovo" className={buttonClasses("primary", "sm", "lg:hidden")}>
                <Plus className="h-4 w-4" /> Lotto
              </Link>
            </div>
          </header>

          <main id="contenuto" className="px-4 py-6 lg:px-8 lg:py-10">
            <Outlet />
          </main>
        </div>
      </div>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 left-0 w-72 border-r border-line bg-bg shadow-lift">{sidebar}</div>
        </div>
      ) : null}
    </div>
  );
}
