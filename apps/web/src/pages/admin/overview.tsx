import { useQuery } from "@tanstack/react-query";
import { BookOpen, Boxes, Film, Flag, Shield, Users } from "lucide-react";
import { adminApi, type AdminOverview } from "../../lib/admin-api";
import { useIsAdmin } from "../../lib/queries";
import { formatDateTime } from "../../lib/utils";
import { Alert, Badge, Card, Skeleton } from "../../components/ui";

const FLAG_LABELS: Record<keyof AdminOverview["featureFlags"], string> = {
  competitorSync: "Sincronizzazione concorrenti",
  hashtagScan: "Scansione hashtag",
  llm: "Chiamate LLM",
  multimodalAnalysis: "Analisi multimodale",
};

export function AdminOverviewPage() {
  const { data: isAdmin } = useIsAdmin();
  const { data, isLoading, error } = useQuery({
    queryKey: ["adminOverview"],
    queryFn: () => adminApi.overview(),
    enabled: isAdmin === true,
    refetchInterval: 30_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-52" />
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <Alert tone="danger" title="Dati non disponibili">
        {error instanceof Error ? error.message : "Riprova tra poco."}
      </Alert>
    );
  }

  const cards = [
    { label: "Utenti", value: data.counts.users, icon: Users },
    { label: "Lotti", value: data.counts.batches, icon: Film },
    { label: "Post", value: data.counts.posts, icon: Boxes },
    { label: "Pubblicati", value: data.counts.published, icon: Flag },
    { label: "Profili concorrenti", value: data.counts.competitors, icon: Shield },
    { label: "In attesa di approvazione", value: data.counts.pendingCompetitors, icon: BookOpen },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Admin</p>
        <h1 className="mt-1 text-2xl font-semibold">Panoramica</h1>
        <p className="mt-1 text-sm text-muted">
          Motore v{data.engineVersion}. Le azioni admin sono registrate in auditLogs.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="p-4">
              <div className="flex items-center justify-between text-muted">
                <p className="text-xs font-medium">{card.label}</p>
                <Icon className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-semibold">{card.value}</p>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Interruttori delle funzioni</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {(Object.keys(FLAG_LABELS) as Array<keyof typeof FLAG_LABELS>).map((flag) => (
              <li key={flag} className="flex items-center justify-between gap-2">
                <span className="text-muted">{FLAG_LABELS[flag]}</span>
                <Badge tone={data.featureFlags[flag] ? "success" : "neutral"}>
                  {data.featureFlags[flag] ? "attivo" : "spento"}
                </Badge>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-muted">
            Budget LLM: {data.budgets.llmMonthlyUserUsd} $ per utente / {data.budgets.llmMonthlyGlobalUsd} $ globali al
            mese.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href="/admin/motore" className="text-xs underline underline-offset-2">Modifica impostazioni</a>
            <a href="/admin/playbook" className="text-xs underline underline-offset-2">Apri playbook</a>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">Ultime azioni</h2>
          {data.recentAudit.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nessuna azione registrata.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line text-xs">
              {data.recentAudit.map((entry) => (
                <li key={entry.id} className="py-2">
                  <p className="text-fg">{entry.detail ?? entry.action ?? "Azione"}</p>
                  <p className="text-muted">{formatDateTime(entry.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="p-5 text-sm text-muted">
        <h2 className="text-sm font-semibold text-fg">Altri amministratori</h2>
        <p className="mt-2">
          Assegna o rimuovi il ruolo con <code>adminSetRole</code>. L'utente deve uscire e rientrare per aggiornare il
          token. Il primo admin si attiva dalla pagina setup.
        </p>
      </Card>
    </div>
  );
}
