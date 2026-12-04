import {
  OWNER_BUDGET_ALLOWANCE,
  budgetBandFromLeads,
  firstPriceOutsideBand,
  irrelevantOwnerNotice,
  ownerPriceFitsBand,
  ownerPriceIsBlank,
  ownerPricePoints,
} from "@/lib/owner-sheet/quota-relevance";

describe("owner quota relevance", () => {
  const band = budgetBandFromLeads([
    { minBudget: 100, maxBudget: 400 },
    { minBudget: 300, maxBudget: 500 },
  ]);

  it("builds the band from the lowest minimum and the highest maximum plus 150", () => {
    expect(band).toEqual({
      leadMin: 100,
      leadMax: 500,
      ceiling: 500 + OWNER_BUDGET_ALLOWANCE,
    });
  });

  it("accepts a price inside the lead range and up to 150 above the top", () => {
    expect(ownerPriceFitsBand(100, band!)).toBe(true);
    expect(ownerPriceFitsBand("650", band!)).toBe(true);
    expect(ownerPriceFitsBand("€1,500", band!)).toBe(false);
    expect(ownerPriceFitsBand(99, band!)).toBe(false);
    expect(ownerPriceFitsBand("", band!)).toBeNull();
  });

  it("reads a European thousands price as euros", () => {
    expect(ownerPricePoints("1.500")).toEqual([1500]);
    expect(firstPriceOutsideBand("1.500", band!)).toBe(1500);
  });

  it("tells the employee the owner is not relevant, with no amounts", () => {
    const notice = irrelevantOwnerNotice();
    expect(notice.description).toBe(
      "It looks like the owner you just added is not relevant to your assigned leads.",
    );
    expect(notice.description).not.toMatch(/[€\d]{2,}|budget|price|range/i);
  });

  it("treats an empty or non-numeric price as blank", () => {
    expect(ownerPriceIsBlank("")).toBe(true);
    expect(ownerPriceIsBlank("n/a")).toBe(true);
    expect(ownerPriceIsBlank("450")).toBe(false);
  });

  it("returns no band when no lead has a usable budget", () => {
    expect(budgetBandFromLeads([{ minBudget: 800, maxBudget: 100 }])).toBeNull();
    expect(budgetBandFromLeads([])).toBeNull();
  });
});
