import {
  BOOKING_WINDOW_WORKING_DAYS,
  BOOSTS_PER_DAY,
  LEADS_PER_DAY,
  LATE_DAYS_THRESHOLD,
  OWNERS_PER_DAY,
  VISITS_PER_DAY,
  closedMandateWindow,
  complianceCopy,
  complianceDedupeKey,
  complianceLetter,
  dailyMandateShort,
  gapSummary,
  mandateSeverity,
  formatComplianceDate,
  isExpectedWorkingDay,
  isLeadMandateRole,
  isSalesMandateRole,
  lateBreach,
  pastShiftCutoff,
} from "@/modules/compliance-alerts/rules";

describe("compliance mandate roles", () => {
  it("checks individual sales roles and lead generation, not team leads", () => {
    expect(isSalesMandateRole("Sales")).toBe(true);
    expect(isSalesMandateRole("sales-intern")).toBe(true);
    expect(isSalesMandateRole("Sales-Onboarding")).toBe(true);
    expect(isSalesMandateRole("Sales-TeamLead")).toBe(false);
    expect(isSalesMandateRole("hSale")).toBe(false);
    expect(isLeadMandateRole("LeadGen")).toBe(true);
    expect(isLeadMandateRole("LeadGen-TeamLead")).toBe(false);
  });
});

describe("daily compliance mandates", () => {
  it("does not alert when the daily count meets the mandate", () => {
    expect(dailyMandateShort(OWNERS_PER_DAY, OWNERS_PER_DAY)).toBe(false);
    expect(dailyMandateShort(BOOSTS_PER_DAY, BOOSTS_PER_DAY)).toBe(false);
    expect(dailyMandateShort(VISITS_PER_DAY, VISITS_PER_DAY)).toBe(false);
    expect(dailyMandateShort(LEADS_PER_DAY, LEADS_PER_DAY)).toBe(false);
  });

  it("alerts when the daily count is short", () => {
    expect(dailyMandateShort(OWNERS_PER_DAY - 1, OWNERS_PER_DAY)).toBe(true);
    expect(dailyMandateShort(BOOSTS_PER_DAY - 1, BOOSTS_PER_DAY)).toBe(true);
    expect(dailyMandateShort(0, VISITS_PER_DAY)).toBe(true);
    expect(dailyMandateShort(9, LEADS_PER_DAY)).toBe(true);
  });
});

describe("expected working days", () => {
  const base = {
    date: "2026-11-30",
    holiday: false,
    weeklyOff: false,
    onApprovedLeave: false,
    joiningDate: "2026-01-01",
    exitDate: null,
  };

  it("skips weekly offs, holidays, approved leave, and days outside employment", () => {
    expect(isExpectedWorkingDay(base)).toBe(true);
    expect(isExpectedWorkingDay({ ...base, weeklyOff: true })).toBe(false);
    expect(isExpectedWorkingDay({ ...base, holiday: true })).toBe(false);
    expect(isExpectedWorkingDay({ ...base, onApprovedLeave: true })).toBe(false);
    expect(isExpectedWorkingDay({ ...base, joiningDate: "2026-12-01" })).toBe(false);
    expect(isExpectedWorkingDay({ ...base, exitDate: "2026-11-29" })).toBe(false);
  });

  it("waits until the shift cutoff has passed", () => {
    const cutoff = new Date("2026-11-30T19:00:00+05:30");
    expect(pastShiftCutoff(new Date("2026-11-30T18:59:00+05:30"), cutoff)).toBe(false);
    expect(pastShiftCutoff(new Date("2026-11-30T19:00:00+05:30"), cutoff)).toBe(true);
  });
});

describe("booking windows", () => {
  const expected = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-09"];

  it("closes one window every three expected working days", () => {
    expect(
      closedMandateWindow({
        anchor: "2026-11-02",
        expectedDates: expected,
        closingDate: "2026-11-04",
        size: BOOKING_WINDOW_WORKING_DAYS,
      }),
    ).toEqual({ periodStart: "2026-11-02", periodEnd: "2026-11-04" });
    expect(
      closedMandateWindow({
        anchor: "2026-11-02",
        expectedDates: expected,
        closingDate: "2026-11-05",
        size: BOOKING_WINDOW_WORKING_DAYS,
      }),
    ).toBeNull();
    expect(
      closedMandateWindow({
        anchor: "2026-11-02",
        expectedDates: expected,
        closingDate: "2026-11-09",
        size: BOOKING_WINDOW_WORKING_DAYS,
      }),
    ).toEqual({ periodStart: "2026-11-05", periodEnd: "2026-11-09" });
  });

  it("shifts the window when a day in the middle is not expected", () => {
    const withLeave = ["2026-11-02", "2026-11-03", "2026-11-05", "2026-11-06"];
    expect(
      closedMandateWindow({
        anchor: "2026-11-02",
        expectedDates: withLeave,
        closingDate: "2026-11-04",
        size: BOOKING_WINDOW_WORKING_DAYS,
      }),
    ).toBeNull();
    expect(
      closedMandateWindow({
        anchor: "2026-11-02",
        expectedDates: withLeave,
        closingDate: "2026-11-05",
        size: BOOKING_WINDOW_WORKING_DAYS,
      }),
    ).toEqual({ periodStart: "2026-11-02", periodEnd: "2026-11-05" });
  });
});

describe("late attendance", () => {
  const windowDates = [
    "2026-11-20",
    "2026-11-21",
    "2026-11-23",
    "2026-11-24",
    "2026-11-25",
    "2026-11-26",
    "2026-11-27",
  ];

  it("alerts only at three or more late days in the window", () => {
    const two = lateBreach({
      windowDates,
      lateDates: new Set(["2026-11-20", "2026-11-24"]),
      threshold: LATE_DAYS_THRESHOLD,
    });
    expect(two.short).toBe(false);

    const three = lateBreach({
      windowDates,
      lateDates: new Set(["2026-11-20", "2026-11-24", "2026-11-27"]),
      threshold: LATE_DAYS_THRESHOLD,
    });
    expect(three).toMatchObject({ short: true, actual: 3, latestLateDate: "2026-11-27" });
  });

  it("keeps the same email key until a newer late day is added", () => {
    const first = complianceDedupeKey({
      kind: "late",
      employeeId: "emp-1",
      periodStart: windowDates[0] ?? "",
      periodEnd: "2026-11-27",
      lateDate: "2026-11-27",
    });
    const repeat = complianceDedupeKey({
      kind: "late",
      employeeId: "emp-1",
      periodStart: "2026-11-21",
      periodEnd: "2026-11-28",
      lateDate: "2026-11-27",
    });
    const nextLate = complianceDedupeKey({
      kind: "late",
      employeeId: "emp-1",
      periodStart: "2026-11-21",
      periodEnd: "2026-11-30",
      lateDate: "2026-11-30",
    });
    expect(first).toBe(repeat);
    expect(nextLate).not.toBe(first);
  });
});

describe("mandate severity", () => {
  it("ranks a complete miss above a partial miss, and a near miss as close", () => {
    const missedVisits = mandateSeverity({ kind: "visits", actual: 0, required: VISITS_PER_DAY });
    const partialOwners = mandateSeverity({ kind: "owners", actual: 2, required: OWNERS_PER_DAY });
    const nearOwners = mandateSeverity({ kind: "owners", actual: 4, required: OWNERS_PER_DAY });

    expect(missedVisits.band).toBe("red");
    expect(partialOwners.band).toBe("yellow");
    expect(nearOwners.band).toBe("green");
    expect(missedVisits.score).toBeGreaterThan(partialOwners.score);
    expect(partialOwners.score).toBeGreaterThan(nearOwners.score);
    expect(gapSummary({ kind: "owners", actual: 2, required: 5 })).toContain("owner target");
  });

  it("treats a late streak that only just crosses the line as milder than a longer one", () => {
    const justOver = mandateSeverity({ kind: "late", actual: 3, required: LATE_DAYS_THRESHOLD });
    const longer = mandateSeverity({ kind: "late", actual: 6, required: LATE_DAYS_THRESHOLD });
    expect(justOver.band).toBe("green");
    expect(longer.band).toBe("red");
    expect(longer.score).toBeGreaterThan(justOver.score);
    expect(gapSummary({ kind: "late", actual: 3, required: 3 })).toContain("Frequently late");
  });
});

describe("compliance email copy", () => {
  it("states the recorded count and asks for the record to be updated", () => {
    expect(formatComplianceDate("2026-11-30")).toBe("30 November 2026");
    const copy = complianceCopy({
      kind: "owners",
      periodStart: "2026-11-30",
      periodEnd: "2026-11-30",
      required: OWNERS_PER_DAY,
      actual: 2,
    });
    expect(copy.title).toBe("Record update required: owner entries for 30 November 2026");
    expect(copy.message).toContain("2 of the 5");
    expect(copy.message).toContain("update the record");
    const letter = complianceLetter("Asha Rao", copy.message);
    expect(letter.startsWith("Dear Asha Rao,")).toBe(true);
    expect(letter.endsWith("Regards,\nAdminstro")).toBe(true);
  });

  it("says how many added owners do not match the leads, without any amounts", () => {
    const copy = complianceCopy({
      kind: "owners",
      periodStart: "2026-12-03",
      periodEnd: "2026-12-03",
      required: OWNERS_PER_DAY,
      actual: 2,
      notRelevant: 3,
    });
    expect(copy.message).toBe(
      "You added 5 owner-sheet properties on 3 December 2026. 3 of them do not match your fresh or good-to-go leads, so only 2 count toward the daily target of 5. The target is not met. If matching properties are already on the sheet, update those records. If they are still pending, add them.",
    );
    expect(copy.message).not.toMatch(/€|budget|price|range/i);
    expect(
      gapSummary({ kind: "owners", actual: 2, required: 5, notRelevant: 3 }),
    ).toBe("Unable to meet the owner target, 2 of 5. 3 of the properties you added do not match your leads.");
  });

  it("asks for the missing property boosts", () => {
    const copy = complianceCopy({
      kind: "boosts",
      periodStart: "2026-12-03",
      periodEnd: "2026-12-03",
      required: BOOSTS_PER_DAY,
      actual: 1,
    });
    expect(copy.title).toBe("Record update required: property boosts for 3 December 2026");
    expect(copy.message).toContain("1 of the 3");
    expect(gapSummary({ kind: "boosts", actual: 1, required: BOOSTS_PER_DAY })).toBe(
      "Unable to meet the property boost target, 1 of 3",
    );
  });

  it("keeps the short owner copy when every added owner matches", () => {
    expect(gapSummary({ kind: "owners", actual: 2, required: 5, notRelevant: 0 })).toBe(
      "Unable to meet the owner target, 2 of 5",
    );
  });
});
