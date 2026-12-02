/**
 * Inserts sample SuperAdmin compliance alerts for the dashboard.
 * Rows are marked email-sent so the evening job does not mail anyone.
 * Dedupe keys start with "sample:" so they do not block a real scan.
 *
 *   npx tsx src/scripts/seedComplianceAlerts.ts
 */
import path from "path";
import * as dotenv from "dotenv";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import ComplianceAlert from "@/models/complianceAlert";
import Employees from "@/models/employee";
import {
  BOOKINGS_REQUIRED,
  BOOKING_WINDOW_WORKING_DAYS,
  LEAD_MANDATE_ROLES,
  LEADS_PER_DAY,
  LATE_DAYS_THRESHOLD,
  OWNERS_PER_DAY,
  SALES_MANDATE_ROLES,
  VISITS_PER_DAY,
  complianceCopy,
  mandateSeverity,
  type ComplianceAlertKind,
} from "@/modules/compliance-alerts/rules";
import { connectDb } from "@/util/db";

type Person = { id: string; name: string; email: string; role: string };

type Sample = {
  person: Person;
  kind: ComplianceAlertKind;
  periodStart: string;
  periodEnd: string;
  required: number;
  actual: number;
};

async function peopleWithRoles(roles: readonly string[]): Promise<Person[]> {
  const rows = await Employees.find({
    isActive: { $ne: false },
    role: { $in: [...roles] },
    email: { $nin: ["", null] },
  })
    .select("name email role")
    .sort({ name: 1 })
    .limit(15)
    .lean<{ _id: unknown; name?: string; email?: string; role?: string }[]>();

  return rows
    .map((row) => ({
      id: String(row._id),
      name: row.name?.trim() || "Unnamed employee",
      email: row.email?.trim().toLowerCase() || "",
      role: row.role ?? "",
    }))
    .filter((person) => person.email.length > 0);
}

function pick(list: Person[], index: number): Person | undefined {
  if (list.length === 0) return undefined;
  return list[index % list.length];
}

async function main(): Promise<void> {
  await connectDb();
  const sales = await peopleWithRoles(SALES_MANDATE_ROLES);
  const leads = await peopleWithRoles(LEAD_MANDATE_ROLES);
  const samples: Sample[] = [];

  const ownerPerson = pick(sales, 0);
  const visitPerson = pick(sales, 1);
  const bookingPerson = pick(sales, 2);
  const leadPerson = pick(leads, 0);
  const latePerson = pick(sales, 0) ?? pick(leads, 0);

  if (ownerPerson) {
    samples.push({
      person: ownerPerson,
      kind: "owners",
      periodStart: "2026-11-30",
      periodEnd: "2026-11-30",
      required: OWNERS_PER_DAY,
      actual: 2,
    });
  }
  if (visitPerson) {
    samples.push({
      person: visitPerson,
      kind: "visits",
      periodStart: "2026-12-01",
      periodEnd: "2026-12-01",
      required: VISITS_PER_DAY,
      actual: 0,
    });
  }
  if (bookingPerson) {
    samples.push({
      person: bookingPerson,
      kind: "booking",
      periodStart: "2026-11-27",
      periodEnd: "2026-12-01",
      required: BOOKINGS_REQUIRED,
      actual: 0,
    });
  }
  if (leadPerson) {
    samples.push({
      person: leadPerson,
      kind: "leads",
      periodStart: "2026-11-30",
      periodEnd: "2026-11-30",
      required: LEADS_PER_DAY,
      actual: 4,
    });
  }
  if (latePerson) {
    samples.push({
      person: latePerson,
      kind: "late",
      periodStart: "2026-11-23",
      periodEnd: "2026-12-01",
      required: LATE_DAYS_THRESHOLD,
      actual: 3,
    });
  }

  const extra: Array<Omit<Sample, "person"> & { pool: "sales" | "leads"; index: number }> = [
    { pool: "sales", index: 3, kind: "owners", periodStart: "2026-11-28", periodEnd: "2026-11-28", required: OWNERS_PER_DAY, actual: 0 },
    { pool: "sales", index: 4, kind: "owners", periodStart: "2026-11-27", periodEnd: "2026-11-27", required: OWNERS_PER_DAY, actual: 4 },
    { pool: "sales", index: 5, kind: "owners", periodStart: "2026-11-26", periodEnd: "2026-11-26", required: OWNERS_PER_DAY, actual: 1 },
    { pool: "sales", index: 3, kind: "visits", periodStart: "2026-11-26", periodEnd: "2026-11-26", required: VISITS_PER_DAY, actual: 0 },
    { pool: "sales", index: 6, kind: "visits", periodStart: "2026-11-28", periodEnd: "2026-11-28", required: VISITS_PER_DAY, actual: 1 },
    { pool: "sales", index: 7, kind: "booking", periodStart: "2026-11-20", periodEnd: "2026-11-26", required: BOOKINGS_REQUIRED, actual: 0 },
    { pool: "leads", index: 1, kind: "leads", periodStart: "2026-11-28", periodEnd: "2026-11-28", required: LEADS_PER_DAY, actual: 1 },
    { pool: "leads", index: 2, kind: "leads", periodStart: "2026-11-27", periodEnd: "2026-11-27", required: LEADS_PER_DAY, actual: 8 },
    { pool: "leads", index: 3, kind: "leads", periodStart: "2026-11-26", periodEnd: "2026-11-26", required: LEADS_PER_DAY, actual: 6 },
    { pool: "leads", index: 4, kind: "leads", periodStart: "2026-11-25", periodEnd: "2026-11-25", required: LEADS_PER_DAY, actual: 0 },
    { pool: "sales", index: 5, kind: "late", periodStart: "2026-11-18", periodEnd: "2026-11-26", required: LATE_DAYS_THRESHOLD, actual: 6 },
    { pool: "leads", index: 1, kind: "late", periodStart: "2026-11-19", periodEnd: "2026-11-27", required: LATE_DAYS_THRESHOLD, actual: 4 },
    { pool: "sales", index: 6, kind: "late", periodStart: "2026-11-17", periodEnd: "2026-11-25", required: LATE_DAYS_THRESHOLD, actual: 3 },
    { pool: "leads", index: 2, kind: "late", periodStart: "2026-11-16", periodEnd: "2026-11-24", required: LATE_DAYS_THRESHOLD, actual: 5 },
  ];

  for (const row of extra) {
    const person = pick(row.pool === "sales" ? sales : leads, row.index);
    if (!person) continue;
    samples.push({
      person,
      kind: row.kind,
      periodStart: row.periodStart,
      periodEnd: row.periodEnd,
      required: row.required,
      actual: row.actual,
    });
  }

  if (samples.length === 0) {
    console.error("No active sales or lead-gen employees found. Nothing inserted.");
    process.exit(1);
  }

  const sentAt = new Date();
  for (const sample of samples) {
    const copy = complianceCopy({
      kind: sample.kind,
      periodStart: sample.periodStart,
      periodEnd: sample.periodEnd,
      required: sample.required,
      actual: sample.actual,
    });
    const dedupeKey = `sample:${sample.kind}:${sample.person.id}:${sample.periodEnd}`;
    await ComplianceAlert.updateOne(
      { dedupeKey },
      {
        $set: {
          employeeId: sample.person.id,
          employeeName: sample.person.name,
          employeeEmail: sample.person.email,
          role: sample.person.role,
          kind: sample.kind,
          periodStart: sample.periodStart,
          periodEnd: sample.periodEnd,
          required: sample.required,
          actual: sample.actual,
          title: copy.title,
          message: copy.message,
          emailSentAt: sentAt,
          createdAt: sentAt,
        },
        $setOnInsert: { dedupeKey },
      },
      { upsert: true, timestamps: false },
    );
    const band = mandateSeverity({
      kind: sample.kind,
      actual: sample.actual,
      required: sample.required,
    }).band;
    console.log(
      `${band}\t${sample.kind}\t${sample.person.name}\t${sample.person.role}\t${sample.actual}/${sample.required}`,
    );
  }

  console.log(`Upserted ${samples.length} sample alert(s). Booking window is ${BOOKING_WINDOW_WORKING_DAYS} working days.`);
  await ComplianceAlert.db.close();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
