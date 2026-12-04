import Employees from "@/models/employee";
import Query from "@/models/query";
import { isSalesMandateRole } from "@/modules/compliance-alerts/rules";
import {
  budgetBandFromLeads,
  irrelevantOwnerNotice,
  ownerPriceFitsBand,
  ownerPriceIsBlank,
  type IrrelevantOwnerNotice,
} from "@/lib/owner-sheet/quota-relevance";
import {
  leadAreaMatchRegex,
  parseAssignedAreasFromToken,
} from "@/util/guestLeadLocationScope";

export type OwnerQuotaDecision = {
  quotaRelevant: boolean;
  notice: IrrelevantOwnerNotice | null;
};

const COUNTS: OwnerQuotaDecision = { quotaRelevant: true, notice: null };
/** A sales row with no usable price yet. It saves, but it does not fill the target. */
const WAITING_FOR_PRICE: OwnerQuotaDecision = { quotaRelevant: false, notice: null };

/** Fresh leads and good-to-go leads (`leadStatus` active) in the employee's areas. */
export function assignedLeadBudgetQuery(allotedArea: unknown): Record<string, unknown> {
  const areas = parseAssignedAreasFromToken(allotedArea);
  const query: Record<string, unknown> = {
    leadStatus: { $in: ["fresh", "active"] },
  };
  if (areas.length === 1) {
    query.location = leadAreaMatchRegex(areas[0]);
  } else if (areas.length > 1) {
    query.$or = areas.map((area) => ({ location: leadAreaMatchRegex(area) }));
  }
  return query;
}

/**
 * Sales rows count toward the daily 5 only when the price sits in the
 * fresh and good-to-go lead band. A blank price does not count yet.
 * Anyone outside the sales mandate is left counting, as before.
 * With no usable lead budget in the employee's areas, every priced row counts.
 */
export async function decideOwnerQuota(input: {
  employeeId: string;
  price: unknown;
}): Promise<OwnerQuotaDecision> {
  const employeeId = input.employeeId.trim();
  if (!employeeId) return COUNTS;

  const employee = await Employees.findById(employeeId)
    .select("role allotedArea")
    .lean<{ role?: string; allotedArea?: unknown } | null>();
  if (!employee || !isSalesMandateRole(String(employee.role ?? ""))) return COUNTS;

  if (ownerPriceIsBlank(input.price)) return WAITING_FOR_PRICE;

  const leads = await Query.find(assignedLeadBudgetQuery(employee.allotedArea))
    .select("minBudget maxBudget")
    .lean<Array<{ minBudget?: unknown; maxBudget?: unknown }>>();
  const band = budgetBandFromLeads(leads);
  if (!band) return COUNTS;

  if (ownerPriceFitsBand(input.price, band)) return COUNTS;
  return { quotaRelevant: false, notice: irrelevantOwnerNotice() };
}
