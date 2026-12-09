import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { BarChart3, LayoutGrid, Lightbulb, LogOut, Menu, Plus, Settings, Shield, X } from "lucide-react";
import { appName } from "../lib/config";
import { useAuth } from "../lib/auth";
import { useIsAdmin } from "../lib/queries";
import { cn, initials } from "../lib/utils";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

import { buttonClasses } from "./ui";

const navItems = [
  { to: "/app", label: "Dashboard", icon: LayoutGrid, end: true },
  { to: "/app/lotti/nuovo", label: "Nuovo lotto", icon: Plus },
  { to: "/app/analisi", label: "Analisi", icon: BarChart3 },
  { to: "/app/studio", label: "Studio", icon: Lightbulb },
  { to: "/app/impostazioni", label: "Impostazioni", icon: Settings },
];

export function AppShell() {
  const { user, signOutUser } = useAuth();
  const { data: isAdmin } = useIsAdmin();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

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
        {isAdmin ? (
          <NavLink
            to="/admin"
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-elevated hover:text-fg",
                isActive && "bg-surface text-fg shadow-soft",
              )
            }
          >
            <Shield className="h-4 w-4" /> Admin
          </NavLink>
        ) : null}
      </nav>

      <div className="mt-auto space-y-3">
        <Link
          to="/app/lotti/nuovo"
          className={buttonClasses("accent", "md", "w-full")}
          onClick={() => setOpen(false)}
        >
          <Plus className="h-4 w-4" /> Nuovo lotto
        </Link>

        <p className="rounded-xl border border-line bg-surface px-3 py-2 text-[11px] text-muted">
          Accesso gratuito · nessun pagamento
        </p>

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
