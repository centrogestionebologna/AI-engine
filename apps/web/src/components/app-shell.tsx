import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  LayoutGrid,
  Lightbulb,
  ListTree,
  Menu,
  Plus,
  Settings,
  SlidersHorizontal,
  UserRound,
  Wrench,
  X,
} from "lucide-react";
import { appName, isFirebaseConfigured, useApiBaseUrl } from "../lib/config";
import { useRealtimeSync } from "../lib/realtime";
import { cn } from "../lib/utils";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

import { buttonClasses } from "./ui";

const navItems = [
  { to: "/", label: "Workflow", icon: ListTree, end: true },
  { to: "/app", label: "Lotti", icon: LayoutGrid, end: true },
  { to: "/app/lotti/nuovo", label: "Nuovo lotto", icon: Plus },
  { to: "/app/analisi", label: "Analisi", icon: BarChart3 },
  { to: "/app/studio", label: "Studio", icon: Lightbulb },
];

const toolItems = [
  { to: "/app/profilo", label: "Profilo", icon: UserRound },
  { to: "/admin/motore", label: "Motore e soglie", icon: SlidersHorizontal },
  { to: "/admin/playbook", label: "Playbook", icon: BookOpen },
  { to: "/app/impostazioni", label: "Instagram", icon: Settings },
  { to: "/app/configurazione", label: "Configurazione", icon: Wrench },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-elevated hover:text-fg",
    isActive && "bg-surface text-fg shadow-soft",
  );

export function AppShell() {
  const [open, setOpen] = useState(false);
  const apiBaseUrl = useApiBaseUrl();
  const realtime = useRealtimeSync();

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center justify-between">
        <Logo to="/" />
        <button
          type="button"
          className="rounded-lg p-2 text-muted hover:bg-elevated lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Chiudi il menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex flex-col gap-1" aria-label="Sezioni del motore">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setOpen(false)} className={linkClass}>
              <Icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div>
        <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Strumenti</p>
        <nav className="flex flex-col gap-1" aria-label="Strumenti">
          {toolItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} onClick={() => setOpen(false)} className={linkClass}>
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto space-y-3">
        <Link
          to="/app/lotti/nuovo"
          className={buttonClasses("accent", "md", "w-full")}
          onClick={() => setOpen(false)}
        >
          <Plus className="h-4 w-4" /> Nuovo lotto
        </Link>

        <div className="rounded-xl border border-line bg-surface px-3 py-2 text-[11px] text-muted">
          <p className="font-medium text-fg">Uso personale</p>
          <p className="mt-0.5">Accesso con Google obbligatorio.</p>
          <p className="mt-1">Firebase: {isFirebaseConfigured ? "pronto" : "da configurare"}</p>
          <p className="truncate">Backend: {apiBaseUrl ? "collegato" : "da impostare"}</p>
          <p className={realtime.failed ? "text-warn" : "text-ok"}>
            Sincronizzazione:{" "}
            {realtime.failed
              ? "errore nelle regole Firestore"
              : realtime.listening > 0
                ? "in tempo reale"
                : "attesa dell'accesso"}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-bg">
      <div className="mx-auto flex w-full max-w-screen-2xl">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-line bg-bg lg:block 2xl:w-72">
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
            <p className="hidden text-sm text-muted lg:block">{appName} · motore personale</p>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Link to="/app/lotti/nuovo" className={buttonClasses("primary", "sm", "lg:hidden")}>
                <Plus className="h-4 w-4" /> Lotto
              </Link>
            </div>
          </header>

          <main id="contenuto" className="px-4 py-6 sm:px-6 lg:px-8 lg:py-10 2xl:px-12">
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
