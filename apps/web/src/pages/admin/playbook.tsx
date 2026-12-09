import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, ExternalLink, RefreshCcw, TriangleAlert } from "lucide-react";
import type { PlaybookRule, PlaybookStatus } from "@app/shared";
import { adminApi } from "../../lib/admin-api";
import { usePlaybookRules } from "../../lib/queries";
import { errorMessage, formatDate } from "../../lib/utils";
import { Badge, Button, Card, Skeleton } from "../../components/ui";
import { useToast } from "../../components/ui/toast";

const evidenceTone = { A: "success", B: "brand", C: "warn" } as const;

const statusLabels: Record<PlaybookStatus, string> = {
  attiva: "Attiva",
  in_revisione: "In revisione",
  obsoleta: "Obsoleta",
};

export function AdminPlaybookPage() {
  const { data: rules, isLoading } = usePlaybookRules();
  const [busy, setBusy] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();

  const run = async (key: string, action: () => Promise<void>, success: string) => {
    setBusy(key);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ["playbookRules"] });
      toast.push({ title: success, tone: "success" });
    } catch (caught) {
      toast.push({ title: "Azione non riuscita", description: errorMessage(caught), tone: "error" });
    } finally {
      setBusy(null);
    }
  };

  const setStatus = (rule: PlaybookRule, status: PlaybookStatus) =>
    run(
      rule.id,
      async () => {
        await adminApi.reviewRule({ id: rule.id, status, reviewInDays: status === "attiva" ? 90 : 30 });
      },
      `Regola ${rule.id}: ${statusLabels[status]}`,
    );

  const now = Date.now();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="mt-1 text-2xl font-semibold">Playbook della conoscenza</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Regole di partenza con fonte, livello di evidenza e data di revisione. Le regole scadute vanno
            riconfermate o aggiornate. Entrano nel motore solo come prior deboli.
          </p>
        </div>
        <Button
          variant="outline"
          loading={busy === "seed"}
          onClick={() =>
            void run(
              "seed",
              async () => {
                const result = await adminApi.seedPlaybook();
                toast.push({
                  title: "Seed completato",
                  description: `${result.created} nuove, ${result.updated} aggiornate, ${result.total} totali.`,
                  tone: "info",
                });
              },
              "Playbook inizializzato",
            )
          }
        >
          <RefreshCcw className="h-4 w-4" /> Carica regole di partenza
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (rules ?? []).length === 0 ? (
        <Card className="p-6 text-center">
          <BookOpen className="mx-auto h-5 w-5 text-muted" />
          <p className="mt-2 text-sm font-medium">Nessuna regola nel playbook</p>
          <p className="mt-1 text-xs text-muted">
            Usa "Carica regole di partenza" per inserire le 18 regole iniziali con fonti e date di revisione.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {(rules ?? []).map((rule) => {
            const overdue = new Date(rule.reviewDue).getTime() < now;
            return (
              <Card key={rule.id} className={`p-4 ${overdue ? "border-warn/50" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-muted">{rule.id}</span>
                      <h2 className="text-sm font-semibold">{rule.title}</h2>
                      <Badge tone={evidenceTone[rule.evidence]}>Evidenza {rule.evidence}</Badge>
                      <Badge tone={rule.status === "attiva" ? "success" : rule.status === "obsoleta" ? "danger" : "warn"}>
                        {statusLabels[rule.status]}
                      </Badge>
                      {overdue ? (
                        <Badge tone="warn">
                          <TriangleAlert className="h-3 w-3" /> revisione scaduta
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-2 text-sm text-muted">{rule.statement}</p>
                    <p className="mt-2 text-[11px] text-muted">
                      Ambito {rule.scope} · revisione {formatDate(rule.reviewDue)} · ultima {formatDate(rule.lastReviewed)}
                    </p>
                    <ul className="mt-2 space-y-1 text-[11px]">
                      {rule.sources.map((source) => (
                        <li key={source.url}>
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-muted underline underline-offset-2 hover:text-fg"
                          >
                            <ExternalLink className="h-3 w-3" /> {source.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      loading={busy === rule.id}
                      onClick={() => void setStatus(rule, "attiva")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Riconferma
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => void setStatus(rule, "in_revisione")}>
                      In revisione
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => void setStatus(rule, "obsoleta")}>
                      Obsoleta
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <p className="text-xs text-muted">
        Le regole non sono verità eterne: hanno una scadenza. Quelle con evidenza C pesano meno nel motore e non
        possono da sole cambiare il piano.
      </p>
    </div>
  );
}
