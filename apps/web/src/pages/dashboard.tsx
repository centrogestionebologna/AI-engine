import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, Clock3, Film, Instagram, Plus, Send } from "lucide-react";
import { hasActiveSubscription } from "@app/shared";
import { useAuth } from "../lib/auth";
import { useAllPosts, useBatches, useIgAccount, useProfile } from "../lib/queries";
import { formatDateTime, formatDuration } from "../lib/utils";
import { BatchStatusBadge } from "../components/status-badge";
import { Alert, Badge, Card, Progress, Skeleton, buttonClasses } from "../components/ui";

export function DashboardPage() {
  const { user } = useAuth();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const { data: batches, isLoading } = useBatches();
  const { data: posts } = useAllPosts();
  const { data: igAccount } = useIgAccount();

  const published = (posts ?? []).filter((post) => post.status === "published").length;
  const scheduled = (posts ?? []).filter((post) => post.status === "scheduled").length;
  const active = hasActiveSubscription(profile);
  const usage = profile?.usage;
  const percent = usage && usage.variantsLimit > 0 ? (usage.variantsGenerated / usage.variantsLimit) * 100 : 0;

  const publishedByBatch = new Map<string, number>();
  for (const post of posts ?? []) {
    if (post.status === "published") publishedByBatch.set(post.batchId, (publishedByBatch.get(post.batchId) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Ciao, {user?.displayName?.split(" ")[0] ?? "creator"}</h1>
          <p className="mt-1 text-sm text-muted">Un video girato, fino a 10 varianti, una sola conferma.</p>
        </div>
        <Link to="/app/lotti/nuovo" className={buttonClasses("accent", "md")}>
          <Plus className="h-4 w-4" /> Nuovo lotto
        </Link>
      </div>

      {!profileLoading && !active ? (
        <Alert
          tone="warn"
          title="Abbonamento non attivo"
          action={
            <Link to="/prezzi" className={buttonClasses("primary", "sm")}>
              Attiva un piano
            </Link>
          }
        >
          Senza abbonamento non puoi generare varianti né pubblicare. La registrazione da sola non sblocca il servizio.
        </Alert>
      ) : null}

      {!igAccount ? (
        <Alert
          tone="brand"
          title="Instagram non collegato"
          action={
            <Link to="/app/impostazioni" className={buttonClasses("outline", "sm")}>
              Collega
            </Link>
          }
        >
          Collega un account Business o Creator per creare i Reel di prova. Gli invii restano bloccati finché non colleghi.
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted">Lotti</p>
            <Film className="h-4 w-4 text-muted" />
          </div>
          <p className="mt-2 text-2xl font-semibold">{batches?.length ?? 0}</p>
          <p className="mt-0.5 text-xs text-muted">creati finora</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted">Varianti</p>
            <BarChart3 className="h-4 w-4 text-muted" />
          </div>
          <p className="mt-2 text-2xl font-semibold">{usage?.variantsGenerated ?? 0}</p>
          <div className="mt-2">
            <Progress value={percent} label="Quota varianti usata" />
          </div>
          <p className="mt-1 text-xs text-muted">su {usage?.variantsLimit ?? 0} questo mese</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted">Pubblicati</p>
            <Send className="h-4 w-4 text-muted" />
          </div>
          <p className="mt-2 text-2xl font-semibold">{published}</p>
          <p className="mt-0.5 text-xs text-muted">{scheduled} in coda</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted">Instagram</p>
            <Instagram className="h-4 w-4 text-muted" />
          </div>
          <p className="mt-2 truncate text-lg font-semibold">
            {igAccount ? `@${igAccount.username}` : "Non collegato"}
          </p>
          <p className="mt-0.5 text-xs text-muted">{igAccount ? "Reel di prova attivi" : "Collega dalle impostazioni"}</p>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">I tuoi lotti</h2>
            <p className="text-xs text-muted">Stato, varianti e pubblicazioni.</p>
          </div>
          <Badge tone="neutral"><Clock3 className="h-3 w-3" /> retention {14} giorni</Badge>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : (batches ?? []).length === 0 ? (
          <div className="p-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <Film className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-base font-semibold">Nessun lotto ancora</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
              Carica un video già girato: generiamo le varianti e tu scegli quali testare.
            </p>
            <Link to="/app/lotti/nuovo" className={buttonClasses("primary", "md", "mt-5")}>
              Crea il primo lotto <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {(batches ?? []).map((batch) => (
              <li key={batch.id}>
                <Link
                  to={`/app/lotti/${batch.id}`}
                  className="flex flex-wrap items-center gap-4 px-5 py-4 transition-colors hover:bg-elevated/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium">{batch.title}</p>
                      <BatchStatusBadge status={batch.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {formatDateTime(batch.createdAt)} · {batch.variantCount} varianti · video {formatDuration(batch.sourceVideo.duration)} ·{" "}
                      {publishedByBatch.get(batch.id) ?? 0} pubblicate
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
