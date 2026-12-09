import { Link } from "react-router-dom";
import { appName } from "../lib/config";
import { cn } from "../lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center gap-[3px] rounded-[10px] bg-fg",
        className,
      )}
      aria-hidden="true"
    >
      <span className="h-4 w-[5px] rounded-full bg-accent" />
      <span className="h-4 w-[5px] rounded-full bg-brand" />
    </span>
  );
}

export function Logo({ to = "/", compact = false }: { to?: string; compact?: boolean }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 rounded-lg" aria-label={`${appName}, home`}>
      <LogoMark />
      {compact ? null : <span className="text-[15px] font-semibold tracking-tight">{appName}</span>}
    </Link>
  );
}
