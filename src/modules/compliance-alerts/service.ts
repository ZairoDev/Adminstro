import { datesInPayrollMonth } from "@/modules/attendance/dates";
import { isDuplicateKeyError } from "@/modules/attendance/errors";
import { getComplianceAlertEmailTemplate } from "@/lib/email/templates/complianceAlert";
import { sendCustomEmail } from "@/lib/email";
import AttendanceRecord from "@/models/attendanceRecord";
import ComplianceAlert, { type ComplianceAlertDoc } from "@/models/complianceAlert";
import { parsePayrollMonth } from "@/modules/finance/salary-month";
import {
  complianceHref,
  complianceKindLabel,
  formatCompliancePeriod,
  type ComplianceAlertKind,
} from "@/modules/compliance-alerts/rules";
import { connectDb } from "@/util/db";

export type ComplianceAlertDraft = {
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  role: string;
  kind: ComplianceAlertKind;
  periodStart: string;
  periodEnd: string;
  required: number;
  actual: number;
  notRelevant?: number;
  title: string;
  message: string;
  dedupeKey: string;
};

export type ComplianceAlertView = {
  id: string;
  kind: ComplianceAlertKind;
  kindLabel: string;
  employeeId: string;
  employeeName: string;
  employeeRole: string;
  title: string;
  message: string;
  periodStart: string;
  periodEnd: string;
  periodLabel: string;
  required: number;
  actual: number;
  notRelevant: number;
  emailSent: boolean;
  createdAt: string;
};

function appBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://adminstro.in"
  ).replace(/\/$/, "");
}

function toView(row: ComplianceAlertDoc): ComplianceAlertView {
  const kind = row.kind as ComplianceAlertKind;
  return {
    id: String(row._id),
    kind,
    kindLabel: complianceKindLabel(kind),
    employeeId: row.employeeId,
    employeeName: row.employeeName,
    employeeRole: row.role,
    title: row.title,
    message: row.message,
    periodStart: row.periodStart,
    periodEnd: row.periodEnd,
    periodLabel: formatCompliancePeriod(row.periodStart, row.periodEnd),
    required: row.required,
    actual: row.actual,
    notRelevant: row.notRelevant ?? 0,
    emailSent: Boolean(row.emailSentAt),
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
  };
}

async function deliverComplianceEmail(alert: ComplianceAlertDoc): Promise<void> {
  const email = alert.employeeEmail.trim();
  if (!email) return;
  const kind = alert.kind as ComplianceAlertKind;
  const template = getComplianceAlertEmailTemplate({
    recipientName: alert.employeeName,
    title: alert.title,
    message: alert.message,
    appUrl: `${appBaseUrl()}${complianceHref(kind)}`,
  });
  const result = await sendCustomEmail(email, template);
  if (!result.success) {
    console.warn(`[compliance-alert] Email failed for ${alert.employeeId}:`, result.error);
    return;
  }
  await ComplianceAlert.updateOne({ _id: alert._id }, { $set: { emailSentAt: new Date() } });
}

export async function recordComplianceAlert(
  draft: ComplianceAlertDraft,
): Promise<"created" | "duplicate"> {
  try {
    const created = await ComplianceAlert.create({ ...draft, emailSentAt: null });
    await deliverComplianceEmail(created);
    return "created";
  } catch (error) {
    if (isDuplicateKeyError(error)) return "duplicate";
    throw error;
  }
}

export async function retryUnsentComplianceEmails(now: Date = new Date()): Promise<void> {
  const since = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
  const pending = await ComplianceAlert.find({
    emailSentAt: null,
    createdAt: { $gte: since },
    employeeEmail: { $nin: ["", null] },
  }).limit(40);
  for (const row of pending) {
    await deliverComplianceEmail(row);
  }
}

const SCHEDULED_WORKING_STATUSES = [
  "present",
  "work_from_home",
  "half_day",
  "on_leave",
  "absent",
  "pending_verification",
] as const;

function monthDateBounds(monthKey: string): { start: string; end: string } | null {
  const month = parsePayrollMonth(monthKey);
  if (!month) return null;
  const dates = datesInPayrollMonth(month);
  const start = dates[0];
  const end = dates[dates.length - 1];
  if (!start || !end) return null;
  return { start, end };
}

/** Working-day totals already stored by attendance for this month. */
async function workingDaysByEmployee(
  employeeIds: string[],
  monthKey: string,
): Promise<Record<string, number>> {
  const bounds = monthDateBounds(monthKey);
  const counts: Record<string, number> = {};
  for (const id of employeeIds) counts[id] = 0;
  if (!bounds || employeeIds.length === 0) return counts;
  const rows = await AttendanceRecord.aggregate<{ _id: string; count: number }>([
    {
      $match: {
        employeeId: { $in: employeeIds },
        attendanceDate: { $gte: bounds.start, $lte: bounds.end },
        status: { $in: [...SCHEDULED_WORKING_STATUSES] },
      },
    },
    { $group: { _id: "$employeeId", count: { $sum: 1 } } },
  ]);
  for (const row of rows) counts[row._id] = row.count;
  return counts;
}

export async function listComplianceAlerts(input: {
  now?: Date;
  kind?: ComplianceAlertKind;
  employeeId?: string;
  month: string;
}): Promise<{ alerts: ComplianceAlertView[]; workingDays: Record<string, number> }> {
  await connectDb();
  const bounds = monthDateBounds(input.month);
  if (!bounds) return { alerts: [], workingDays: {} };
  const query: {
    periodStart: { $lte: string };
    periodEnd: { $gte: string };
    kind?: ComplianceAlertKind;
    employeeId?: string;
  } = {
    periodStart: { $lte: bounds.end },
    periodEnd: { $gte: bounds.start },
  };
  if (input.kind) query.kind = input.kind;
  if (input.employeeId) query.employeeId = input.employeeId;
  const rows = await ComplianceAlert.find(query)
    .sort({ periodEnd: -1, createdAt: -1 })
    .limit(400)
    .lean<ComplianceAlertDoc[]>();
  const alerts = rows.map(toView);
  const employeeIds = [...new Set(alerts.map((alert) => alert.employeeId).filter((id) => id.length > 0))];
  return { alerts, workingDays: await workingDaysByEmployee(employeeIds, input.month) };
}
