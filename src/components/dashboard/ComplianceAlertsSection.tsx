"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Bell, Calendar, Check, CheckCircle2, ChevronDown, ChevronRight, Eye } from "lucide-react";

import { ManagedEmployeesPanel } from "@/components/dashboard/ManagedEmployeesPanel";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { ManagedEmployeeInsight } from "@/modules/compliance-alerts/insights";
import {
  complianceHref,
  gapSummary,
  mandateSeverity,
  severityLabel,
  severityRank,
  type ComplianceAlertKind,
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
  kind: ComplianceAlertKind;
  kindLabel: string;
  employeeName: string;
  employeeRole: string;
  periodStart?: string;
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

const KIND_ORDER: Record<ComplianceAlertKind, number> = {
  booking: 0,
  visits: 1,
  boosts: 2,
  owners: 3,
  leads: 4,
  late: 5,
};

const BAND_STYLE: Record<
  SeverityBand,
  { pill: string; card: string; badge: string; icon: string; bar: string; rail: string }
> = {
  red: {
    pill: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-200",
    card: "bg-rose-50/40 hover:bg-rose-50/70 dark:bg-rose-950/20 dark:hover:bg-rose-950/35",
    badge: "bg-rose-100 text-rose-700 dark:bg-rose-900/70 dark:text-rose-100",
    icon: "bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-200",
    bar: "bg-rose-400",
    rail: "bg-rose-100 dark:bg-rose-950",
  },
  yellow: {
    pill: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-100",
    card: "bg-amber-50/40 hover:bg-amber-50/70 dark:bg-amber-950/20 dark:hover:bg-amber-950/35",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-100",
    icon: "bg-amber-100 text-amber-700 dark:bg-amber-900/70 dark:text-amber-100",
    bar: "bg-amber-400",
    rail: "bg-amber-100 dark:bg-amber-950",
  },
  green: {
    pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200",
    card: "bg-emerald-50/40 hover:bg-emerald-50/70 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/35",
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-100",
    icon: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200",
    bar: "bg-emerald-500",
    rail: "bg-emerald-100 dark:bg-emerald-950",
  },
};

const COUNT_ICON: Record<SeverityBand, typeof AlertTriangle> = {
  red: AlertTriangle,
  yellow: Eye,
  green: CheckCircle2,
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

function periodCovers(alert: ComplianceAlertRow, date: string): boolean {
  const start = alert.periodStart || alert.periodEnd;
  return start <= date && alert.periodEnd >= date;
}

function orderedGaps(gaps: ScoredGap[], selected: string): ScoredGap[] {
  return [...gaps].sort((left, right) => {
    const leftHit = selected && periodCovers(left.alert, selected) ? 0 : 1;
    const rightHit = selected && periodCovers(right.alert, selected) ? 0 : 1;
    if (leftHit !== rightHit) return leftHit - rightHit;
    const byEnd = right.alert.periodEnd.localeCompare(left.alert.periodEnd);
    if (byEnd !== 0) return byEnd;
    const byKind = KIND_ORDER[left.alert.kind] - KIND_ORDER[right.alert.kind];
    if (byKind !== 0) return byKind;
    return right.score - left.score;
  });
}

function BandMark({ band }: { band: SeverityBand }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full",
        BAND_STYLE[band].icon,
      )}
      aria-hidden
    >
      {band === "yellow" ? (
        <Eye className="size-4" />
      ) : band === "green" ? (
        <Check className="size-4" />
      ) : (
        <span className="text-sm font-bold leading-none">!</span>
      )}
    </span>
  );
}

function GapCard({ gap }: { gap: ScoredGap }) {
  const style = BAND_STYLE[gap.band];
  const filled = Math.round(gap.recordedShare * 100);
  return (
    <Link
      href={complianceHref(gap.alert.kind)}
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:px-4",
        style.card,
      )}
    >
      <BandMark band={gap.band} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm leading-snug text-foreground">{gap.summary}</p>
          <span className={cn("inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium", style.badge)}>
            {severityLabel(gap.band)}
          </span>
        </div>
        <div className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <div
            className={cn("h-1.5 overflow-hidden rounded-full sm:flex-1", style.rail)}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={filled}
            aria-label={`${gap.summary}, ${severityLabel(gap.band)}`}
          >
            <span className={cn("block h-full rounded-full", style.bar)} style={{ width: `${filled}%` }} />
          </div>
          <span className="shrink-0 text-xs text-muted-foreground">{gap.alert.periodLabel}</span>
        </div>
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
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
  const [selected, setSelected] = useState(
    todayInMonth && todayHasWarning ? today : (days[days.length - 1]?.date ?? ""),
  );
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const clickGate = useRef<string | null>(null);
  const pickDay = (date: string) => {
    if (clickGate.current === date) return;
    clickGate.current = date;
    queueMicrotask(() => {
      clickGate.current = null;
    });
    const next = selectedRef.current === date ? "" : date;
    selectedRef.current = next;
    setSelected(next);
  };
  const cards = selected
    ? orderedGaps(
        person.gaps.filter((gap) => gap.alert.periodEnd === selected),
        selected,
      )
    : [];

  return (
    <div className="px-4 py-4 sm:px-5">
      <p className="text-sm text-foreground">
        {rank != null ? (
          <span className="mr-2 font-semibold tabular-nums text-muted-foreground">{rank}</span>
        ) : null}
        <span className="font-semibold">{person.name}</span>
        <span className="font-normal text-muted-foreground">
          {" | "}
          {person.role ? `${person.role} • ` : ""}
          {workingDays} working days
        </span>
      </p>
      {days.length > 0 ? (
        <div
          className="relative z-10 mt-3 flex flex-wrap gap-2"
          role="group"
          aria-label={`Warning days for ${person.name}`}
        >
          {days.map((day) => {
            const active = selected === day.date;
            return (
              <button
                key={day.date}
                type="button"
                data-date={day.date}
                aria-pressed={active}
                aria-label={`${Number(day.date.slice(8))} ${severityLabel(day.band)}, ${active ? "hide alerts" : "show alerts"}`}
                className={cn(
                  "inline-flex size-10 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  active
                    ? "border-slate-600 bg-slate-600 text-white"
                    : "border-border bg-background text-foreground hover:bg-muted",
                )}
                onClick={(event) => pickDay(event.currentTarget.dataset.date || day.date)}
              >
                {Number(day.date.slice(8))}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">No warning day in this month.</p>
      )}
      {cards.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {cards.map((gap) => (
            <li key={gap.alert.id}>
              <GapCard gap={gap} />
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
  const [tab, setTab] = useState<"mine" | "managed">("mine");
  const [managed, setManaged] = useState<{
    hasDirectReports: boolean;
    employees: ManagedEmployeeInsight[];
  } | null>(null);
  const [managedFailed, setManagedFailed] = useState(false);
  const [managedLoading, setManagedLoading] = useState(true);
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

  useEffect(() => {
    let cancelled = false;
    setManagedFailed(false);
    setManagedLoading(true);
    fetch(`/api/compliance-alerts/managed?month=${monthKey}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Failed to load insights");
        const body = (await response.json()) as {
          hasDirectReports?: boolean;
          employees?: ManagedEmployeeInsight[];
        };
        if (!cancelled) {
          setManaged({
            hasDirectReports: body.hasDirectReports === true,
            employees: body.employees ?? [],
          });
          setManagedLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setManagedFailed(true);
          setManagedLoading(false);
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

  const showManaged = managed?.hasDirectReports === true;
  const showingMine = !showManaged || tab === "mine";

  return (
    <section className="mb-6 rounded-2xl border border-border bg-card shadow-sm" aria-label="Alerts">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-500 dark:bg-rose-950/60 dark:text-rose-300">
            <Bell className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-semibold leading-tight text-foreground">Alerts</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {showManaged && tab === "managed"
                ? "Direct reports only. Status follows each person's targets and recorded activity."
                : scope === "all"
                  ? "Ranked by how far each person is from the mandate. A day shows the strongest warning for that day."
                  : "Your warning days. A day shows the strongest warning for that day."}
            </p>
          </div>
        </div>
        {showingMine && ranked.length > 0 ? (
          <div className="flex flex-wrap gap-2" aria-label="Severity counts">
            {(["red", "yellow", "green"] as const).map((band) => {
              const Icon = COUNT_ICON[band];
              return (
                <span
                  key={band}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
                    BAND_STYLE[band].pill,
                  )}
                >
                  <Icon className="size-3.5" aria-hidden />
                  {severityLabel(band)} {counts[band]}
                </span>
              );
            })}
          </div>
        ) : null}
      </div>

      {showManaged ? (
        <div className="border-b border-border px-4 py-3 sm:px-5">
          <Tabs value={tab} onValueChange={(value) => setTab(value === "managed" ? "managed" : "mine")}>
            <TabsList>
              <TabsTrigger value="mine">My Alerts</TabsTrigger>
              <TabsTrigger value="managed">Managed Employees</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3 sm:px-5">
        <Button
          type="button"
          variant="outline"
          className="h-10 cursor-pointer rounded-lg px-3 font-normal"
          onClick={() => setMonthKey(addPayrollMonths(month, -1).key)}
        >
          Previous
        </Button>
        <div className="relative">
          <Calendar
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <label className="sr-only" htmlFor="alerts-month">
            Month
          </label>
          <select
            id="alerts-month"
            className="h-10 cursor-pointer appearance-none rounded-lg border border-input bg-background pl-9 pr-8 text-sm"
            value={month.key}
            onChange={(event) => setMonthKey(event.target.value)}
          >
            {monthChoices().map((option) => (
              <option key={option.key} value={option.key}>
                {payrollMonthLabel(option)}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-10 cursor-pointer rounded-lg px-3 font-normal"
          disabled={atLatest}
          onClick={() => setMonthKey(addPayrollMonths(month, 1).key)}
        >
          Next
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-10 cursor-pointer gap-2 rounded-lg px-3 font-normal"
          onClick={() => setMonthKey(current.key)}
        >
          <Calendar className="size-4 text-muted-foreground" aria-hidden />
          This month
        </Button>
      </div>

      {showingMine && alerts === null && !failed ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">Loading alerts</p>
      ) : null}

      {showingMine && failed ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          Alerts could not be loaded.
        </p>
      ) : null}

      {showingMine && alerts && alerts.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">No alerts</p>
      ) : null}

      {showingMine && ranked.length > 0 ? (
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

      {showManaged && tab === "managed" ? (
        <ManagedEmployeesPanel
          loading={managedLoading}
          failed={managedFailed}
          employees={managed?.employees ?? []}
        />
      ) : null}
    </section>
  );
}
