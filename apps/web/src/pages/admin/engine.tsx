import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  DEFAULT_ENGINE_SETTINGS,
  type EngineSettings,
} from "@app/shared";
import { adminApi } from "../../lib/admin-api";
import { useEngineSettings } from "../../lib/queries";
import { errorMessage } from "../../lib/utils";
import { Button, Card, Field, Input, Skeleton, Switch } from "../../components/ui";
import { useToast } from "../../components/ui/toast";

function NumberField({
  label,
  hint,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <Field label={label} hint={hint} htmlFor={label}>
      <Input
        id={label}
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </Field>
  );
}

export function AdminEnginePage() {
  const { data: loaded, isLoading } = useEngineSettings();
  const [settings, setSettings] = useState<EngineSettings>(DEFAULT_ENGINE_SETTINGS);
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();
  const toast = useToast();

  useEffect(() => {
    if (loaded) setSettings(loaded);
  }, [loaded]);

  const update = <K extends keyof EngineSettings>(key: K, value: EngineSettings[K]) =>
    setSettings((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      await adminApi.saveSettings(settings);
      await queryClient.invalidateQueries({ queryKey: ["engineSettings"] });
      toast.push({ title: "Impostazioni del motore salvate", tone: "success" });
    } catch (caught) {
      toast.push({ title: "Salvataggio non riuscito", description: errorMessage(caught), tone: "error" });
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Admin</p>
        <h1 className="mt-1 text-2xl font-semibold">Motore e limiti</h1>
        <p className="mt-1 text-sm text-muted">
          Questi valori governano ricompense, esplorazione, qualità e budget. Le modifiche valgono dal job successivo.
        </p>
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold">Ricompensa e apprendimento</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <NumberField
            label="Peso visualizzazioni"
            value={settings.rewardWeights.views}
            min={0}
            max={10}
            step={0.05}
            onChange={(value) => update("rewardWeights", { ...settings.rewardWeights, views: value })}
          />
          <NumberField
            label="Peso engagement"
            value={settings.rewardWeights.engagement}
            min={0}
            max={10}
            step={0.05}
            onChange={(value) => update("rewardWeights", { ...settings.rewardWeights, engagement: value })}
          />
          <NumberField
            label="Peso ritenzione"
            value={settings.rewardWeights.retention}
            min={0}
            max={10}
            step={0.05}
            onChange={(value) => update("rewardWeights", { ...settings.rewardWeights, retention: value })}
          />
          <NumberField
            label="Emivita dati propri (giorni)"
            value={settings.halflifeDays.own}
            min={7}
            max={365}
            onChange={(value) => update("halflifeDays", { ...settings.halflifeDays, own: value })}
          />
          <NumberField
            label="Emivita concorrenti (giorni)"
            value={settings.halflifeDays.competitors}
            min={1}
            max={180}
            onChange={(value) => update("halflifeDays", { ...settings.halflifeDays, competitors: value })}
          />
          <NumberField
            label="Quota di esplorazione"
            hint="Minimo 0,20 (20%)."
            value={settings.explorationShare}
            min={0.2}
            max={1}
            step={0.05}
            onChange={(value) => update("explorationShare", value)}
          />
          <NumberField
            label="Osservazioni minime per un effetto"
            value={settings.minObservations}
            min={2}
            max={100}
            onChange={(value) => update("minObservations", value)}
          />
          <NumberField
            label="Livello dell'intervallo credibile"
            value={settings.credibleInterval}
            min={0.5}
            max={0.99}
            step={0.01}
            onChange={(value) => update("credibleInterval", value)}
          />
          <NumberField
            label="Hashtag massimi"
            value={settings.maxHashtags}
            min={1}
            max={30}
            onChange={(value) => update("maxHashtags", value)}
          />
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold">Funzioni e budget</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            {(Object.keys(settings.featureFlags) as Array<keyof EngineSettings["featureFlags"]>).map((flag) => (
              <div key={flag} className="flex items-center justify-between gap-3">
                <span className="text-sm">{flag}</span>
                <Switch
                  checked={settings.featureFlags[flag]}
                  label={flag}
                  onCheckedChange={(next) => update("featureFlags", { ...settings.featureFlags, [flag]: next })}
                />
              </div>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumberField
              label="Budget LLM utente (USD/mese)"
              value={settings.budgets.llmMonthlyUserUsd}
              min={0}
              max={1000}
              step={0.5}
              onChange={(value) => update("budgets", { ...settings.budgets, llmMonthlyUserUsd: value })}
            />
            <NumberField
              label="Budget LLM globale (USD/mese)"
              value={settings.budgets.llmMonthlyGlobalUsd}
              min={0}
              max={100000}
              step={10}
              onChange={(value) => update("budgets", { ...settings.budgets, llmMonthlyGlobalUsd: value })}
            />
            <NumberField
              label="Retention post concorrenti (giorni)"
              value={settings.retentionDays.competitorPosts}
              min={1}
              max={365}
              onChange={(value) => update("retentionDays", { ...settings.retentionDays, competitorPosts: value })}
            />
            <NumberField
              label="Retention trend notes (giorni)"
              value={settings.retentionDays.trendNotes}
              min={1}
              max={365}
              onChange={(value) => update("retentionDays", { ...settings.retentionDays, trendNotes: value })}
            />
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold">Controllo qualità del render</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <NumberField
            label="Nitidezza minima (Laplaciano)"
            value={settings.qualityGate.minSharpness}
            min={0}
            max={500}
            onChange={(value) => update("qualityGate", { ...settings.qualityGate, minSharpness: value })}
          />
          <NumberField
            label="Quota massima frame neri"
            value={settings.qualityGate.maxDarkFrameRatio}
            min={0}
            max={1}
            step={0.01}
            onChange={(value) => update("qualityGate", { ...settings.qualityGate, maxDarkFrameRatio: value })}
          />
          <NumberField
            label="Loudness minima (LUFS)"
            value={settings.qualityGate.loudnessRange.min}
            min={-40}
            max={0}
            onChange={(value) =>
              update("qualityGate", {
                ...settings.qualityGate,
                loudnessRange: { ...settings.qualityGate.loudnessRange, min: value },
              })
            }
          />
          <NumberField
            label="Loudness massima (LUFS)"
            value={settings.qualityGate.loudnessRange.max}
            min={-40}
            max={0}
            onChange={(value) =>
              update("qualityGate", {
                ...settings.qualityGate,
                loudnessRange: { ...settings.qualityGate.loudnessRange, max: value },
              })
            }
          />
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="accent" size="lg" onClick={() => void save()} loading={saving}>
          Salva impostazioni
        </Button>
        <Button variant="ghost" onClick={() => setSettings(DEFAULT_ENGINE_SETTINGS)} disabled={saving}>
          Ripristina i valori predefiniti
        </Button>
      </div>
      <p className="text-xs text-muted">
        Le soglie di qualità e i budget si applicano ai job di M2-D/M2-F. Finché quelle fasi non sono attive, i flag
        restano spenti e il sistema non chiama servizi esterni.
      </p>
    </div>
  );
}
