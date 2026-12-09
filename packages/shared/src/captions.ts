import { LIMITS } from "./config.js";

const HOOKS = [
  "Prima di rifarlo, guarda qui",
  "Il dettaglio che cambia tutto",
  "3 cose che avrei voluto sapere",
  "Lo faccio in questo modo",
  "Nessuno me l'aveva detto",
  "Errore numero uno",
  "Versione veloce",
  "Dietro le quinte",
  "Rifallo con me",
  "Salvalo per dopo",
];

const CLOSERS = [
  "Dimmi nei commenti se succede anche a te.",
  "Salva il Reel per la prossima volta.",
  "Segui per la parte due.",
  "Provalo e raccontami.",
  "Tieni questo trucco a portata di mano.",
];

/**
 * Caption suggestions, built from the variant index and the batch title.
 * They are only starting points: the user edits and approves every caption.
 */
export function suggestCaption(title: string, index: number, level: "light" | "medium" | "strong"): string {
  const hook = HOOKS[index % HOOKS.length];
  const closer = CLOSERS[(index + title.length) % CLOSERS.length];
  const tag = level === "strong" ? "Versione diretta." : level === "medium" ? "Versione più lenta." : "Versione essenziale.";
  return `${hook}\n\n${title.trim() || "Contenuto del giorno"} — ${tag}\n\n${closer}`;
}

export function captionLength(caption: string): { chars: number; limit: number; tooLong: boolean } {
  return {
    chars: caption.length,
    limit: LIMITS.captionMaxChars,
    tooLong: caption.length > LIMITS.captionMaxChars,
  };
}

export function suggestTitle(index: number): string {
  return `Lotto ${new Date().toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" })} · idea ${index}`;
}
