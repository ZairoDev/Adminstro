const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const OWNERS_PER_DAY = 5;
export const BOOSTS_PER_DAY = 3;
export const VISITS_PER_DAY = 2;
export const BOOKINGS_REQUIRED = 1;
export const BOOKING_WINDOW_WORKING_DAYS = 3;
export const LEADS_PER_DAY = 10;
export const LATE_DAYS_THRESHOLD = 3;
export const LATE_WINDOW_WORKING_DAYS = 7;
export const ALERT_LIST_DAYS = 14;

/** Stable start when an employee has no joining date, so booking windows do not drift. */
export const BOOKING_WINDOW_EPOCH = "2024-01-01";

export const SALES_MANDATE_ROLES = [
  "Sales",
  "sales-intern",
  "Sales-Onboarding",
  "Sales-Onboarding-Broker",
  "Subscription-Sales",
] as const;

export const LEAD_MANDATE_ROLES = ["LeadGen"] as const;

export const COMPLIANCE_ALERT_KINDS = ["owners", "boosts", "visits", "booking", "leads", "late"] as const;

export type ComplianceAlertKind = (typeof COMPLIANCE_ALERT_KINDS)[number];

const KIND_LABEL: Record<ComplianceAlertKind, string> = {
  owners: "Owner sheet",
  boosts: "Property boost",
  visits: "Visits",
  booking: "Booking",
  leads: "Lead generation",
  late: "Late attendance",
};

const UPDATE_OR_COMPLETE =
  "If you have already achieved this, please update the record in Adminstro so that it is reflected. If it is still pending, kindly complete it at the earliest.";

const LATE_CLOSE =
  "If any of these arrivals were on time, please have the attendance record corrected. Otherwise, kindly report at the scheduled start of your shift.";

export function complianceKindLabel(kind: ComplianceAlertKind): string {
  return KIND_LABEL[kind];
}

export function isSalesMandateRole(role: string): boolean {
  return (SALES_MANDATE_ROLES as readonly string[]).includes(role);
}

export function isLeadMandateRole(role: string): boolean {
  return (LEAD_MANDATE_ROLES as readonly string[]).includes(role);
}

export function isExpectedWorkingDay(input: {
  date: string;
  holiday: boolean;
  weeklyOff: boolean;
  onApprovedLeave: boolean;
  joiningDate: string | null;
  exitDate: string | null;
}): boolean {
  if (input.joiningDate && input.date < input.joiningDate) return false;
  if (input.exitDate && input.date > input.exitDate) return false;
  if (input.holiday || input.weeklyOff || input.onApprovedLeave) return false;
  return true;
}

export function pastShiftCutoff(now: Date, cutoff: Date): boolean {
  return now.getTime() >= cutoff.getTime();
}

export function dailyMandateShort(actual: number, required: number): boolean {
  return actual < required;
}

export function bookingWindowAnchor(joiningDate: string | null): string {
  return joiningDate ?? BOOKING_WINDOW_EPOCH;
}

/**
 * Non-overlapping window of `size` expected working days that ends on `closingDate`.
 * A later expected day does not open a new window until another full group has closed.
 */
export function closedMandateWindow(input: {
  anchor: string;
  expectedDates: string[];
  closingDate: string;
  size: number;
}): { periodStart: string; periodEnd: string } | null {
  if (input.size < 1) return null;
  const dates = [
    ...new Set(
      input.expectedDates.filter((date) => date >= input.anchor && date <= input.closingDate),
    ),
  ].sort();
  if (dates.length === 0 || dates.length % input.size !== 0) return null;
  if (dates[dates.length - 1] !== input.closingDate) return null;
  const periodStart = dates[dates.length - input.size];
  if (!periodStart) return null;
  return { periodStart, periodEnd: input.closingDate };
}

export function trailingExpectedDates(
  expectedDates: string[],
  closingDate: string,
  count: number,
): string[] {
  return [...new Set(expectedDates.filter((date) => date <= closingDate))]
    .sort()
    .slice(-count);
}

export function lateBreach(input: {
  windowDates: string[];
  lateDates: ReadonlySet<string>;
  threshold: number;
}): { actual: number; latestLateDate: string | null; short: boolean } {
  const lateInWindow = input.windowDates.filter((date) => input.lateDates.has(date));
  const latestLateDate = lateInWindow.length > 0 ? lateInWindow[lateInWindow.length - 1] ?? null : null;
  return {
    actual: lateInWindow.length,
    latestLateDate,
    short: lateInWindow.length >= input.threshold && latestLateDate !== null,
  };
}

export function complianceDedupeKey(input: {
  kind: ComplianceAlertKind;
  employeeId: string;
  periodStart: string;
  periodEnd: string;
  lateDate?: string;
}): string {
  if (input.kind === "late") {
    return `late:${input.employeeId}:${input.lateDate ?? input.periodEnd}`;
  }
  if (input.kind === "booking") {
    return `booking:${input.employeeId}:${input.periodStart}:${input.periodEnd}`;
  }
  return `${input.kind}:${input.employeeId}:${input.periodEnd}`;
}

export function formatComplianceDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map((part) => Number(part));
  const monthName = MONTHS[(month ?? 1) - 1] ?? "January";
  return `${day} ${monthName} ${year}`;
}

export function formatCompliancePeriod(start: string, end: string): string {
  const startLabel = formatComplianceDate(start);
  if (start === end) return startLabel;
  return `${startLabel} to ${formatComplianceDate(end)}`;
}

export function complianceCopy(input: {
  kind: ComplianceAlertKind;
  periodStart: string;
  periodEnd: string;
  required: number;
  actual: number;
  /** Owner rows added that day that do not match the employee's leads. */
  notRelevant?: number;
}): { title: string; message: string } {
  const period = formatCompliancePeriod(input.periodStart, input.periodEnd);
  switch (input.kind) {
    case "owners": {
      const title = `Record update required: owner entries for ${period}`;
      const unmatched = input.notRelevant ?? 0;
      if (unmatched > 0) {
        const added = input.actual + unmatched;
        return {
          title,
          message: `You added ${added} owner-sheet ${added === 1 ? "property" : "properties"} on ${period}. ${unmatched} of them ${unmatched === 1 ? "does" : "do"} not match your fresh or good-to-go leads, so only ${input.actual} ${input.actual === 1 ? "counts" : "count"} toward the daily target of ${input.required}. The target is not met. If matching properties are already on the sheet, update those records. If they are still pending, add them.`,
        };
      }
      return {
        title,
        message: `The owner sheet for ${period} shows ${input.actual} of the ${input.required} owner entries required for that day. ${UPDATE_OR_COMPLETE}`,
      };
    }
    case "boosts":
      return {
        title: `Record update required: property boosts for ${period}`,
        message: `The property boost record for ${period} shows ${input.actual} of the ${input.required} property boosts required for that day. ${UPDATE_OR_COMPLETE}`,
      };
    case "visits":
      return {
        title: `Record update required: visits for ${period}`,
        message: `The visit record for ${period} shows ${input.actual} of the ${input.required} visits required for that day. ${UPDATE_OR_COMPLETE}`,
      };
    case "booking":
      return {
        title: `Record update required: booking for ${period}`,
        message: `The booking record for ${period} shows ${input.actual} ${input.actual === 1 ? "booking" : "bookings"} against the requirement of at least ${input.required} booking in every ${BOOKING_WINDOW_WORKING_DAYS} working days. ${UPDATE_OR_COMPLETE}`,
      };
    case "leads":
      return {
        title: `Record update required: lead entries for ${period}`,
        message: `The lead record for ${period} shows ${input.actual} of the ${input.required} leads required for that day. ${UPDATE_OR_COMPLETE}`,
      };
    case "late":
      return {
        title: `Record update required: attendance for ${period}`,
        message: `Attendance from ${period} shows ${input.actual} late arrivals across the last ${LATE_WINDOW_WORKING_DAYS} working days. The standard is fewer than ${input.required} late arrivals in that period. ${LATE_CLOSE}`,
      };
  }
}

export function complianceHref(kind: ComplianceAlertKind): string {
  switch (kind) {
    case "owners":
      return "/dashboard/unregistered-owner";
    case "boosts":
      return "/dashboard/propertyBoost";
    case "visits":
      return "/dashboard/visits";
    case "booking":
      return "/dashboard/bookings";
    case "leads":
      return "/dashboard/createquery";
    case "late":
      return "/dashboard/my-attendance";
  }
}

export function complianceLetter(employeeName: string, message: string): string {
  const name = employeeName.trim() || "Colleague";
  return `Dear ${name},\n\n${message}\n\nRegards,\nAdminstro`;
}

export type SeverityBand = "red" | "yellow" | "green";

export type MandateSeverity = {
  band: SeverityBand;
  /** 0 is the smallest miss. 1 is a complete miss. */
  score: number;
  /** Share of a count mandate already on record, from 0 to 1. */
  recordedShare: number;
};

export function severityRank(band: SeverityBand): number {
  if (band === "red") return 3;
  if (band === "yellow") return 2;
  return 1;
}

export function severityLabel(band: SeverityBand): string {
  if (band === "red") return "High";
  if (band === "yellow") return "Watch";
  return "Close";
}

/**
 * Red is a wide miss, yellow is a partial miss, green is only just short.
 * Late attendance uses how far the person is past the allowed late days.
 */
export function mandateSeverity(input: {
  kind: ComplianceAlertKind;
  actual: number;
  required: number;
}): MandateSeverity {
  if (input.kind === "late") {
    const limit = Math.max(input.required, 1);
    const allowed = Math.max(limit - 1, 0);
    const over = Math.max(input.actual - allowed, 0);
    const score = Math.min(1, over / limit);
    const band: SeverityBand = over >= 3 ? "red" : over >= 2 ? "yellow" : "green";
    return { band, score, recordedShare: Math.max(0, 1 - score) };
  }

  const required = Math.max(input.required, 1);
  const recordedShare = Math.max(0, Math.min(1, input.actual / required));
  const band: SeverityBand =
    recordedShare < 0.4 ? "red" : recordedShare < 0.8 ? "yellow" : "green";
  return { band, score: 1 - recordedShare, recordedShare };
}

export function gapSummary(input: {
  kind: ComplianceAlertKind;
  actual: number;
  required: number;
  notRelevant?: number;
}): string {
  switch (input.kind) {
    case "owners": {
      const base = `Unable to meet the owner target, ${input.actual} of ${input.required}`;
      const unmatched = input.notRelevant ?? 0;
      if (unmatched <= 0) return base;
      return `${base}. ${unmatched} of the properties you added ${unmatched === 1 ? "does" : "do"} not match your leads.`;
    }
    case "boosts":
      return `Unable to meet the property boost target, ${input.actual} of ${input.required}`;
    case "visits":
      return `Unable to meet the visit target, ${input.actual} of ${input.required}`;
    case "booking":
      return `No booking in the window, ${input.actual} of ${input.required}`;
    case "leads":
      return `Unable to meet the lead target, ${input.actual} of ${input.required}`;
    case "late":
      return `Frequently late, ${input.actual} late arrivals`;
  }
}
