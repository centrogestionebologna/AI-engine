import { onCall, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { FREE_BUFF_TASKS } from "@app/shared";
import { REGION } from "./lib/env.js";
import { enforceRateLimit, requireUid } from "./lib/admin.js";
import { generateWithAnyProvider } from "./ai.js";

const taskInput = z.object({
  tasks: z.array(z.string()).min(1).max(FREE_BUFF_TASKS.length),
  title: z.string().trim().max(120).optional(),
  input: z.string().trim().max(6_000).optional(),
});

const BASE = "Sei un assistente editoriale per Instagram. Lavori in italiano, con risposte concrete e brevi.";

function promptFor(id: string, title: string, input: string): string {
  const context = [
    title ? `Titolo o tema: "${title}".` : "",
    input ? `Materiale di partenza:\n${input}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  switch (id) {
    case "brief":
      return `${BASE}\n${context}\n\nScrivi un brief operativo di massimo 4 righe: pubblico, taglio creativo, messaggio chiave e invito all'azione. Non usare titoli.`;
    case "captions":
      return `${BASE}\n${context}\n\nScrivi 5 didascalie Instagram distinte, ognuna di massimo 180 caratteri. Metti una riga con soli tre trattini (---) tra una didascalia e l'altra. Non numerarle e non aggiungere altro testo.`;
    case "hashtags":
      return `${BASE}\n${context}\n\nScrivi 12 hashtag pertinenti in italiano, separati da uno spazio. Rispondi solo con gli hashtag.`;
    case "hooks":
      return `${BASE}\n${context}\n\nScrivi 5 hook per i primi 3 secondi di un Reel. Ognuno deve stare in una riga e avere massimo 12 parole. Numerale da 1 a 5.`;
    case "calendar":
      return `${BASE}\n${context}\n\nPrepara un calendario editoriale di 7 giorni. Per ogni giorno scrivi una riga in questo formato: Giorno | Idea | Formato (Reel, carosello o storia) | Invito all'azione. Non aggiungere altro.`;
    case "repurpose":
      return `${BASE}\n${context}\n\nRiadatta il materiale in tre blocchi, con questi titoli: REEL (script di 30 secondi), CAROSELLO (6 slide, una riga per slide), STORIA (3 frame). Resta fedele ai fatti presenti nel materiale.`;
    case "clean-data":
      return `${BASE}\n${context}\n\nPulisci i dati e restituisci una tabella Markdown con intestazioni coerenti. Ordina le righe, uniforma i formati e segnala i valori mancanti con "n/d". Non inventare dati. In fondo elenca in una riga i problemi trovati.`;
    case "analyze-metrics":
      return `${BASE}\n${context}\n\nAnalizza i numeri. Scrivi: 1) cosa funziona, 2) cosa non funziona, 3) tre azioni concrete per il prossimo post, 4) quali dati mancano per un'analisi migliore. Massimo 12 righe.`;
    case "comments":
      return `${BASE}\n${context}\n\nRiassumi i commenti in: temi principali, sentiment prevalente, tre domande frequenti, tre idee per nuovi contenuti. Massimo 12 righe.`;
    case "quality":
      return `${BASE}\n${context}\n\nControlla il testo. Elenca i problemi in ordine di gravità (alta, media, bassa), ognuno con la correzione proposta. Controlla errori, claim rischiosi o non dimostrabili, invito all'azione debole e hashtag. Se non trovi problemi, scrivi "Nessun problema rilevante".`;
    default:
      return `${BASE}\n${context}\n\nDai un suggerimento operativo in massimo 5 righe.`;
  }
}

/**
 * Runs the Freebuff tasks the user selected. Each task is one prompt; the first
 * configured AI provider answers, and a failure on one task does not stop the others.
 */
export const freebuffTasks = onCall({ region: REGION, timeoutSeconds: 180 }, async (request) => {
  const uid = requireUid(request);
  await enforceRateLimit(uid, "freebuffTasks", 30, 3600);
  const parsed = taskInput.parse(request.data ?? {});
  const ids = Array.from(new Set(parsed.tasks)).filter((id) =>
    FREE_BUFF_TASKS.some((task) => task.id === id),
  );
  if (ids.length === 0) {
    throw new HttpsError("invalid-argument", "Scegli almeno un compito valido per Freebuff.");
  }

  const title = parsed.title ?? "";
  const input = parsed.input ?? "";
  const results: Array<{
    id: string;
    label: string;
    ok: boolean;
    provider?: string;
    output?: string;
    error?: string;
  }> = [];

  for (const id of ids) {
    const label = FREE_BUFF_TASKS.find((task) => task.id === id)?.label ?? id;
    try {
      const answer = await generateWithAnyProvider(promptFor(id, title, input));
      results.push({
        id,
        label,
        ok: true,
        provider: answer.provider,
        output: answer.text.trim().slice(0, 8_000),
      });
    } catch (error) {
      const caught = error as { code?: string; message?: string };
      results.push({
        id,
        label,
        ok: false,
        error: `${caught.code ?? "ai_error"}: ${caught.message ?? "errore sconosciuto"}`,
      });
    }
  }

  return { results, checkedAt: new Date().toISOString() };
});
