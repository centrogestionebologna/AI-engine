import { FlaskConical } from "lucide-react";
import { isDemo } from "../lib/config";

export function DemoBanner() {
  if (!isDemo) return null;
  return (
    <div className="flex items-center gap-2 border-b border-line bg-brand-soft px-4 py-2 text-xs text-fg">
      <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <p>
        <strong className="font-semibold">Modalità demo locale.</strong> Dati nel browser, pagamenti e invii simulati,
        rendering finto. Nessun video lascia questo dispositivo.
      </p>
    </div>
  );
}
