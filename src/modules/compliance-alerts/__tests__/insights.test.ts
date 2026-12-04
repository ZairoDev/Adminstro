import { OWNERS_PER_DAY } from "@/modules/compliance-alerts/rules";
import {
  assessManagedEmployee,
  dueWorkingDates,
  type MandateDayActivity,
} from "@/modules/compliance-alerts/insights";

const EXPECTED = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-09"];

function day(date: string, patch: Partial<MandateDayActivity> = {}): MandateDayActivity {
  return {
    date,
    owners: OWNERS_PER_DAY,
    ownersNotRelevant: 0,
    boosts: 3,
    visits: 2,
    bookings: 0,
    leads: 0,
    late: false,
    ...patch,
  };
}

function pacedSales(patches: Partial<MandateDayActivity>[] = []): MandateDayActivity[] {
  const byDate = new Map(patches.filter((patch) => patch.date).map((patch) => [patch.date as string, patch]));
  return EXPECTED.map((date) => day(date, byDate.get(date)));
}

function assessSales(days: MandateDayActivity[], dueDates = EXPECTED) {
  return assessManagedEmployee({
    id: "emp-1",
    name: "Asha Rao",
    designation: "Business Development Executive",
    role: "Sales",
    expectedDates: EXPECTED,
    dueDates,
    anchor: EXPECTED[0] ?? "2026-11-02",
    days,
  });
}

describe("managed employee insights", () => {
  it("keeps a direct report on track when the month pace meets every assigned target", () => {
    const days = pacedSales([
      { date: "2026-11-04", bookings: 1 },
      { date: "2026-11-09", bookings: 1 },
    ]);
    const insight = assessSales(days);
    expect(insight.status).toBe("on_track");
    expect(insight.designation).toBe("Business Development Executive");
    expect(insight.observation).toBe("On track. Assigned targets match the expected pace.");
    expect(insight.targets.filter((target) => target.open)).toHaveLength(0);
    expect(insight.targets.map((target) => target.kind)).toEqual([
      "owners",
      "boosts",
      "visits",
      "booking",
      "late",
    ]);
  });

  it("collapses repeated daily misses into one insight", () => {
    const days = pacedSales(EXPECTED.map((date) => ({ date, owners: 0 })));
    const insight = assessSales(days);
    const owners = insight.targets.find((target) => target.kind === "owners");
    expect(owners?.open).toBe(true);
    expect(owners?.actual).toBe(0);
    expect(owners?.expected).toBe(OWNERS_PER_DAY * EXPECTED.length);
    expect(insight.observation.match(/Owner entries/g)).toHaveLength(1);
    expect(insight.observation).not.toMatch(/Dear|If you have already achieved/);
    expect(insight).not.toHaveProperty("message");
  });

  it("resolves a target once later days bring the pace back to expected", () => {
    const days = pacedSales([
      { date: "2026-11-02", owners: 0 },
      { date: "2026-11-03", owners: 0 },
      { date: "2026-11-04", owners: 10, bookings: 1 },
      { date: "2026-11-05", owners: 10 },
      { date: "2026-11-06", owners: 10 },
      { date: "2026-11-09", bookings: 1 },
    ]);
    const insight = assessSales(days);
    expect(insight.targets.find((target) => target.kind === "owners")?.open).toBe(false);
    expect(insight.targets.find((target) => target.kind === "booking")?.open).toBe(false);
    expect(insight.status).toBe("on_track");
  });

  it("treats a partial miss as needs attention and a wide miss as at risk", () => {
    const partial = pacedSales([
      { date: "2026-11-04", bookings: 1 },
      { date: "2026-11-09", bookings: 1, owners: 0 },
    ]);
    expect(assessSales(partial).status).toBe("needs_attention");

    const wide = pacedSales(EXPECTED.map((date) => ({ date, owners: 0, bookings: date.endsWith("04") || date.endsWith("09") ? 1 : 0 })));
    expect(assessSales(wide).status).toBe("at_risk");
  });

  it("mentions unmatched owner entries once, inside the consolidated observation", () => {
    const days = pacedSales([{ date: "2026-11-02", owners: 0, ownersNotRelevant: 4 }]);
    const insight = assessSales(days);
    expect(insight.observation).toContain("4 added properties do not match their leads");
    expect(insight.targets.find((target) => target.kind === "owners")?.note).toContain("4 added");
  });

  it("drops a late-arrival insight after the trailing window recovers", () => {
    const dates = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13"];
    const due = dates.slice(-3);
    const days = dates.map((date) => day(date, { late: date <= "2026-11-04" }));
    const insight = assessManagedEmployee({
      id: "emp-2",
      name: "Nila Sen",
      designation: "Executive",
      role: "HR",
      expectedDates: dates,
      dueDates: due,
      anchor: dates[0] ?? "2026-11-02",
      days,
    });
    expect(insight.targets.map((target) => target.kind)).toEqual(["late"]);
    expect(insight.targets[0]?.open).toBe(false);
    expect(insight.status).toBe("on_track");
  });

  it("marks repeated late arrivals in the current window as at risk", () => {
    const dates = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-09", "2026-11-10"];
    const days = dates.map((date, index) => day(date, { late: index >= 2 }));
    const insight = assessManagedEmployee({
      id: "emp-3",
      name: "Ravi Das",
      designation: "Executive",
      role: "HR",
      expectedDates: dates,
      dueDates: dates,
      anchor: dates[0] ?? "2026-11-02",
      days,
    });
    expect(insight.targets[0]?.actual).toBe(5);
    expect(insight.status).toBe("at_risk");
    expect(insight.observation).toContain("Arrive by the scheduled shift start");
  });

  it("assigns lead generation targets without sales targets", () => {
    const insight = assessManagedEmployee({
      id: "emp-4",
      name: "Meera Iyer",
      designation: "Lead Executive",
      role: "LeadGen",
      expectedDates: ["2026-11-02"],
      dueDates: ["2026-11-02"],
      anchor: "2026-11-02",
      days: [day("2026-11-02", { leads: 10 })],
    });
    expect(insight.targets.map((target) => target.kind)).toEqual(["leads", "late"]);
    expect(insight.status).toBe("on_track");
  });

  it("counts a working day as due only after it has closed", () => {
    expect(
      dueWorkingDates({
        expectedDates: EXPECTED,
        monthStart: "2026-11-01",
        monthEnd: "2026-11-30",
        today: "2026-11-04",
        todayClosed: false,
      }),
    ).toEqual(["2026-11-02", "2026-11-03"]);
    expect(
      dueWorkingDates({
        expectedDates: EXPECTED,
        monthStart: "2026-11-01",
        monthEnd: "2026-11-30",
        today: "2026-11-04",
        todayClosed: true,
      }),
    ).toEqual(["2026-11-02", "2026-11-03", "2026-11-04"]);
  });

  it("says nothing is due before the first closed working day", () => {
    const insight = assessSales(pacedSales(), []);
    expect(insight.status).toBe("on_track");
    expect(insight.workingDays).toBe(0);
    expect(insight.observation).toBe("No target is due yet.");
  });
});
