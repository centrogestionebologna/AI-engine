import { Link, NavLink, Outlet } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { appName, isFirebaseConfigured, supportEmail } from "../lib/config";
import { useAuth } from "../lib/auth";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

import { buttonClasses } from "./ui";
import { cn } from "../lib/utils";
import { LEGAL_ENTITY, PRODUCT_RULES } from "@app/shared";

const navItems = [
  { to: "/", label: "Come funziona" },
  { to: "/faq", label: "FAQ" },
];

export function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col">
      {!isFirebaseConfigured ? (
        <div className="border-b border-warn/40 bg-warn/10 px-4 py-2 text-xs text-fg">
          <strong className="font-semibold">Configurazione richiesta.</strong> Il progetto Firebase non è impostato: le
          aree riservate non funzionano. <Link to="/setup" className="underline underline-offset-2">Istruzioni</Link>
        </div>
      ) : null}
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigazione principale">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-elevated hover:text-fg",
                    isActive && "text-fg",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {user ? (
              <Link to="/app" className={cn(buttonClasses("primary", "sm"), "hidden sm:inline-flex")}>
                Vai alla dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden rounded-lg px-3 py-2 text-sm text-muted hover:text-fg sm:block">
                  Accedi
                </Link>
                <Link to="/registrati" className={cn(buttonClasses("primary", "sm"), "hidden sm:inline-flex")}>
                  Inizia
                </Link>
              </>
            )}
            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line md:hidden"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-label="Apri il menu"
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
        {open ? (
          <nav className="border-t border-line bg-bg px-5 py-3 md:hidden" aria-label="Navigazione mobile">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm text-muted hover:bg-elevated hover:text-fg"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 space-y-1 border-t border-line pt-2">
              {user ? (
                <Link
                  to="/app"
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-2.5 text-sm font-medium text-fg"
                >
                  Vai alla dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setOpen(false)}
                    className="block rounded-lg px-3 py-2.5 text-sm text-muted hover:text-fg"
                  >
                    Accedi
                  </Link>
                  <Link
                    to="/registrati"
                    onClick={() => setOpen(false)}
                    className="block rounded-lg px-3 py-2.5 text-sm font-medium text-fg"
                  >
                    Crea un account
                  </Link>
                </>
              )}
            </div>
          </nav>
        ) : null}
      </header>

      <main id="contenuto" className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="space-y-3">
            <Logo />
            <p className="max-w-sm text-sm text-muted">
              Un video già girato diventa fino a 10 Reel di prova su Instagram. Tu scegli i ganci, {appName} prepara le
              varianti e rispetta i tempi di invio.
            </p>
            <p className="max-w-md text-xs text-muted">
              {LEGAL_ENTITY} · {supportEmail}
            </p>
          </div>
          <div className="space-y-2 text-sm">
            <p className="eyebrow">Prodotto</p>
            <Link to="/faq" className="block text-muted hover:text-fg">Domande frequenti</Link>
            <Link to="/registrati" className="block text-muted hover:text-fg">Crea un account</Link>
            <Link to="/login" className="block text-muted hover:text-fg">Accedi</Link>
          </div>
          <div className="space-y-2 text-sm">
            <p className="eyebrow">Legale</p>
            <Link to="/legal/termini" className="block text-muted hover:text-fg">Termini di servizio</Link>
            <Link to="/legal/privacy" className="block text-muted hover:text-fg">Privacy policy</Link>
            <Link to="/legal/data-deletion" className="block text-muted hover:text-fg">Cancellazione dati</Link>
          </div>
        </div>
        <div className="border-t border-line">
          <div className="container-page flex flex-col gap-3 py-6 text-xs text-muted md:flex-row md:items-start md:justify-between">
            <p>© {new Date().getFullYear()} {LEGAL_ENTITY}. Tutti i diritti riservati.</p>
            <p className="max-w-2xl md:text-right">
              {PRODUCT_RULES[4]} Instagram è un marchio di Meta Platforms, Inc. Questo servizio non è affiliato a Meta.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
