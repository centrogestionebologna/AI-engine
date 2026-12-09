import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, Check, Lightbulb, Plus, Save, Sparkles, Users } from "lucide-react";
import {
  PAGE_PROFILE_DEFAULT,
  type PageProfileInput,
  type Presence,
} from "./studio-helpers";
import { api } from "../lib/api";
import { usePageProfile } from "../lib/queries";
import { errorMessage } from "../lib/utils";
import { Alert, Badge, Button, Card, Field, Input, Select, Textarea } from "../components/ui";
import { useToast } from "../components/ui/toast";

const GOALS = [
  { id: "reach", label: "Raggiungere più persone" },
  { id: "followers", label: "Far crescere i follower" },
  { id: "leads", label: "Ottenere contatti o vendite" },
] as const;

const DAYS = ["lun", "mar", "mer", "gio", "ven", "sab", "dom"];

const PRESENCE: Array<{ id: Presence; label: string; hint: string }> = [
  { id: "on_camera", label: "A volto scoperto", hint: "Sei tu davanti alla camera." },
  { id: "voice_only", label: "Solo voce", hint: "Voce sì, volto no." },
  { id: "no_voice", label: "Senza voce", hint: "Testo a schermo e immagini." },
];

function linesToList(value: string): string[] {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function csvToList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function StudioPage() {
  const { data: saved, isLoading } = usePageProfile();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<PageProfileInput>(PAGE_PROFILE_DEFAULT);
  const [pillarsText, setPillarsText] = useState(PAGE_PROFILE_DEFAULT.pillars.join("\n"));
  const [samplesText, setSamplesText] = useState("");
  const [bannedTopics, setBannedTopics] = useState("");
  const [bannedClaims, setBannedClaims] = useState("");
  const [bannedWords, setBannedWords] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!saved) return;
    setForm({
      primaryGoal: saved.primaryGoal ?? "followers",
      secondaryGoal: saved.secondaryGoal ?? null,
      niche: saved.niche ?? "",
      audience: saved.audience ?? "",
      pillars: saved.pillars ?? PAGE_PROFILE_DEFAULT.pillars,
      language: saved.language ?? "it",
      presence: saved.presence ?? "on_camera",
      capacity: saved.capacity ?? PAGE_PROFILE_DEFAULT.capacity,
      constraints: saved.constraints ?? PAGE_PROFILE_DEFAULT.constraints,
      voiceSamples: saved.voiceSamples ?? [],
      brandKit: saved.brandKit ?? PAGE_PROFILE_DEFAULT.brandKit,
    });
    setPillarsText((saved.pillars ?? PAGE_PROFILE_DEFAULT.pillars).join("\n"));
    setSamplesText((saved.voiceSamples ?? []).join("\n\n"));
    setBannedTopics((saved.constraints?.bannedTopics ?? []).join(", "));
    setBannedClaims((saved.constraints?.bannedClaims ?? []).join(", "));
    setBannedWords((saved.constraints?.bannedWords ?? []).join(", "));
  }, [saved?.updatedAt]);

  const update = <K extends keyof PageProfileInput>(key: K, value: PageProfileInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const save = async () => {
    setError(null);
    const payload: PageProfileInput = {
      ...form,
      niche: form.niche.trim(),
      audience: form.audience.trim(),
      pillars: linesToList(pillarsText).slice(0, 5),
      constraints: {
        bannedTopics: csvToList(bannedTopics),
        bannedClaims: csvToList(bannedClaims),
        bannedWords: csvToList(bannedWords),
      },
      voiceSamples: samplesText
        .split(/\n\s*\n/)
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 10),
      brandKit: { ...form.brandKit, logoUrl: form.brandKit.logoUrl?.trim() ? form.brandKit.logoUrl : null },
    };
    if (payload.pillars.length === 0) {
      setError("Aggiungi almeno un pilastro di contenuto.");
      return;
    }
    setSaving(true);
    try {
      await api.savePageProfile(payload);
      await queryClient.invalidateQueries({ queryKey: ["pageProfile"] });
      toast.push({ title: "Profilo della pagina salvato", tone: "success" });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Studio</p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Il profilo della tua pagina</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Queste informazioni guidano idee, script e pianificazione. Puoi cambiarle quando vuoi.
          </p>
        </div>
        {saved ? (
          <Badge tone={saved.status === "ready" ? "success" : "warn"}>
            {saved.status === "ready" ? "Profilo completo" : "Bozza"}
          </Badge>
        ) : null}
      </div>

      {!isLoading && !saved ? (
        <Alert tone="brand" title="Primo passo: l'onboarding">
          Bastano due minuti. Dopo il salvataggio, lo Studio userà nicchia, pilastri, voce e capacità per proporre un
          piano settimanale (fase M3-B).
        </Alert>
      ) : null}

      {saved?.voiceProfile ? (
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand" />
            <h2 className="text-sm font-semibold">Scheda di stile ricavata dai tuoi testi</h2>
          </div>
          <p className="mt-2 text-sm text-muted">{saved.voiceProfile.summary}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted">
            <Badge tone="neutral">Frasi ~{saved.voiceProfile.avgSentenceLength} parole</Badge>
            <Badge tone="neutral">Domande {saved.voiceProfile.questionRate}%</Badge>
            <Badge tone="neutral">Emoji {saved.voiceProfile.emojiRate}%</Badge>
            {saved.voiceProfile.topWords.slice(0, 5).map((item) => (
              <Badge key={item.word} tone="neutral">
                {item.word}
              </Badge>
            ))}
          </div>
        </Card>
      ) : null}

      <div className="grid gap-4">
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-semibold">Obiettivo e pubblico</h2>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Obiettivo primario" htmlFor="primaryGoal">
              <Select
                id="primaryGoal"
                value={form.primaryGoal}
                onChange={(event) => update("primaryGoal", event.target.value as PageProfileInput["primaryGoal"])}
              >
                {GOALS.map((goal) => (
                  <option key={goal.id} value={goal.id}>
                    {goal.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Obiettivo secondario (facoltativo)" htmlFor="secondaryGoal">
              <Select
                id="secondaryGoal"
                value={form.secondaryGoal ?? ""}
                onChange={(event) =>
                  update("secondaryGoal", (event.target.value || null) as PageProfileInput["secondaryGoal"])
                }
              >
                <option value="">Nessuno</option>
                {GOALS.map((goal) => (
                  <option key={goal.id} value={goal.id} disabled={goal.id === form.primaryGoal}>
                    {goal.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Nicchia" htmlFor="niche" hint="Es. cucina casalinga, fitness a casa, finanza personale.">
              <Input id="niche" value={form.niche} onChange={(event) => update("niche", event.target.value)} maxLength={80} />
            </Field>
            <Field label="Pubblico" htmlFor="audience" hint="Chi è, cosa vuole, cosa lo blocca.">
              <Textarea
                id="audience"
                rows={3}
                value={form.audience}
                onChange={(event) => update("audience", event.target.value)}
                maxLength={500}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Pilastri di contenuto" htmlFor="pillars" hint="Uno per riga, da 1 a 5.">
                <Textarea id="pillars" rows={4} value={pillarsText} onChange={(event) => setPillarsText(event.target.value)} />
              </Field>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-semibold">Voce, presenza e capacità</h2>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Lingua" htmlFor="language">
              <Select
                id="language"
                value={form.language}
                onChange={(event) => update("language", event.target.value as PageProfileInput["language"])}
              >
                <option value="it">Italiano</option>
                <option value="en">Inglese</option>
              </Select>
            </Field>
            <Field label="Presenza in video" htmlFor="presence">
              <Select
                id="presence"
                value={form.presence}
                onChange={(event) => update("presence", event.target.value as Presence)}
              >
                {PRESENCE.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field
                label="I tuoi testi (5–10 post o didascalie)"
                htmlFor="samples"
                hint="Incollali qui, separati da una riga vuota. Servono solo a ricavare la scheda di stile: non vengono pubblicati."
              >
                <Textarea
                  id="samples"
                  rows={6}
                  value={samplesText}
                  onChange={(event) => setSamplesText(event.target.value)}
                  placeholder={"Prima didascalia…\n\nSeconda didascalia…"}
                />
              </Field>
            </div>
            <Field label="Ore a settimana" htmlFor="hours">
              <Input
                id="hours"
                type="number"
                min={1}
                max={40}
                value={form.capacity.hoursPerWeek}
                onChange={(event) =>
                  update("capacity", { ...form.capacity, hoursPerWeek: Number(event.target.value) || 1 })
                }
              />
            </Field>
            <Field label="Video a settimana" htmlFor="videos">
              <Input
                id="videos"
                type="number"
                min={0}
                max={21}
                value={form.capacity.videosPerWeek}
                onChange={(event) =>
                  update("capacity", { ...form.capacity, videosPerWeek: Number(event.target.value) || 0 })
                }
              />
            </Field>
            <div className="sm:col-span-2">
              <p className="text-sm font-medium">Giorni di ripresa</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DAYS.map((day) => {
                  const active = form.capacity.shootDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        update("capacity", {
                          ...form.capacity,
                          shootDays: active
                            ? form.capacity.shootDays.filter((item) => item !== day)
                            : [...form.capacity.shootDays, day],
                        })
                      }
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        active ? "border-brand bg-brand-soft" : "border-line bg-surface text-muted"
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-semibold">Vincoli e bandiera</h2>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Argomenti vietati (separati da virgola)" htmlFor="bannedTopics">
              <Input id="bannedTopics" value={bannedTopics} onChange={(event) => setBannedTopics(event.target.value)} />
            </Field>
            <Field label="Claim non ammessi (separati da virgola)" htmlFor="bannedClaims">
              <Input id="bannedClaims" value={bannedClaims} onChange={(event) => setBannedClaims(event.target.value)} />
            </Field>
            <Field label="Parole da non usare (separate da virgola)" htmlFor="bannedWords">
              <Input id="bannedWords" value={bannedWords} onChange={(event) => setBannedWords(event.target.value)} />
            </Field>
            <div className="grid grid-cols-3 gap-2">
              {(["primaryColor", "secondaryColor", "textColor"] as const).map((key) => (
                <div key={key} className="space-y-1">
                  <label htmlFor={key} className="text-xs text-muted">
                    {key === "primaryColor" ? "Primario" : key === "secondaryColor" ? "Accento" : "Testo"}
                  </label>
                  <input
                    id={key}
                    type="color"
                    value={form.brandKit[key]}
                    onChange={(event) =>
                      update("brandKit", { ...form.brandKit, [key]: event.target.value })
                    }
                    className="h-10 w-full cursor-pointer rounded-lg border border-line bg-surface p-1"
                  />
                </div>
              ))}
            </div>
            <Field label="Font del brand kit" htmlFor="fontFamily">
              <Input
                id="fontFamily"
                value={form.brandKit.fontFamily}
                onChange={(event) => update("brandKit", { ...form.brandKit, fontFamily: event.target.value })}
                maxLength={80}
              />
            </Field>
            <Field label="URL logo (facoltativo)" htmlFor="logoUrl">
              <Input
                id="logoUrl"
                value={form.brandKit.logoUrl ?? ""}
                onChange={(event) => update("brandKit", { ...form.brandKit, logoUrl: event.target.value })}
                placeholder="https://…"
              />
            </Field>
          </div>
        </Card>

        {error ? (
          <p className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs font-medium text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="accent" size="lg" onClick={() => void save()} loading={saving}>
            <Save className="h-4 w-4" /> Salva profilo
          </Button>
          <span className="text-xs text-muted">
            <Check className="mr-1 inline h-3.5 w-3.5" /> Puoi modificare tutto in seguito.
          </span>
        </div>

        <Card className="p-5 text-xs text-muted">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-fg">
            <Plus className="h-4 w-4" /> Prossimi passi
          </p>
          <p className="mt-2">
            Con il profilo salvato, il motore potrà proporre un piano settimanale, ideare contenuti e preparare script.
            Queste funzioni arrivano con le fasi M3-B e M3-C e useranno solo dati aggregati, mai contenuti copiati.
          </p>
        </Card>
      </div>
    </div>
  );
}
