import { Info } from "lucide-react";

const cards = [
  { zoom: "+2%", color: "caldo", speed: "1.00×", from: "#3b1d7a", to: "#b98bff" },
  { zoom: "+5%", color: "freddo", speed: "1.02×", from: "#0e3a4a", to: "#6fe3c8" },
  { zoom: "+8%", color: "contrasto", speed: "0.97×", from: "#4a1b1b", to: "#ffb27a" },
  { zoom: "+3%", color: "desaturato", speed: "1.04×", from: "#1d2340", to: "#9fb4ff" },
  { zoom: "+10%", color: "caldo", speed: "1.00×", from: "#3d2a07", to: "#f5d16b" },
  { zoom: "+1%", color: "neutro", speed: "1.01×", from: "#1c1c22", to: "#a9a9c4" },
  { zoom: "+6%", color: "freddo", speed: "0.98×", from: "#082e2a", to: "#8fe3a4" },
  { zoom: "+4%", color: "contrasto", speed: "1.03×", from: "#3a1230", to: "#ff9ad5" },
  { zoom: "+9%", color: "desaturato", speed: "1.00×", from: "#2a1c17", to: "#e2b496" },
  { zoom: "+2%", color: "caldo", speed: "1.05×", from: "#20163d", to: "#b4a0ff" },
];

/** Illustrative placeholder grid: no real creator content, no fake screenshots. */
export function DemoVariantsGrid() {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-elevated px-2.5 py-1 text-[11px] font-medium text-muted">
          <Info className="h-3 w-3" /> Esempio illustrativo
        </span>
        <p className="text-xs text-muted">Non sono risultati reali e non sono video dell'app.</p>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card, index) => (
          <li key={index} className="group">
            <div
              className="relative aspect-[9/16] overflow-hidden rounded-xl border border-line"
              style={{ background: `linear-gradient(160deg, ${card.from} 0%, ${card.to} 100%)` }}
              aria-hidden="true"
            >
              <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_30%_20%,white,transparent_45%)]" />
              <div className="absolute left-2 top-2 rounded-md bg-black/35 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                V{String(index + 1).padStart(2, "0")}
              </div>
              <div className="absolute inset-x-0 bottom-0 space-y-1 bg-gradient-to-t from-black/70 to-transparent p-2 text-[10px] text-white">
                <p className="font-medium">Prova d'anteprima</p>
                <p className="text-white/70">esempio</p>
              </div>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] text-muted">
              <span className="rounded border border-line px-1.5 py-0.5">zoom {card.zoom}</span>
              <span className="rounded border border-line px-1.5 py-0.5">{card.color}</span>
              <span className="rounded border border-line px-1.5 py-0.5">{card.speed}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
