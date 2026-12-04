"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, Eye } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  INSIGHT_STATUS_LABEL,
  targetProgressLabel,
  type InsightStatus,
  type ManagedEmployeeInsight,
  type ManagedTargetInsight,
} from "@/modules/compliance-alerts/insights";
import { formatComplianceDate } from "@/modules/compliance-alerts/rules";

const STATUS_ORDER: InsightStatus[] = ["on_track", "needs_attention", "at_risk"];

const STATUS_STYLE: Record<
  InsightStatus,
  { pill: string; icon: string; bar: string; rail: string; figure: string }
> = {
  at_risk: {
    pill: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-200",
    icon: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-200",
    bar: "bg-rose-400",
    rail: "bg-muted",
    figure: "text-rose-700 dark:text-rose-200",
  },
  needs_attention: {
    pill: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-100",
    icon: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-100",
    bar: "bg-amber-400",
    rail: "bg-muted",
    figure: "text-amber-800 dark:text-amber-100",
  },
  on_track: {
    pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200",
    icon: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200",
    bar: "bg-emerald-500",
    rail: "bg-muted",
    figure: "text-emerald-700 dark:text-emerald-200",
  },
};

const STATUS_ICON = {
  on_track: CheckCircle2,
  needs_attention: Eye,
  at_risk: AlertTriangle,
} as const;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter((part) => part.length > 0);
  const letters = parts.slice(0, 2).map((part) => part[0] ?? "");
  return letters.join("").toUpperCase() || "—";
}

function filledPercent(target: ManagedTargetInsight): number {
  if (!target.due || target.progress == null) return 0;
  return Math.round(target.progress * 100);
}

function meterLabel(target: ManagedTargetInsight): string {
  if (!target.due) return "Not due";
  if (target.kind === "late") return targetProgressLabel(target);
  return `${target.actual} / ${target.expected}`;
}

function managerFollowUp(employee: ManagedEmployeeInsight): string {
  if (employee.targets.every((target) => !target.due)) {
    return "Targets have not started yet. Progress shows after the next working day.";
  }
  if (employee.status === "on_track") return "They are on track.";
  if (employee.status === "needs_attention") {
    return "They are starting to fall behind. A short talk about what they will catch up would help.";
  }
  return "They are behind on their targets. A short talk about the blocker and the fix would help.";
}

function trendText(target: ManagedTargetInsight, actual: number, required: number): string {
  if (target.kind === "late") return actual > 0 ? "Late" : "On time";
  if (target.kind === "booking") return String(actual);
  return `${actual}/${required}`;
}

function trendShort(target: ManagedTargetInsight, actual: number, required: number): boolean {
  if (target.kind === "late") return actual > 0;
  if (target.kind === "booking") return false;
  return actual < required;
}

function StatusPill({ status }: { status: InsightStatus }) {
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", STATUS_STYLE[status].pill)}>
      {INSIGHT_STATUS_LABEL[status]}
    </span>
  );
}

function ProgressMeter({ target, compact }: { target: ManagedTargetInsight; compact?: boolean }) {
  const style = STATUS_STYLE[target.due ? target.status : "on_track"];
  const filled = filledPercent(target);
  return (
    <div className={cn("min-w-0", compact ? "" : "rounded-xl border border-border p-3")}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="truncate text-xs font-medium text-foreground">
          {compact ? target.shortLabel : target.label}
        </p>
        {compact ? null : (
          <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-medium", style.pill)}>
            {target.due ? INSIGHT_STATUS_LABEL[target.status] : "Not due"}
          </span>
        )}
      </div>
      {compact ? null : (
        <p className="mt-0.5 text-xs text-muted-foreground">{target.frequencyLabel}</p>
      )}
      <div className="mt-2 flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium tabular-nums text-foreground">{meterLabel(target)}</p>
        {target.due && target.kind !== "late" ? (
          <p className={cn("text-sm font-semibold tabular-nums", style.figure)}>{filled}%</p>
        ) : null}
      </div>
      <div
        className={cn("mt-2 h-1.5 overflow-hidden rounded-full", style.rail)}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={filled}
        aria-label={`${target.label}, ${meterLabel(target)}`}
      >
        <span className={cn("block h-full rounded-full", style.bar)} style={{ width: `${filled}%` }} />
      </div>
      {target.note ? <p className="mt-2 text-xs text-muted-foreground">{target.note}</p> : null}
    </div>
  );
}

function StatusSummary({ employees }: { employees: ManagedEmployeeInsight[] }) {
  const counts = { on_track: 0, needs_attention: 0, at_risk: 0 };
  for (const employee of employees) counts[employee.status] += 1;
  return (
    <div className="grid gap-3 sm:grid-cols-3" aria-label="Employee status counts">
      {STATUS_ORDER.map((status) => {
        const Icon = STATUS_ICON[status];
        const count = counts[status];
        return (
          <div key={status} className="rounded-xl border border-border bg-card px-4 py-3">
            <div className="flex items-center gap-3">
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", STATUS_STYLE[status].icon)}>
                <Icon className="size-4" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">{INSIGHT_STATUS_LABEL[status]}</p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums leading-none text-foreground">{count}</p>
                <p className="mt-1 text-xs text-muted-foreground">{count === 1 ? "Employee" : "Employees"}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function EmployeeDetail({ employee }: { employee: ManagedEmployeeInsight }) {
  const dueTargets = employee.targets.filter((target) => target.due);
  const dates = dueTargets[0]?.trend.map((point) => point.date) ?? [];
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        {employee.targets.map((target) => (
          <ProgressMeter key={target.kind} target={target} />
        ))}
      </div>
      {dates.length > 0 ? (
        <div>
          <h3 className="text-sm font-medium text-foreground">Activity</h3>
          <div className="mt-2 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[28rem] text-left text-xs">
              <thead className="bg-muted/60 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Day</th>
                  {dueTargets.map((target) => (
                    <th key={target.kind} className="px-3 py-2 font-medium">
                      {target.shortLabel}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dates.map((date) => (
                  <tr key={date} className="border-t border-border">
                    <th className="px-3 py-1.5 text-left font-medium tabular-nums text-foreground" scope="row">
                      <span title={formatComplianceDate(date)}>{Number(date.slice(8))}</span>
                    </th>
                    {dueTargets.map((target) => {
                      const point = target.trend.find((item) => item.date === date);
                      const actual = point?.actual ?? 0;
                      const required = point?.required ?? 0;
                      const short = point ? trendShort(target, actual, required) : false;
                      return (
                        <td
                          key={target.kind}
                          className={cn(
                            "px-3 py-1.5 tabular-nums",
                            short ? "text-rose-700 dark:text-rose-200" : "text-foreground",
                          )}
                        >
                          {point ? trendText(target, actual, required) : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No working day is due in this month.</p>
      )}
    </div>
  );
}

function EmployeeCard({ employee }: { employee: ManagedEmployeeInsight }) {
  const [expanded, setExpanded] = useState(false);
  const panelId = `managed-employee-${employee.id}`;
  return (
    <article className="overflow-hidden rounded-xl border border-border bg-card">
      <button
        type="button"
        className="flex w-full cursor-pointer items-start gap-3 p-4 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => setExpanded((open) => !open)}
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
          {initials(employee.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-semibold text-foreground">{employee.name}</span>
            <StatusPill status={employee.status} />
          </span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {employee.designation}
            {" • "}
            {employee.workingDays} working {employee.workingDays === 1 ? "day" : "days"}
          </span>
          <span className="mt-2 block text-sm leading-snug text-foreground">{managerFollowUp(employee)}</span>
        </span>
        <ChevronDown
          className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")}
          aria-hidden
        />
      </button>
      {expanded ? (
        <div id={panelId} className="border-t border-border px-4 py-4">
          <EmployeeDetail employee={employee} />
        </div>
      ) : null}
    </article>
  );
}

export function ManagedEmployeesPanel({
  loading,
  failed,
  employees,
}: {
  loading: boolean;
  failed: boolean;
  employees: ManagedEmployeeInsight[];
}) {
  if (loading) {
    return <p className="px-4 py-8 text-center text-sm text-muted-foreground">Loading insights</p>;
  }
  if (failed) {
    return <p className="px-4 py-8 text-center text-sm text-muted-foreground">Insights could not be loaded.</p>;
  }
  if (employees.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-sm text-muted-foreground">No direct reports in this month.</p>
    );
  }

  return (
    <div className="space-y-4 px-4 py-4 sm:px-5" aria-label="Managed employees">
      <StatusSummary employees={employees} />
      <ul className="space-y-3">
        {employees.map((employee) => (
          <li key={employee.id}>
            <EmployeeCard employee={employee} />
          </li>
        ))}
      </ul>
    </div>
  );
}
