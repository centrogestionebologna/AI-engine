import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, KeyRound, Save, ShieldCheck } from "lucide-react";
import { api, type SetupStatus } from "../lib/api";
import { useApiBaseUrl } from "../lib/config";
import { metaFor } from "../lib/service-keys";
import { errorMessage } from "../lib/utils";
import { Alert, Badge, Button, Field, Input } from "./ui";

interface ServiceKeyFormProps {
  serviceName: string;
  keys: string[];
  /** Provider noto a testIntegration: abilita il pulsante di verifica. */
  providerId?: string;
}

/**
 * Form del singolo servizio: salva le chiavi nel database dell'app.
 * Il backend le copia in process.env subito, senza toccare il pannello Render.
 */
export function ServiceKeyForm({ serviceName, keys, providerId }: ServiceKeyFormProps) {
  const apiBaseUrl = useApiBaseUrl();
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; lines: string[] } | null>(null);

  const backendReady = Boolean(apiBaseUrl);
  const statusOf = (key: string) => status?.keys.find((item) => item.key === key) ?? null;
  const filled = Object.entries(values).filter(([, value]) => value.trim());

  const loadStatus = async () => {
    if (!backendReady) return;
    try {
      setStatus(await api.getSetupStatus());
    } catch {
      // Lo stato non è indispensabile: il form funziona anche senza.
    }
  };

  useEffect(() => {
    void loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBaseUrl]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!backendReady) {
      setFeedback({ ok: false, lines: ["Manca l'URL del backend. Apri Configurazione e inseriscilo."] });
      return;
    }
    if (!filled.length) {
      setFeedback({ ok: false, lines: ["Scrivi almeno un valore."] });
      return;
    }
    setBusy("save");
    setFeedback(null);
    try {
      const result = await api.saveSetupSecrets(Object.fromEntries(filled));
      setValues({});
      setFeedback({
        ok: true,
        lines: [
          `Salvati: ${result.saved.join(", ") || "nessuno"}. Il backend li sta già usando, senza riavvio.`,
          ...(result.removed.length ? [`Rimossi: ${result.removed.join(", ")}.`] : []),
        ],
      });
      await loadStatus();
    } catch (caught) {
      setFeedback({ ok: false, lines: [errorMessage(caught)] });
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    if (!providerId) return;
    setBusy("test");
    setFeedback(null);
    try {
      const result = await api.testIntegration(providerId);
      setFeedback({
        ok: result.ok,
        lines: [`${result.code}${result.status ? ` · HTTP ${result.status}` : ""} · ${result.message}`],
      });
    } catch (caught) {
      setFeedback({ ok: false, lines: [errorMessage(caught)] });
    } finally {
      setBusy(null);
    }
  };

  return (
    <form
      className="space-y-3 rounded-xl border border-brand/30 bg-brand-soft/40 p-3"
      onSubmit={save}
    >
      <div className="flex flex-wrap items-center gap-2">
        <KeyRound className="h-3.5 w-3.5 text-brand" />
        <p className="text-xs font-semibold">Chiavi di {serviceName}</p>
        <Badge tone={backendReady ? "brand" : "warn"}>{backendReady ? "backend pronto" : "backend mancante"}</Badge>
      </div>
      <p className="text-[11px] leading-relaxed text-muted">
        Incolla i valori qui. Finiscono nel database dell'app e il backend li usa subito: non devi aprire il pannello
        Render.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        {keys.map((key) => {
          const meta = metaFor(key);
          const state = statusOf(key);
          return (
            <Field key={key} label={meta.label} htmlFor={`node-key-${key}`} hint={meta.hint}>
              <Input
                id={`node-key-${key}`}
                type={meta.secret ? "password" : "text"}
                value={values[key] ?? ""}
                onChange={(event) => setValues((previous) => ({ ...previous, [key]: event.target.value }))}
                placeholder={state?.configured ? "•••••• già impostata · lascia vuoto per non cambiarla" : meta.placeholder}
                autoComplete="off"
                spellCheck={false}
                disabled={!backendReady}
              />
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <code className="rounded bg-surface px-1.5 py-0.5 font-mono">{key}</code>
                {state?.configured ? (
                  <span className="inline-flex items-center gap-1 text-ok">
                    <CheckCircle2 className="h-3 w-3" /> {state.source === "environment" ? "su Render" : "salvata"}
                  </span>
                ) : (
                  <span className="text-muted">mancante</span>
                )}
                {meta.link ? (
                  <a
                    href={meta.link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-brand underline underline-offset-2"
                  >
                    {meta.link.label}
                  </a>
                ) : null}
              </div>
            </Field>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" loading={busy === "save"} disabled={!backendReady}>
          <Save className="h-3.5 w-3.5" /> Salva chiavi
        </Button>
        {providerId ? (
          <Button type="button" variant="outline" size="sm" loading={busy === "test"} onClick={() => void test()} disabled={!backendReady}>
            <ShieldCheck className="h-3.5 w-3.5" /> Verifica con la chiave vera
          </Button>
        ) : null}
      </div>

      {feedback ? (
        <Alert tone={feedback.ok ? "success" : "danger"} title={feedback.ok ? "Fatto" : "Operazione non riuscita"}>
          <ul className="space-y-1 break-words">
            {feedback.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Alert>
      ) : null}
    </form>
  );
}
