import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { currentPayrollMonth, parsePayrollMonth } from "@/modules/finance/salary-month";
import { requireSignedIn } from "@/modules/attendance/access";
import { listComplianceAlerts } from "@/modules/compliance-alerts/service";
import { COMPLIANCE_ALERT_KINDS } from "@/modules/compliance-alerts/rules";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  kind: z.enum(COMPLIANCE_ALERT_KINDS).optional(),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
});

function authFailure(error: unknown): NextResponse | null {
  if (!error || typeof error !== "object" || !("status" in error)) return null;
  const status = (error as { status?: unknown }).status;
  if (status === 401) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (status === 403) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return null;
}

/** Signed-in staff see their own alerts. SuperAdmin sees every employee. */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireSignedIn(request);
    const rawKind = new URL(request.url).searchParams.get("kind");
    const rawMonth = new URL(request.url).searchParams.get("month");
    const parsed = querySchema.safeParse({
      kind: rawKind && rawKind.length > 0 ? rawKind : undefined,
      month: rawMonth && rawMonth.length > 0 ? rawMonth : undefined,
    });
    if (!parsed.success || (parsed.data.month && !parsePayrollMonth(parsed.data.month))) {
      return NextResponse.json(
        { error: "Invalid query", details: parsed.success ? undefined : parsed.error.flatten() },
        { status: 400 },
      );
    }

    const month = parsed.data.month ?? currentPayrollMonth().key;
    const scope = actor.role === "SuperAdmin" ? "all" : "own";
    const { alerts, workingDays } = await listComplianceAlerts({
      kind: parsed.data.kind,
      employeeId: scope === "own" ? actor.id : undefined,
      month,
    });
    return NextResponse.json({ alerts, scope, month, workingDays });
  } catch (error) {
    const denied = authFailure(error);
    if (denied) return denied;
    console.error("[compliance-alert] List failed:", error);
    return NextResponse.json({ error: "Failed to load alerts" }, { status: 500 });
  }
}
