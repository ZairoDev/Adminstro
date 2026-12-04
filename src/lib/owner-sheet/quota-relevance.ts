/** Euros allowed above the highest fresh or good-to-go lead budget. */
export const OWNER_BUDGET_ALLOWANCE = 150;

export type LeadBudgetInput = {
  minBudget?: unknown;
  maxBudget?: unknown;
};

export type OwnerBudgetBand = {
  leadMin: number;
  leadMax: number;
  ceiling: number;
};

/** Turn a European thousands group such as 1.500 into 1500. Leave 2.5 alone. */
function expandEuroThousands(raw: string): string {
  return raw.replace(/\b(\d{1,3}(?:\.\d{3})+)\b/g, (token) => token.replace(/\./g, ""));
}

export function ownerPricePoints(price: unknown): number[] {
  if (price === null || price === undefined) return [];
  const raw = expandEuroThousands(String(price).trim());
  if (!raw) return [];

  const tokenRegex = /(\d[\d,]*(?:\.\d+)?)\s*([kKmM])?/g;
  const extracted: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(raw)) !== null) {
    const numericPart = Number(match[1].replace(/,/g, ""));
    if (!Number.isFinite(numericPart)) continue;
    const suffix = match[2]?.toLowerCase();
    const multiplier = suffix === "k" ? 1_000 : suffix === "m" ? 1_000_000 : 1;
    extracted.push(numericPart * multiplier);
  }
  return extracted;
}

/**
 * Lowest minimum and highest maximum across usable lead budgets.
 * The ceiling is the highest maximum plus the allowance.
 */
export function budgetBandFromLeads(leads: LeadBudgetInput[]): OwnerBudgetBand | null {
  let leadMin = Infinity;
  let leadMax = -Infinity;
  for (const lead of leads) {
    const min = Number(lead.minBudget);
    const max = Number(lead.maxBudget);
    if (!Number.isFinite(min) || !Number.isFinite(max)) continue;
    if (min < 0 || max < min) continue;
    if (min < leadMin) leadMin = min;
    if (max > leadMax) leadMax = max;
  }
  if (!Number.isFinite(leadMin) || leadMax < 0) return null;
  return {
    leadMin,
    leadMax,
    ceiling: leadMax + OWNER_BUDGET_ALLOWANCE,
  };
}

/** True when every price sits in the band. Null when the cell has no number yet. */
export function ownerPriceFitsBand(price: unknown, band: OwnerBudgetBand): boolean | null {
  const points = ownerPricePoints(price);
  if (points.length === 0) return null;
  return points.every((point) => point >= band.leadMin && point <= band.ceiling);
}

export function firstPriceOutsideBand(price: unknown, band: OwnerBudgetBand): number | null {
  const points = ownerPricePoints(price);
  return points.find((point) => point < band.leadMin || point > band.ceiling) ?? null;
}

/** True when the cell holds no usable number, so there is nothing to judge. */
export function ownerPriceIsBlank(price: unknown): boolean {
  return ownerPricePoints(price).length === 0;
}

export type IrrelevantOwnerNotice = { description: string };

/** Shown after a priced row is saved outside the lead band. It carries no amounts. */
export function irrelevantOwnerNotice(): IrrelevantOwnerNotice {
  return {
    description:
      "It looks like the owner you just added is not relevant to your assigned leads.",
  };
}
