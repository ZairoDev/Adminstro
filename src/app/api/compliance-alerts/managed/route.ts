import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireSignedIn } from "@/modules/attendance/access";
import { listManagedEmployeeInsights } from "@/modules/compliance-alerts/managed";
import { currentPayrollMonth, parsePayrollMonth } from "@/modules/finance/salary-month";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
});

function authFailure(error: unknown): NextResponse | null {
  if (!error || typeof error !== "object" || !("status" in error)) return null;
  const status = (error as { status?: unknown }).status;
  if (status === 401) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (status === 403) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return null;
}

/** Direct reports only. Summaries come from targets and recorded activity, not personal alerts. */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireSignedIn(request);
    const rawMonth = new URL(request.url).searchParams.get("month");
    const parsed = querySchema.safeParse({
      month: rawMonth && rawMonth.length > 0 ? rawMonth : undefined,
    });
    if (!parsed.success || (parsed.data.month && !parsePayrollMonth(parsed.data.month))) {
      return NextResponse.json(
        { error: "Invalid query", details: parsed.success ? undefined : parsed.error.flatten() },
        { status: 400 },
      );
    }

    const month = parsed.data.month ?? currentPayrollMonth().key;
    const result = await listManagedEmployeeInsights({ managerId: actor.id, month });
    return NextResponse.json({ ...result, month });
  } catch (error) {
    const denied = authFailure(error);
    if (denied) return denied;
    console.error("[compliance-alert] Managed insights failed:", error);
    return NextResponse.json({ error: "Failed to load insights" }, { status: 500 });
  }
}
