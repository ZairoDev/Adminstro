import {
  BOOKINGS_REQUIRED,
  BOOKING_WINDOW_WORKING_DAYS,
  BOOSTS_PER_DAY,
  LATE_DAYS_THRESHOLD,
  LATE_WINDOW_WORKING_DAYS,
  LEADS_PER_DAY,
  OWNERS_PER_DAY,
  VISITS_PER_DAY,
  closedMandateWindow,
  complianceKindLabel,
  isLeadMandateRole,
  isSalesMandateRole,
  mandateSeverity,
  trailingExpectedDates,
  type ComplianceAlertKind,
} from "@/modules/compliance-alerts/rules";

export type InsightStatus = "on_track" | "needs_attention" | "at_risk";

export const INSIGHT_STATUS_LABEL: Record<InsightStatus, string> = {
  on_track: "On Track",
  needs_attention: "Needs Attention",
  at_risk: "At Risk",
};

const SHORT_LABEL: Record<ComplianceAlertKind, string> = {
  owners: "Owners",
  boosts: "Boosts",
  visits: "Visits",
  booking: "Bookings",
  leads: "Leads",
  late: "Late",
};

export type TargetTrendPoint = {
  date: string;
  actual: number;
  required: number;
};

export type ManagedTargetInsight = {
  kind: ComplianceAlertKind;
  label: string;
  shortLabel: string;
  frequencyLabel: string;
  actual: number;
  expected: number;
  progress: number | null;
  status: InsightStatus;
  /** False once the pace has recovered, or when nothing is due yet. */
  open: boolean;
  due: boolean;
  trend: TargetTrendPoint[];
  note?: string;
};

export type ManagedEmployeeInsight = {
  id: string;
  name: string;
  designation: string;
  status: InsightStatus;
  observation: string;
  workingDays: number;
  targets: ManagedTargetInsight[];
};

export type MandateDayActivity = {
  date: string;
  owners: number;
  ownersNotRelevant: number;
  boosts: number;
  visits: number;
  bookings: number;
  leads: number;
  late: boolean;
};

export type TrackedActivities = Record<ComplianceAlertKind, boolean>;

const ALL_TRACKED: TrackedActivities = {
  owners: true,
  boosts: true,
  visits: true,
  booking: true,
  leads: true,
  late: true,
};

export function dueWorkingDates(input: {
  expectedDates: string[];
  monthStart: string;
  monthEnd: string;
  today: string;
  todayClosed: boolean;
}): string[] {
  return input.expectedDates.filter((date) => {
    if (date < input.monthStart || date > input.monthEnd) return false;
    if (date < input.today) return true;
    if (date > input.today) return false;
    return input.todayClosed;
  });
}

export function assignedMandateKinds(role: string): ComplianceAlertKind[] {
  const kinds: ComplianceAlertKind[] = [];
  if (isSalesMandateRole(role)) kinds.push("owners", "boosts", "visits", "booking");
  if (isLeadMandateRole(role)) kinds.push("leads");
  kinds.push("late");
  return kinds;
}

function dailyQuota(kind: ComplianceAlertKind): number {
  switch (kind) {
    case "owners":
      return OWNERS_PER_DAY;
    case "boosts":
      return BOOSTS_PER_DAY;
    case "visits":
      return VISITS_PER_DAY;
    case "leads":
      return LEADS_PER_DAY;
    default:
      return 0;
  }
}

function statusRank(status: InsightStatus): number {
  if (status === "at_risk") return 3;
  if (status === "needs_attention") return 2;
  return 1;
}

function paceStatus(kind: ComplianceAlertKind, actual: number, expected: number): InsightStatus {
  if (expected <= 0) return "on_track";
  if (kind === "late") {
    if (actual < LATE_DAYS_THRESHOLD) return "on_track";
    const severity = mandateSeverity({ kind, actual, required: LATE_DAYS_THRESHOLD });
    return severity.band === "red" ? "at_risk" : "needs_attention";
  }
  if (actual >= expected) return "on_track";
  const severity = mandateSeverity({ kind, actual, required: expected });
  return severity.band === "red" ? "at_risk" : "needs_attention";
}

function countProgress(actual: number, expected: number): number | null {
  if (expected <= 0) return null;
  return Math.max(0, Math.min(1, actual / expected));
}

function lateProgress(actual: number, allowed: number): number | null {
  if (allowed <= 0) return null;
  const over = Math.max(0, actual - allowed);
  return Math.max(0, 1 - over / LATE_DAYS_THRESHOLD);
}

function kindClause(kind: ComplianceAlertKind, actual: number, expected: number): string {
  switch (kind) {
    case "owners":
      return `Owner entries are ${actual} of ${expected} expected`;
    case "boosts":
      return `Property boosts are ${actual} of ${expected} expected`;
    case "visits":
      return `Visits are ${actual} of ${expected} expected`;
    case "booking":
      return `Bookings are ${actual} of ${expected} expected`;
    case "leads":
      return `Leads are ${actual} of ${expected} expected`;
    case "late":
      return `Late arrivals are ${actual} in the last ${LATE_WINDOW_WORKING_DAYS} working days, above the limit of ${expected}`;
  }
}

function observationFor(targets: ManagedTargetInsight[], ownersNotRelevant: number): string {
  if (targets.every((target) => !target.due)) return "No target is due yet.";
  const open = targets.filter((target) => target.open);
  if (open.length === 0) return "On track. Assigned targets match the expected pace.";
  const clauses = open.map((target) => kindClause(target.kind, target.actual, target.expected));
  let text = `${clauses.join("; ")}.`;
  const ownersOpen = open.some((target) => target.kind === "owners");
  if (ownersOpen && ownersNotRelevant > 0) {
    const noun = ownersNotRelevant === 1 ? "property does" : "properties do";
    text += ` ${ownersNotRelevant} added ${noun} not match their leads.`;
  }
  const onlyLate = open.every((target) => target.kind === "late");
  if (onlyLate) return `${text} Arrive by the scheduled shift start.`;
  return `${text} ${open.length > 1 ? "Complete the shortfalls." : "Complete the shortfall."}`;
}

function activityOn(days: MandateDayActivity[]): Map<string, MandateDayActivity> {
  return new Map(days.map((day) => [day.date, day]));
}

function sumOwnersNotRelevant(dates: string[], byDate: Map<string, MandateDayActivity>): number {
  return dates.reduce((total, date) => total + (byDate.get(date)?.ownersNotRelevant ?? 0), 0);
}

export function targetProgressLabel(
  target: Pick<ManagedTargetInsight, "kind" | "actual" | "expected" | "due">,
): string {
  if (!target.due) return "Not due";
  if (target.kind === "late") return `${target.actual} late, limit ${target.expected}`;
  return `${target.actual} of ${target.expected}`;
}

export function assessManagedEmployee(input: {
  id: string;
  name: string;
  designation: string;
  role: string;
  /** Expected working dates from the booking anchor through the last day that can count. */
  expectedDates: string[];
  /** Closed expected working days inside the selected month. */
  dueDates: string[];
  anchor: string;
  days: MandateDayActivity[];
  tracked?: TrackedActivities;
}): ManagedEmployeeInsight {
  const tracked = input.tracked ?? ALL_TRACKED;
  const byDate = activityOn(input.days);
  const dueDates = [...input.dueDates].sort();
  const targets: ManagedTargetInsight[] = [];

  for (const kind of assignedMandateKinds(input.role)) {
    if (!tracked[kind]) continue;
    if (kind === "booking") {
      targets.push(bookingTarget(input.anchor, input.expectedDates, dueDates, byDate));
      continue;
    }
    if (kind === "late") {
      targets.push(lateTarget(input.expectedDates, dueDates, byDate));
      continue;
    }
    targets.push(dailyTarget(kind, dueDates, byDate));
  }

  const openOwners = targets.find((target) => target.kind === "owners" && target.open);
  const unmatched = openOwners ? sumOwnersNotRelevant(dueDates, byDate) : 0;
  if (openOwners && unmatched > 0) {
    const noun = unmatched === 1 ? "property does" : "properties do";
    openOwners.note = `${unmatched} added ${noun} not match their leads.`;
  }

  const dueTargets = targets.filter((target) => target.due);
  const status = dueTargets.reduce<InsightStatus>(
    (current, target) => (statusRank(target.status) > statusRank(current) ? target.status : current),
    "on_track",
  );

  return {
    id: input.id,
    name: input.name,
    designation: input.designation,
    status,
    observation: observationFor(targets, unmatched),
    workingDays: dueDates.length,
    targets,
  };
}

function dailyTarget(
  kind: "owners" | "boosts" | "visits" | "leads",
  dueDates: string[],
  byDate: Map<string, MandateDayActivity>,
): ManagedTargetInsight {
  const quota = dailyQuota(kind);
  const trend = dueDates.map((date) => ({
    date,
    actual: byDate.get(date)?.[kind] ?? 0,
    required: quota,
  }));
  const actual = trend.reduce((total, point) => total + point.actual, 0);
  const expected = dueDates.length * quota;
  const due = dueDates.length > 0;
  const status = due ? paceStatus(kind, actual, expected) : "on_track";
  return {
    kind,
    label: complianceKindLabel(kind),
    shortLabel: SHORT_LABEL[kind],
    frequencyLabel: `${quota} each working day`,
    actual,
    expected,
    progress: due ? countProgress(actual, expected) : null,
    status,
    open: due && actual < expected,
    due,
    trend,
  };
}

function bookingTarget(
  anchor: string,
  expectedDates: string[],
  dueDates: string[],
  byDate: Map<string, MandateDayActivity>,
): ManagedTargetInsight {
  let actual = 0;
  let windows = 0;
  for (const date of dueDates) {
    const window = closedMandateWindow({
      anchor,
      expectedDates,
      closingDate: date,
      size: BOOKING_WINDOW_WORKING_DAYS,
    });
    if (!window) continue;
    windows += 1;
    const covered = expectedDates.filter((day) => day >= window.periodStart && day <= window.periodEnd);
    actual += covered.reduce((total, day) => total + (byDate.get(day)?.bookings ?? 0), 0);
  }
  const trend = dueDates.map((date) => ({
    date,
    actual: byDate.get(date)?.bookings ?? 0,
    required: 0,
  }));
  const due = windows > 0;
  const status = due ? paceStatus("booking", actual, windows * BOOKINGS_REQUIRED) : "on_track";
  return {
    kind: "booking",
    label: complianceKindLabel("booking"),
    shortLabel: SHORT_LABEL.booking,
    frequencyLabel: `${BOOKINGS_REQUIRED} every ${BOOKING_WINDOW_WORKING_DAYS} working days`,
    actual,
    expected: windows * BOOKINGS_REQUIRED,
    progress: due ? countProgress(actual, windows * BOOKINGS_REQUIRED) : null,
    status,
    open: due && actual < windows * BOOKINGS_REQUIRED,
    due,
    trend,
  };
}

function lateTarget(
  expectedDates: string[],
  dueDates: string[],
  byDate: Map<string, MandateDayActivity>,
): ManagedTargetInsight {
  const lastDue = dueDates[dueDates.length - 1] ?? null;
  const window = lastDue ? trailingExpectedDates(expectedDates, lastDue, LATE_WINDOW_WORKING_DAYS) : [];
  const actual = window.filter((date) => byDate.get(date)?.late).length;
  const allowed = Math.max(LATE_DAYS_THRESHOLD - 1, 0);
  const due = window.length > 0;
  const status = due ? paceStatus("late", actual, allowed) : "on_track";
  const trend = dueDates.map((date) => ({
    date,
    actual: byDate.get(date)?.late ? 1 : 0,
    required: 0,
  }));
  return {
    kind: "late",
    label: complianceKindLabel("late"),
    shortLabel: SHORT_LABEL.late,
    frequencyLabel: `Fewer than ${LATE_DAYS_THRESHOLD} in the last ${LATE_WINDOW_WORKING_DAYS} working days`,
    actual,
    expected: allowed,
    progress: due ? lateProgress(actual, allowed) : null,
    status,
    open: due && actual >= LATE_DAYS_THRESHOLD,
    due,
    trend,
  };
}
