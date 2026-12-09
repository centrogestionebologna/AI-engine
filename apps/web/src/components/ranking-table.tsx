import { Link } from "react-router-dom";
import { Crown } from "lucide-react";
import {
  buildRanking,
  engagementRate,
  formatCompactNumber,
  formatPercent,
  type MetricSnapshot,
  type ScheduledPost,
} from "@app/shared";
import { Sparkline } from "./ui";
import { PostStatusBadge } from "./status-badge";
import { formatDateTime } from "../lib/utils";

export function RankingTable({
  posts,
  snapshots,
  showBatch = false,
  batchTitles,
}: {
  posts: ScheduledPost[];
  snapshots: Record<string, MetricSnapshot[]>;
  showBatch?: boolean;
  batchTitles?: Record<string, string>;
}) {
  const rows = buildRanking(posts, snapshots);
  const best = rows.find((row) => row.latest)?.variantId;

  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
        Nessun post pubblicato. La classifica compare dopo il primo invio.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-sm">
        <caption className="sr-only">Classifica delle varianti per performance</caption>
        <thead>
          <tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-muted">
            <th scope="col" className="py-2 pr-3 font-medium">Pos.</th>
            <th scope="col" className="py-2 pr-3 font-medium">Variante</th>
            {showBatch ? <th scope="col" className="py-2 pr-3 font-medium">Lotto</th> : null}
            <th scope="col" className="py-2 pr-3 font-medium">Stato</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Views</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Copertura</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Like</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Comm.</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Salv.</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Cond.</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Eng.</th>
            <th scope="col" className="py-2 pr-3 font-medium">Trend</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, position) => {
            const series = (snapshots[row.postId] ?? []).map((snapshot) => snapshot.views);
            const isBest = row.variantId === best && position === 0;
            return (
              <tr key={row.postId} className="border-b border-line/60">
                <td className="py-2.5 pr-3 text-xs text-muted">{position + 1}</td>
                <td className="py-2.5 pr-3">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium">V{String(row.index + 1).padStart(2, "0")}</span>
                    {isBest ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-fg">
                        <Crown className="h-3 w-3" /> migliore
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 line-clamp-1 max-w-[220px] text-[11px] text-muted">{row.caption}</p>
                </td>
                {showBatch ? (
                  <td className="py-2.5 pr-3 text-xs">
                    <Link
                      to={`/app/lotti/${posts.find((p) => p.id === row.postId)?.batchId ?? ""}`}
                      className="text-muted hover:text-fg"
                    >
                      {batchTitles?.[posts.find((p) => p.id === row.postId)?.batchId ?? ""] ?? "Apri lotto"}
                    </Link>
                  </td>
                ) : null}
                <td className="py-2.5 pr-3">
                  <PostStatusBadge status={row.status} />
                  {row.publishedAt ? (
                    <p className="mt-1 text-[10px] text-muted">{formatDateTime(row.publishedAt)}</p>
                  ) : null}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums">
                  {row.latest ? formatCompactNumber(row.latest.views) : "—"}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums">
                  {row.latest ? formatCompactNumber(row.latest.reach) : "—"}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums">
                  {row.latest ? formatCompactNumber(row.latest.likes) : "—"}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums">
                  {row.latest ? formatCompactNumber(row.latest.comments) : "—"}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums">
                  {row.latest ? formatCompactNumber(row.latest.saves) : "—"}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums">
                  {row.latest ? formatCompactNumber(row.latest.shares) : "—"}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums">
                  {row.latest ? formatPercent(engagementRate(row.latest)) : "—"}
                </td>
                <td className="py-2.5 pr-3">
                  <Sparkline values={series.length > 1 ? series : [0, series[0] ?? 0]} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-[11px] text-muted">
        Punteggio: visualizzazioni, poi engagement rate. Le metriche arrivano a 1 h, 6 h, 24 h e 72 h dalla
        pubblicazione.
      </p>
    </div>
  );
}
