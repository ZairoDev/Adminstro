import { addAttendanceDays, istDateKey, istDayBounds } from "@/modules/attendance/dates";
import { isDuplicateKeyError } from "@/modules/attendance/errors";
import { getComplianceAlertEmailTemplate } from "@/lib/email/templates/complianceAlert";
import { sendCustomEmail } from "@/lib/email";
import ComplianceAlert, { type ComplianceAlertDoc } from "@/models/complianceAlert";
import {
  ALERT_LIST_DAYS,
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

export async function listComplianceAlerts(input: {
  now?: Date;
  kind?: ComplianceAlertKind;
} = {}): Promise<ComplianceAlertView[]> {
  await connectDb();
  const now = input.now ?? new Date();
  const today = istDateKey(now);
  const from = istDayBounds(addAttendanceDays(today, -(ALERT_LIST_DAYS - 1))).start;
  const query: { createdAt: { $gte: Date }; kind?: ComplianceAlertKind } = {
    createdAt: { $gte: from },
  };
  if (input.kind) query.kind = input.kind;
  const rows = await ComplianceAlert.find(query)
    .sort({ createdAt: -1 })
    .limit(200)
    .lean<ComplianceAlertDoc[]>();
  return rows.map(toView);
}
