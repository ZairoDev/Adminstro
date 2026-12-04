"use client";

import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  gapSummary,
  mandateSeverity,
  severityLabel,
  severityRank,
  type SeverityBand,
} from "@/modules/compliance-alerts/rules";
import {
  addPayrollMonths,
  comparePayrollMonths,
  currentPayrollMonth,
  payrollMonthLabel,
  parsePayrollMonth,
  type PayrollMonth,
} from "@/modules/finance/salary-month";

type ComplianceAlertRow = {
  id: string;
  employeeId?: string;
  kind: "owners" | "visits" | "booking" | "leads" | "late";
  kindLabel: string;
  employeeName: string;
  employeeRole: string;
  periodEnd: string;
  periodLabel: string;
  required: number;
  actual: number;
  notRelevant?: number;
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
            notRelevant: alert.notRelevant,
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

function istToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function monthChoices(): PayrollMonth[] {
  const current = currentPayrollMonth();
  const months: PayrollMonth[] = [];
  let cursor = addPayrollMonths(current, -11);
  while (comparePayrollMonths(cursor, current) <= 0) {
    months.push(cursor);
    cursor = addPayrollMonths(cursor, 1);
  }
  return months.reverse();
}

type WarningDay = {
  date: string;
  band: SeverityBand;
  gaps: ScoredGap[];
};

function warningDaysFor(gaps: ScoredGap[], monthKey: string): WarningDay[] {
  const byDate = new Map<string, ScoredGap[]>();
  for (const gap of gaps) {
    if (!gap.alert.periodEnd.startsWith(monthKey)) continue;
    const list = byDate.get(gap.alert.periodEnd) ?? [];
    list.push(gap);
    byDate.set(gap.alert.periodEnd, list);
  }
  return [...byDate.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, dayGaps]) => ({
      date,
      band: dayGaps.reduce<SeverityBand>(
        (current, gap) => (severityRank(gap.band) > severityRank(current) ? gap.band : current),
        "green",
      ),
      gaps: [...dayGaps].sort((left, right) => right.score - left.score),
    }));
}

function GapDetails({ gap }: { gap: ScoredGap }) {
  const style = BAND_STYLE[gap.band];
  const filled = fillPercent(gap);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-foreground">{gap.summary}</p>
        <span className={`rounded-md border px-2 py-0.5 text-xs font-medium ${style.chip}`}>
          {severityLabel(gap.band)}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <div
          className={`h-1.5 flex-1 overflow-hidden rounded-full ${style.rail}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={filled}
          aria-label={`${gap.summary}, ${severityLabel(gap.band)}`}
        >
          <span className={`block h-full rounded-full ${style.bar}`} style={{ width: `${filled}%` }} />
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">{gap.alert.periodLabel}</span>
      </div>
    </div>
  );
}

function PersonAlerts({
  person,
  rank,
  workingDays,
  monthKey,
  today,
}: {
  person: RankedPerson;
  rank?: number;
  workingDays: number;
  monthKey: string;
  today: string;
}) {
  const days = warningDaysFor(person.gaps, monthKey);
  const todayInMonth = today.startsWith(monthKey);
  const todayHasWarning = days.some((day) => day.date === today);
  const [selected, setSelected] = useState(todayInMonth && todayHasWarning ? today : "");
  const open = days.find((day) => day.date === selected);

  return (
    <div className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        {rank != null ? (
          <span className="w-6 text-sm font-semibold tabular-nums text-muted-foreground">{rank}</span>
        ) : null}
        <p className="min-w-0 flex-1 text-sm font-medium text-foreground">
          {person.name}
          <span className="ml-2 font-normal text-muted-foreground">{person.role}</span>
          <span className="ml-2 font-normal text-muted-foreground">{workingDays} working days</span>
        </p>
        <span className={`rounded-md border px-2 py-0.5 text-xs font-medium ${BAND_STYLE[person.band].chip}`}>
          {severityLabel(person.band)}
        </span>
      </div>
      {days.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={`Warning days for ${person.name}`}>
          {days.map((day) => {
            const active = selected === day.date;
            const style = BAND_STYLE[day.band];
            return (
              <button
                key={day.date}
                type="button"
                aria-pressed={active}
                aria-label={`${Number(day.date.slice(8))} ${severityLabel(day.band)}`}
                className={`h-8 min-w-8 rounded-md border px-2 text-xs font-medium tabular-nums ${style.chip} ${active ? "ring-2 ring-foreground" : ""}`}
                onClick={() => setSelected(active ? "" : day.date)}
              >
                {Number(day.date.slice(8))}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">No warning day in this month.</p>
      )}
      {open ? (
        <ul className="mt-3 space-y-3 border-t border-border pt-3">
          {person.gaps.map((gap) => (
            <li
              key={gap.alert.id}
              className={
                gap.alert.periodEnd === selected ? "rounded-md bg-muted/70 px-2 py-2" : undefined
              }
            >
              <GapDetails gap={gap} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function ComplianceAlertsSection() {
  const current = currentPayrollMonth();
  const [monthKey, setMonthKey] = useState(current.key);
  const [alerts, setAlerts] = useState<ComplianceAlertRow[] | null>(null);
  const [workingDays, setWorkingDays] = useState<Record<string, number>>({});
  const [scope, setScope] = useState<"all" | "own">("own");
  const [failed, setFailed] = useState(false);
  const today = istToday();
  const month = parsePayrollMonth(monthKey) ?? current;
  const atLatest = comparePayrollMonths(month, current) >= 0;

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    setAlerts(null);
    fetch(`/api/compliance-alerts?month=${monthKey}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Failed to load alerts");
        const body = (await response.json()) as {
          alerts?: ComplianceAlertRow[];
          scope?: "all" | "own";
          workingDays?: Record<string, number>;
        };
        if (!cancelled) {
          setAlerts(body.alerts ?? []);
          setWorkingDays(body.workingDays ?? {});
          setScope(body.scope === "all" ? "all" : "own");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
          setAlerts([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [monthKey]);

  const ranked = useMemo(() => (alerts ? rankPeople(alerts) : []), [alerts]);
  const counts = useMemo(() => {
    const total = { red: 0, yellow: 0, green: 0 };
    if (scope === "own") {
      for (const person of ranked) {
        for (const gap of person.gaps) total[gap.band] += 1;
      }
      return total;
    }
    for (const person of ranked) total[person.band] += 1;
    return total;
  }, [ranked, scope]);

  return (
    <section className="mb-6 rounded-lg border border-border bg-card" aria-label="Alerts">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Alerts</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {scope === "all"
              ? "Ranked by how far each person is from the mandate. A day shows the strongest warning for that day."
              : "Your warning days. A day shows the strongest warning for that day."}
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

      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <Button
          type="button"
          variant="outline"
          className="h-10 cursor-pointer"
          onClick={() => setMonthKey(addPayrollMonths(month, -1).key)}
        >
          Previous
        </Button>
        <label className="sr-only" htmlFor="alerts-month">
          Month
        </label>
        <select
          id="alerts-month"
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={month.key}
          onChange={(event) => setMonthKey(event.target.value)}
        >
          {monthChoices().map((option) => (
            <option key={option.key} value={option.key}>
              {payrollMonthLabel(option)}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="outline"
          className="h-10 cursor-pointer"
          disabled={atLatest}
          onClick={() => setMonthKey(addPayrollMonths(month, 1).key)}
        >
          Next
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-10 cursor-pointer"
          onClick={() => setMonthKey(current.key)}
        >
          This month
        </Button>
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
        <div className="divide-y divide-border">
          {ranked.map((person, index) => (
            <PersonAlerts
              key={`${person.key}:${monthKey}`}
              person={person}
              rank={scope === "all" ? index + 1 : undefined}
              workingDays={workingDays[person.key] ?? 0}
              monthKey={monthKey}
              today={today}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
