import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireSuperAdmin } from "@/lib/admin/requireSuperAdmin";
import { listComplianceAlerts } from "@/modules/compliance-alerts/service";
import { COMPLIANCE_ALERT_KINDS } from "@/modules/compliance-alerts/rules";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  kind: z.enum(COMPLIANCE_ALERT_KINDS).optional(),
});

function authFailure(error: unknown): NextResponse | null {
  if (!error || typeof error !== "object" || !("status" in error)) return null;
  const status = (error as { status?: unknown }).status;
  if (status === 401) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (status === 403) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return null;
}

/** SuperAdmin: mandate and late-attendance alerts from the last 14 days. */
export async function GET(request: NextRequest) {
  try {
    const denied = await requireSuperAdmin(request);
    if (denied) return denied;

    const rawKind = new URL(request.url).searchParams.get("kind");
    const parsed = querySchema.safeParse({
      kind: rawKind && rawKind.length > 0 ? rawKind : undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid query", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const alerts = await listComplianceAlerts({ kind: parsed.data.kind });
    return NextResponse.json({ alerts });
  } catch (error) {
    const denied = authFailure(error);
    if (denied) return denied;
    console.error("[compliance-alert] List failed:", error);
    return NextResponse.json({ error: "Failed to load alerts" }, { status: 500 });
  }
}
