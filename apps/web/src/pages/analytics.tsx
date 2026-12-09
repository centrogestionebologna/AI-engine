import { useMemo } from "react";
import { Link } from "react-router-dom";
import { BarChart3, Eye, Heart, Instagram, MousePointerClick } from "lucide-react";
import { formatCompactNumber, formatPercent } from "@app/shared";
import { useAllPosts, useBatches, useSnapshots } from "../lib/queries";
import { RankingTable } from "../components/ranking-table";
import { Card, Skeleton, buttonClasses } from "../components/ui";

export function AnalyticsPage() {
  const { data: posts, isLoading } = useAllPosts();
  const { data: batches } = useBatches();
  const postIds = useMemo(() => (posts ?? []).map((post) => post.id), [posts]);
  const snapshots = useSnapshots(postIds);

  const published = (posts ?? []).filter((post) => post.status === "published");
  const totals = published.reduce(
    (acc, post) => {
      const latest = (snapshots.data?.[post.id] ?? []).slice(-1)[0];
      if (!latest) return acc;
      return {
        views: acc.views + latest.views,
        likes: acc.likes + latest.likes,
        reach: acc.reach + latest.reach,
        interactions: acc.interactions + latest.likes + latest.comments + latest.saves + latest.shares,
      };
    },
    { views: 0, likes: 0, reach: 0, interactions: 0 },
  );

  const best = useMemo(() => {
    let bestRow: { label: string; views: number; batchId: string } | null = null;
    for (const post of published) {
      const latest = (snapshots.data?.[post.id] ?? []).slice(-1)[0];
      if (!latest) continue;
      if (!bestRow || latest.views > bestRow.views) {
        bestRow = {
          label: `V${String(post.variantIndex + 1).padStart(2, "0")} · ${post.caption.slice(0, 40)}`,
          views: latest.views,
          batchId: post.batchId,
        };
      }
    }
    return bestRow;
  }, [published, snapshots.data]);

  const batchTitles = useMemo(() => {
    const map: Record<string, string> = {};
    for (const batch of batches ?? []) map[batch.id] = batch.title;
    return map;
  }, [batches]);

  const avgEngagement = totals.views > 0 ? totals.interactions / totals.views : 0;

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Analisi</p>
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Quale variante performa meglio</h1>
        <p className="mt-1 text-sm text-muted">
          Dati dai Reel di prova pubblicati. Aggiornati a 1 h, 6 h, 24 h e 72 h. Il punteggio mette prima le
          visualizzazioni, poi l'engagement.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-muted">
            <p className="text-xs font-medium">Visualizzazioni</p>
            <Eye className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold">{formatCompactNumber(totals.views)}</p>
          <p className="mt-0.5 text-xs text-muted">su {published.length} Reel pubblicati</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-muted">
            <p className="text-xs font-medium">Like</p>
            <Heart className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold">{formatCompactNumber(totals.likes)}</p>
          <p className="mt-0.5 text-xs text-muted">somma delle ultime letture</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-muted">
            <p className="text-xs font-medium">Engagement rate</p>
            <MousePointerClick className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold">{formatPercent(avgEngagement)}</p>
          <p className="mt-0.5 text-xs text-muted">like, commenti, salvataggi, condivisioni</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-muted">
            <p className="text-xs font-medium">Migliore</p>
            <Instagram className="h-4 w-4" />
          </div>
          <p className="mt-2 truncate text-lg font-semibold">{best ? formatCompactNumber(best.views) : "—"}</p>
          <p className="mt-0.5 truncate text-xs text-muted">{best ? best.label : "Nessun dato ancora"}</p>
          {best ? (
            <Link to={`/app/lotti/${best.batchId}`} className="mt-2 inline-block text-[11px] underline underline-offset-2">
              Apri il lotto
            </Link>
          ) : null}
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Classifica generale</h2>
            <p className="text-xs text-muted">Tutti i post programmati o pubblicati, ordinati per punteggio.</p>
          </div>
          <BarChart3 className="h-4 w-4 text-muted" />
        </div>
        <div className="mt-4">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <RankingTable
              posts={posts ?? []}
              snapshots={snapshots.data ?? {}}
              showBatch
              batchTitles={batchTitles}
            />
          )}
        </div>
      </Card>

      <div className="rounded-2xl border border-line bg-surface p-5 text-xs text-muted">
        <p className="font-medium text-fg">Come leggere i numeri</p>
        <p className="mt-1">
          Le metriche arrivano solo per i Reel pubblicati con un account Instagram collegato e con i permessi insights.
          Un Reel di prova è mostrato a chi non ti segue: non confrontarlo con i numeri dei tuoi follower. Le
          differenze piccole possono essere rumore, non un vincitore.
        </p>
      </div>

      {published.length === 0 ? (
        <div className="text-center">
          <Link to="/app/lotti/nuovo" className={buttonClasses("primary", "md")}>
            Crea un lotto per iniziare a raccogliere dati
          </Link>
        </div>
      ) : null}
    </div>
  );
}
