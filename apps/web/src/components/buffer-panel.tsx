import { useEffect, useState } from "react";
import { Loader2, RefreshCw, Send } from "lucide-react";
import { api, type BufferChannel } from "../lib/api";
import { errorMessage } from "../lib/utils";
import { Alert, Badge, Button, Field, Input, Select, Textarea } from "./ui";

function localDateTime(minutesAhead: number): string {
  const date = new Date(Date.now() + minutesAhead * 60_000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const SERVICE_LABELS: Record<string, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  twitter: "X",
  tiktok: "TikTok",
  youtube: "YouTube",
  threads: "Threads",
  pinterest: "Pinterest",
  googlebusiness: "Google Business",
  mastodon: "Mastodon",
  bluesky: "Bluesky",
};

/**
 * Pannello del nodo Buffer: legge i canali dal backend e manda il post
 * alla Publish API. Il token arriva dal modulo delle chiavi sopra.
 */
export function BufferPanel() {
  const [channels, setChannels] = useState<BufferChannel[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [channelId, setChannelId] = useState("");
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"addToQueue" | "customScheduled" | "shareNow">("addToQueue");
  const [dueAt, setDueAt] = useState(() => localDateTime(60));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; lines: string[] } | null>(null);

  const loadChannels = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await api.bufferChannels();
      setChannels(response.channels);
      if (!response.ok) setLoadError(`${response.code}: ${response.message}`);
      setChannelId((current) => current || response.channels[0]?.id || "");
    } catch (caught) {
      setLoadError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadChannels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = async () => {
    if (!channelId) {
      setResult({ ok: false, lines: ["Scegli un canale Buffer. Se l'elenco è vuoto, salva prima il token."] });
      return;
    }
    if (!text.trim()) {
      setResult({ ok: false, lines: ["Scrivi il testo del post."] });
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const response = await api.bufferSchedule({
        text: text.trim(),
        channelId,
        mode,
        dueAt: mode === "customScheduled" ? dueAt : undefined,
      });
      setResult({ ok: response.ok, lines: [`${response.code}: ${response.message}`] });
      if (response.ok) setText("");
    } catch (caught) {
      setResult({ ok: false, lines: [errorMessage(caught)] });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-blue-500/40 bg-blue-500/5 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs font-semibold">Programma su Buffer</p>
        <Badge tone={channels.length ? "success" : "warn"}>
          {channels.length ? `${channels.length} canali` : "nessun canale"}
        </Badge>
        <Button variant="ghost" size="sm" className="ml-auto" loading={loading} onClick={() => void loadChannels()}>
          <RefreshCw className="h-3.5 w-3.5" /> Ricarica canali
        </Button>
      </div>

      {loadError ? (
        <Alert tone="warn" title="Canali non disponibili">
          <p className="break-words">{loadError}</p>
        </Alert>
      ) : null}

      {loading && !channels.length ? (
        <p className="flex items-center gap-2 text-[11px] text-muted">
          <Loader2 className="h-3 w-3 animate-spin" /> Lettura dei canali da Buffer…
        </p>
      ) : null}

      <Field label="Canale" htmlFor="buffer-channel">
        <Select
          id="buffer-channel"
          value={channelId}
          onChange={(event) => setChannelId(event.target.value)}
          disabled={busy || channels.length === 0}
        >
          {channels.length === 0 ? <option value="">Nessun canale</option> : null}
          {channels.map((channel) => (
            <option key={channel.id} value={channel.id}>
              {SERVICE_LABELS[channel.service] ?? channel.service} · {channel.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Testo del post" htmlFor="buffer-text" hint="Il testo va a Buffer così com'è: puoi incollare una didascalia già pronta.">
        <Textarea
          id="buffer-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={4}
          maxLength={2000}
          placeholder="Scrivi la didascalia del Reel…"
          disabled={busy}
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Quando" htmlFor="buffer-mode">
          <Select
            id="buffer-mode"
            value={mode}
            onChange={(event) => setMode(event.target.value as typeof mode)}
            disabled={busy}
          >
            <option value="addToQueue">Aggiungi in coda</option>
            <option value="customScheduled">A un'ora precisa</option>
            <option value="shareNow">Pubblica adesso</option>
          </Select>
        </Field>
        {mode === "customScheduled" ? (
          <Field label="Data e ora" htmlFor="buffer-due">
            <Input
              id="buffer-due"
              type="datetime-local"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
              disabled={busy}
            />
          </Field>
        ) : null}
      </div>

      <Button variant="primary" size="sm" loading={busy} onClick={() => void send()}>
        <Send className="h-3.5 w-3.5" /> Manda a Buffer
      </Button>

      {result ? (
        <Alert tone={result.ok ? "success" : "danger"} title={result.ok ? "Fatto" : "Invio non riuscito"}>
          <ul className="space-y-1 break-words">
            {result.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Alert>
      ) : null}
    </div>
  );
}
