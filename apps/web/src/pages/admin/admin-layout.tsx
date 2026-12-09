import { Link, NavLink, Outlet } from "react-router-dom";
import { ArrowLeft, BookOpen, LayoutDashboard, Shield, SlidersHorizontal } from "lucide-react";
import { Logo } from "../../components/logo";
import { ThemeToggle } from "../../components/theme-toggle";
import { cn } from "../../lib/utils";

const links = [
  { to: "/admin", label: "Panoramica", icon: LayoutDashboard, end: true },
  { to: "/admin/motore", label: "Motore", icon: SlidersHorizontal },
  { to: "/admin/playbook", label: "Playbook", icon: BookOpen },
];

export function AdminLayout() {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-3">
            <Logo to="/admin" />
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold">
              <Shield className="h-3 w-3" /> Admin
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/app"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-muted hover:bg-elevated hover:text-fg"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Area utente
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl gap-6 px-5 py-6 lg:grid-cols-[200px_1fr]">
        <nav className="flex gap-1 lg:flex-col" aria-label="Sezioni admin">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:bg-elevated hover:text-fg",
                    isActive && "bg-surface text-fg shadow-soft",
                  )
                }
              >
                <Icon className="h-4 w-4" /> {item.label}
              </NavLink>
            );
          })}
        </nav>
        <main className="min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
