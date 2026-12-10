import { useState, type FormEvent } from "react";
import { CircleAlert, Eraser, Save, Sparkles, Trash2 } from "lucide-react";
import { api, type SetupStatus } from "../lib/api";
import { autoValue, type SetupSection } from "../lib/setup-fields";
import { errorMessage } from "../lib/utils";
import { Alert, Button, Field, Input } from "./ui";

interface SetupKeyFormProps {
  section: SetupSection;
  status: SetupStatus | null;
  backendUrl: string;
  onSaved: () => void;
}

export function SetupKeyForm({ section, status, backendUrl, onSaved }: SetupKeyFormProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"save" | "test" | "clear" | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; lines: string[] } | null>(null);

  const backendReady = Boolean(backendUrl);
  const statusOf = (key: string) => status?.keys.find((item) => item.key === key) ?? null;
  const filled = Object.entries(values).filter(([, value]) => value.trim());

  const autofill = () => {
    const next = { ...values };
    const notes: string[] = [];
    for (const field of section.fields) {
      if (!field.autoFill) continue;
      if (next[field.key]?.trim()) continue;
      if (statusOf(field.key)?.configured) continue;
      if (field.autoFill !== "random-secret" && !backendReady) continue;
      next[field.key] = autoValue(field.autoFill, backendUrl);
      notes.push(field.key);
    }
    setValues(next);
    setFeedback(
      notes.length > 0
        ? { ok: true, lines: [`Campi compilati: ${notes.join(", ")}. Controlla e premi Salva.`] }
        : { ok: false, lines: ["Nessun campo da compilare: sono già impostati oppure manca l'URL del backend."] },
    );
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!backendReady) {
      setFeedback({ ok: false, lines: ["Prima salva l'URL del backend qui sopra."] });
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
          "Premi Verifica per provare la connessione reale.",
        ],
      });
      onSaved();
    } catch (caught) {
      setFeedback({ ok: false, lines: [errorMessage(caught)] });
    } finally {
      setBusy(null);
    }
  };

  const clearKey = async (key: string) => {
    setBusy("clear");
    setFeedback(null);
    try {
      await api.saveSetupSecrets({ [key]: "" });
      setFeedback({ ok: true, lines: [`${key} rimosso dal database dell'app.`] });
      onSaved();
    } catch (caught) {
      setFeedback({ ok: false, lines: [errorMessage(caught)] });
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    if (!backendReady) {
      setFeedback({ ok: false, lines: ["Prima salva l'URL del backend qui sopra."] });
      return;
    }
    const providers = section.testProviders ?? [];
    if (!providers.length) return;
    setBusy("test");
    setFeedback(null);
    const lines: string[] = [];
    let allOk = true;
    for (const provider of providers) {
      try {
        const result = await api.testIntegration(provider);
        if (!result.ok) allOk = false;
        lines.push(`${provider}: ${result.ok ? "OK" : result.code} · ${result.message}`);
      } catch (caught) {
        allOk = false;
        lines.push(`${provider}: errore · ${errorMessage(caught)}`);
      }
    }
    setFeedback({ ok: allOk, lines });
    setBusy(null);
  };

  return (
    <form className="mt-3 space-y-3" onSubmit={save}>
      <div className="grid gap-3 sm:grid-cols-2">
        {section.fields.map((field) => {
          const state = statusOf(field.key);
          return (
            <Field
              key={field.key}
              label={field.label}
              htmlFor={`setup-${field.key}`}
              hint={field.hint}
            >
              <Input
                id={`setup-${field.key}`}
                type={field.secret ? "password" : "text"}
                value={values[field.key] ?? ""}
                onChange={(event) => setValues((previous) => ({ ...previous, [field.key]: event.target.value }))}
                placeholder={state?.configured ? "•••••• già impostata · lascia vuoto per non cambiarla" : field.placeholder}
                autoComplete="off"
                spellCheck={false}
                disabled={!backendReady}
              />
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <code className="rounded bg-elevated px-1.5 py-0.5 text-fg">{field.key}</code>
                {state?.configured ? (
                  <span className="text-ok">
                    impostata {state.source === "environment" ? "su Render" : "dall'app"}
                  </span>
                ) : (
                  <span className="text-muted">{field.optional ? "facoltativo" : "mancante"}</span>
                )}
                {field.link ? (
                  <a
                    href={field.link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-brand underline underline-offset-2"
                  >
                    {field.link.label}
                  </a>
                ) : null}
                {state?.configured ? (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-danger underline underline-offset-2"
                    onClick={() => void clearKey(field.key)}
                  >
                    <Trash2 className="h-3 w-3" /> rimuovi
                  </button>
                ) : null}
              </div>
            </Field>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" loading={busy === "save"} disabled={!backendReady}>
          <Save className="h-3.5 w-3.5" /> Salva in modo sicuro
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={autofill} disabled={!backendReady}>
          <Sparkles className="h-3.5 w-3.5" /> Compila campi automatici
        </Button>
        {section.testProviders?.length ? (
          <Button type="button" variant="outline" size="sm" loading={busy === "test"} onClick={() => void test()}>
            Verifica con la chiave vera
          </Button>
        ) : null}
        {filled.length ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => setValues({})}>
            <Eraser className="h-3.5 w-3.5" /> Svuota i campi
          </Button>
        ) : null}
      </div>

      {section.note ? <p className="text-[11px] text-muted">{section.note}</p> : null}

      {feedback ? (
        <Alert tone={feedback.ok ? "success" : "danger"} title={feedback.ok ? "Fatto" : "Operazione non riuscita"}>
          <ul className="space-y-1 break-words">
            {feedback.lines.map((line) => (
              <li key={line} className="flex gap-1.5">
                <CircleAlert className="mt-0.5 h-3 w-3 shrink-0" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </Alert>
      ) : null}
    </form>
  );
}
