"use client";

import { useEffect, useMemo, useState } from "react";

import {
  complianceLetter,
  gapSummary,
  mandateSeverity,
  severityLabel,
  severityRank,
  type SeverityBand,
} from "@/modules/compliance-alerts/rules";

type ComplianceAlertRow = {
  id: string;
  employeeId?: string;
  kind: "owners" | "visits" | "booking" | "leads" | "late";
  kindLabel: string;
  employeeName: string;
  employeeRole: string;
  message: string;
  periodLabel: string;
  required: number;
  actual: number;
  emailSent: boolean;
};

type ScoredGap = {
  alert: ComplianceAlertRow;
  band: SeverityBand;
  score: number;
  recordedShare: number;
  summary: string;
};

type RankedPerson = {
  key: string;
  name: string;
  role: string;
  band: SeverityBand;
  score: number;
  gaps: ScoredGap[];
};

const BAND_STYLE: Record<
  SeverityBand,
  { chip: string; bar: string; rail: string; count: string }
> = {
  red: {
    chip: "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200",
    bar: "bg-red-600",
    rail: "bg-red-100 dark:bg-red-950",
    count: "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200",
  },
  yellow: {
    chip: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100",
    bar: "bg-amber-500",
    rail: "bg-amber-100 dark:bg-amber-950",
    count: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100",
  },
  green: {
    chip: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200",
    bar: "bg-emerald-600",
    rail: "bg-emerald-100 dark:bg-emerald-950",
    count: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200",
  },
};

function rankPeople(alerts: ComplianceAlertRow[]): RankedPerson[] {
  const groups = new Map<string, ComplianceAlertRow[]>();
  for (const alert of alerts) {
    const key = alert.employeeId || `${alert.employeeName}|${alert.employeeRole}`;
    const list = groups.get(key) ?? [];
    list.push(alert);
    groups.set(key, list);
  }

  const people = [...groups.entries()].map(([key, rows]) => {
    const gaps = rows
      .map((alert) => {
        const severity = mandateSeverity({
          kind: alert.kind,
          actual: alert.actual,
          required: alert.required,
        });
        return {
          alert,
          band: severity.band,
          score: severity.score,
          recordedShare: severity.recordedShare,
          summary: gapSummary({
            kind: alert.kind,
            actual: alert.actual,
            required: alert.required,
          }),
        };
      })
      .sort((left, right) => right.score - left.score);
    const worst = gaps[0];
    const band = gaps.reduce<SeverityBand>(
      (current, gap) => (severityRank(gap.band) > severityRank(current) ? gap.band : current),
      worst?.band ?? "green",
    );
    return {
      key,
      name: rows[0]?.employeeName ?? "Employee",
      role: rows[0]?.employeeRole ?? "",
      band,
      score: (worst?.score ?? 0) + Math.max(0, gaps.length - 1) * 0.04,
      gaps,
    };
  });

  people.sort((left, right) => right.score - left.score || left.name.localeCompare(right.name));
  return people;
}

function fillPercent(gap: ScoredGap): number {
  return Math.round(gap.recordedShare * 100);
}

export function ComplianceAlertsSection() {
  const [alerts, setAlerts] = useState<ComplianceAlertRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/compliance-alerts", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Failed to load alerts");
        const body = (await response.json()) as { alerts?: ComplianceAlertRow[] };
        if (!cancelled) setAlerts(body.alerts ?? []);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const ranked = useMemo(() => (alerts ? rankPeople(alerts) : []), [alerts]);
  const counts = useMemo(() => {
    return ranked.reduce(
      (total, person) => {
        total[person.band] += 1;
        return total;
      },
      { red: 0, yellow: 0, green: 0 },
    );
  }, [ranked]);

  return (
    <section className="mb-6 rounded-lg border border-border bg-card" aria-label="Alerts">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Alerts</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Ranked by how far each person is from the mandate. High is furthest. Close still missed, by a small margin.
          </p>
        </div>
        {ranked.length > 0 ? (
          <div className="flex flex-wrap gap-2" aria-label="Severity counts">
            {(["red", "yellow", "green"] as const).map((band) => (
              <span
                key={band}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${BAND_STYLE[band].count}`}
              >
                {severityLabel(band)} {counts[band]}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {alerts === null && !failed ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">Loading alerts</p>
      ) : null}

      {failed ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          Alerts could not be loaded.
        </p>
      ) : null}

      {alerts && alerts.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">No alerts</p>
      ) : null}

      {ranked.length > 0 ? (
        <ol className="divide-y divide-border">
          {ranked.map((person, index) => (
            <li key={person.key} className="px-4 py-3">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 w-6 text-sm font-semibold tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-foreground">
                      {person.name}
                      <span className="ml-2 font-normal text-muted-foreground">{person.role}</span>
                    </p>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-xs font-medium ${BAND_STYLE[person.band].chip}`}
                    >
                      {severityLabel(person.band)}
                    </span>
                  </div>
                  <ul className="mt-3 space-y-3">
                    {person.gaps.map((gap) => {
                      const open = openId === gap.alert.id;
                      const style = BAND_STYLE[gap.band];
                      const filled = fillPercent(gap);
                      return (
                        <li key={gap.alert.id}>
                          <button
                            type="button"
                            className="w-full rounded-md text-left hover:bg-muted/40"
                            aria-expanded={open}
                            onClick={() => setOpenId(open ? null : gap.alert.id)}
                          >
                            <span className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm text-foreground">{gap.summary}</span>
                              <span className={`rounded-md border px-2 py-0.5 text-xs font-medium ${style.chip}`}>
                                {severityLabel(gap.band)}
                              </span>
                            </span>
                            <span className="mt-2 flex items-center gap-3">
                              <span
                                className={`h-1.5 flex-1 overflow-hidden rounded-full ${style.rail}`}
                                role="progressbar"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={filled}
                                aria-label={`${gap.summary}, ${severityLabel(gap.band)}`}
                              >
                                <span
                                  className={`block h-full rounded-full ${style.bar}`}
                                  style={{ width: `${filled}%` }}
                                />
                              </span>
                              <span className="shrink-0 text-xs text-muted-foreground">
                                {gap.alert.periodLabel}
                              </span>
                            </span>
                            <span className="mt-1 block text-xs text-muted-foreground">
                              {gap.alert.emailSent ? "Email sent" : "Email pending"}
                            </span>
                          </button>
                          {open ? (
                            <p className="whitespace-pre-wrap px-1 pb-1 pt-2 text-sm leading-6 text-foreground">
                              {complianceLetter(person.name, gap.alert.message)}
                            </p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
