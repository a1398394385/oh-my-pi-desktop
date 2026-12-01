import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { getAcpCompactionStats } from "../api";
import { formatCompact, formatCost, formatInteger, formatPercent, formatTimestamp } from "../data/formatters";
import { useQuery } from "../data/query";
import { rangeMeta } from "../data/range";
import type { AcpCompactionRow, TimeRange } from "../types";
import { Card, type Column, EmptyState, PageHeader, QueryView, Stat, StatGrid, Table, TableSkeleton } from "../ui";

export interface AcpRouteProps {
  active: boolean;
  range: TimeRange;
}

/** Unknown instead of a fake zero: journals written before the runtime recorded the figure. */
const unknown = (value: number | null) => (value === null ? "–" : formatInteger(value));
const formatAverage = (value: number | null, format: (value: number) => string) => (value === null ? "–" : format(value));
const formatSignedCost = (value: number | null) => {
  if (value === null) return "–";
  return value < 0 ? `-${formatCost(Math.abs(value))}` : formatCost(value);
};

export function AcpRoute({ active, range }: AcpRouteProps) {
  const { t } = useTranslation();
  const [model, setModel] = useState<string | null>(null);
  const acp = useQuery(["acp", range], ({ signal }) => getAcpCompactionStats(range, signal), { enabled: active });
  const meta = rangeMeta(range);
  const data = acp.data;

  const models = useMemo(() => [...new Set((data ?? []).map((row) => row.model))].sort(), [data]);
  const rows = useMemo(() => (model === null ? (data ?? []) : (data ?? []).filter((row) => row.model === model)), [data, model]);
  const averages = useMemo(() => {
    const mean = (pick: (row: AcpCompactionRow) => number | null) => {
      let total = 0;
      let count = 0;
      for (const row of rows) {
        const value = pick(row);
        if (value === null) continue;
        total += value;
        count += 1;
      }
      return count === 0 ? null : total / count;
    };
    return [
      { key: "compressed", label: t("settingsPage.stats.acp.colCompressed"), value: formatAverage(mean((row) => row.compressedTokens), formatCompact) },
      { key: "activeAfter", label: t("settingsPage.stats.acp.colActiveAfter"), value: formatAverage(mean((row) => row.activeTokensAfter), formatCompact) },
      { key: "summary", label: t("settingsPage.stats.acp.colSummary"), value: unknown(mean((row) => row.summaryTokens)) },
      { key: "status", label: t("settingsPage.stats.acp.colStatus"), value: unknown(mean((row) => row.statusTokens)) },
      { key: "hints", label: t("settingsPage.stats.acp.colHints"), value: unknown(mean((row) => row.hints)) },
      { key: "extraInput", label: t("settingsPage.stats.acp.colExtraInput"), value: formatAverage(mean((row) => row.extraInput), formatCompact) },
      { key: "extraOutput", label: t("settingsPage.stats.acp.colExtraOutput"), value: formatAverage(mean((row) => row.extraOutput), formatCompact) },
      { key: "extraCacheRead", label: t("settingsPage.stats.acp.colExtraCacheRead"), value: formatAverage(mean((row) => row.extraCacheRead), formatCompact) },
      { key: "extraCacheWrite", label: t("settingsPage.stats.acp.colExtraCacheWrite"), value: formatAverage(mean((row) => row.extraCacheWrite), formatCompact) },
      { key: "extraCost", label: t("settingsPage.stats.acp.colExtraCost"), value: formatAverage(mean((row) => row.extraCost), formatCost) },
      { key: "savedTokens", label: t("settingsPage.stats.acp.colSavedTokens"), value: formatAverage(mean((row) => row.savedTokens), formatCompact) },
      { key: "savedCost", label: t("settingsPage.stats.acp.colSavedCost"), value: formatAverage(mean((row) => row.savedCost), formatCost) },
      { key: "netSavedCost", label: t("settingsPage.stats.acp.colNetSavedCost"), value: formatSignedCost(mean((row) => row.netSavedCost)) },
      { key: "pageFaults", label: t("settingsPage.stats.acp.colPageFaults"), value: formatAverage(mean((row) => row.pageFaults), (v) => v.toFixed(1)) },
      { key: "prefixRetention", label: t("settingsPage.stats.acp.colPrefixRetention"), value: formatAverage(mean((row) => row.prefixRetention), (v) => formatPercent(v)) },
    ];
  }, [rows, t]);

  const columns = useMemo<Column<AcpCompactionRow>[]>(
    () => [
      {
        key: "createdAt",
        header: t("settingsPage.stats.acp.colTime"),
        sort: (row) => row.createdAt,
        render: (row) => <span className="cell-primary stats-num">{formatTimestamp(row.createdAt)}</span>,
      },
      {
        key: "model",
        header: t("settingsPage.stats.acp.colModel"),
        sort: (row) => row.model,
        render: (row) => <span className="cell-primary">{row.model}</span>,
      },
      {
        key: "compressed",
        header: t("settingsPage.stats.acp.colCompressed"),
        align: "right",
        sort: (row) => row.compressedTokens,
        render: (row) => (
          <span className="stats-num" title={formatInteger(row.compressedTokens)}>
            {formatCompact(row.compressedTokens)}
          </span>
        ),
      },
      {
        key: "activeAfter",
        header: t("settingsPage.stats.acp.colActiveAfter"),
        align: "right",
        sort: (row) => row.activeTokensAfter,
        render: (row) => (
          <span className="stats-num" title={formatInteger(row.activeTokensAfter)}>
            {formatCompact(row.activeTokensAfter)}
          </span>
        ),
      },
      {
        key: "summary",
        header: t("settingsPage.stats.acp.colSummary"),
        align: "right",
        sort: (row) => row.summaryTokens ?? -1,
        render: (row) => <span className="stats-num">{unknown(row.summaryTokens)}</span>,
      },
      {
        key: "status",
        header: t("settingsPage.stats.acp.colStatus"),
        align: "right",
        sort: (row) => row.statusTokens ?? -1,
        render: (row) => <span className="stats-num">{unknown(row.statusTokens)}</span>,
      },
      {
        key: "hints",
        header: t("settingsPage.stats.acp.colHints"),
        align: "right",
        sort: (row) => row.hints ?? -1,
        render: (row) => <span className="stats-num">{unknown(row.hints)}</span>,
      },
      {
        key: "extraInput",
        header: t("settingsPage.stats.acp.colExtraInput"),
        align: "right",
        sort: (row) => row.extraInput,
        render: (row) => (
          <span className="stats-num" title={formatInteger(row.extraInput)}>
            {formatCompact(row.extraInput)}
          </span>
        ),
      },
      {
        key: "extraOutput",
        header: t("settingsPage.stats.acp.colExtraOutput"),
        align: "right",
        sort: (row) => row.extraOutput,
        render: (row) => (
          <span className="stats-num" title={formatInteger(row.extraOutput)}>
            {formatCompact(row.extraOutput)}
          </span>
        ),
      },
      {
        key: "extraCacheRead",
        header: t("settingsPage.stats.acp.colExtraCacheRead"),
        align: "right",
        sort: (row) => row.extraCacheRead,
        render: (row) => (
          <span className="stats-num" title={formatInteger(row.extraCacheRead)}>
            {formatCompact(row.extraCacheRead)}
          </span>
        ),
      },
      {
        key: "extraCacheWrite",
        header: t("settingsPage.stats.acp.colExtraCacheWrite"),
        align: "right",
        sort: (row) => row.extraCacheWrite,
        render: (row) => (
          <span className="stats-num" title={formatInteger(row.extraCacheWrite)}>
            {formatCompact(row.extraCacheWrite)}
          </span>
        ),
      },
      {
        key: "extraCost",
        header: t("settingsPage.stats.acp.colExtraCost"),
        align: "right",
        sort: (row) => row.extraCost,
        render: (row) => <span className="stats-num">{formatCost(row.extraCost)}</span>,
      },
      {
        key: "savedTokens",
        header: t("settingsPage.stats.acp.colSavedTokens"),
        align: "right",
        sort: (row) => row.savedTokens,
        render: (row) => (
          <span className="stats-num" title={t("settingsPage.stats.acp.savedTitle", { requests: row.requestsAfter })}>
            {formatCompact(row.savedTokens)}
          </span>
        ),
      },
      {
        key: "savedCost",
        header: t("settingsPage.stats.acp.colSavedCost"),
        align: "right",
        sort: (row) => row.savedCost,
        render: (row) => <span className="stats-num">{formatCost(row.savedCost)}</span>,
      },
      {
        key: "netSavedCost",
        header: t("settingsPage.stats.acp.colNetSavedCost"),
        align: "right",
        sort: (row) => row.netSavedCost ?? Number.NEGATIVE_INFINITY,
        render: (row) => (
          <span
            className="stats-num"
            title={
              row.promptDropTokens !== null
                ? t("settingsPage.stats.acp.netSavedTitle", {
                    drop: formatCompact(row.promptDropTokens),
                    requests: row.requestsAfter,
                  })
                : undefined
            }
          >
            {formatSignedCost(row.netSavedCost)}
          </span>
        ),
      },
      {
        key: "pageFaults",
        header: t("settingsPage.stats.acp.colPageFaults"),
        align: "right",
        sort: (row) => row.pageFaults,
        render: (row) => <span className="stats-num">{formatInteger(row.pageFaults)}</span>,
      },
      {
        key: "prefixRetention",
        header: t("settingsPage.stats.acp.colPrefixRetention"),
        align: "right",
        sort: (row) => row.prefixRetention ?? -1,
        render: (row) => (
          <span className="stats-num">
            {row.prefixRetention === null ? "–" : formatPercent(row.prefixRetention)}
          </span>
        ),
      },
    ],
    [t],
  );

  return (
    <div className="page">
      <PageHeader
        title={t("settingsPage.stats.acp.pageTitle")}
        description={t("settingsPage.stats.acp.pageDescription", { window: meta.windowLabel })}
        actions={
          models.length > 0 && (
            <select
              className="input"
              aria-label={t("settingsPage.stats.acp.modelLabel")}
              value={model ?? ""}
              onChange={(e) => setModel(e.target.value || null)}
              style={{ maxWidth: 320 }}
            >
              <option value="">{t("settingsPage.stats.acp.allModels")}</option>
              {models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )
        }
      />

      <QueryView
        query={acp}
        skeleton={<TableSkeleton />}
        isEmpty={(list) => list.length === 0}
        empty={
          <Card>
            <EmptyState
              title={t("settingsPage.stats.acp.empty", { window: meta.windowLabel })}
              hint={range === "all" ? t("settingsPage.stats.acp.emptyHintAll") : t("settingsPage.stats.acp.emptyHintRange")}
            />
          </Card>
        }
      >
        {() => (
          <>
            <Card className="acp-averages" title={t("settingsPage.stats.acp.averageTitle")} stale={acp.stale}>
              <StatGrid>
                {averages.map((metric) => (
                  <Stat key={metric.key} label={metric.label} value={metric.value} />
                ))}
              </StatGrid>
            </Card>
            <Card
              title={t("settingsPage.stats.acp.tableTitle")}
              description={t("settingsPage.stats.acp.tableDescription")}
              flush
              stale={acp.stale}
            >
              <Table rows={rows} rowKey={(row) => row.id} columns={columns} initialSort={{ key: "createdAt", dir: "desc" }} />
            </Card>
          </>
        )}
      </QueryView>
    </div>
  );
}
