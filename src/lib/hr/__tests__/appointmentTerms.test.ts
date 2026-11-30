import {
  appointmentHoursPhrase,
  formatProbationPeriod,
  placeOfPosting,
} from "@/lib/hr/appointmentTerms";

describe("appointment terms", () => {
  it("prints the probation HR chose, and six months when none was stored", () => {
    expect(formatProbationPeriod(3)).toBe("03 (three) months");
    expect(formatProbationPeriod(6)).toBe("06 (six) months");
    expect(formatProbationPeriod(null)).toBe("06 (six) months");
    expect(formatProbationPeriod(undefined)).toBe("06 (six) months");
  });

  it("prints the working hours HR entered", () => {
    expect(appointmentHoursPhrase("11:00 AM to 8:00 PM")).toBe("11:00 AM to 8:00 PM");
    expect(appointmentHoursPhrase("  ")).toBe("10:00 hrs ISD to 18:30 hrs ISD");
    expect(appointmentHoursPhrase(null)).toBe("10:00 hrs ISD to 18:30 hrs ISD");
  });

  it("prints the office address once, including the country", () => {
    expect(placeOfPosting("117/N/70, Kakadeo, Kanpur 208025")).toBe(
      "117/N/70, Kakadeo, Kanpur 208025, India",
    );
    expect(placeOfPosting("117/N/70, Kakadeo, Kanpur, India")).toBe(
      "117/N/70, Kakadeo, Kanpur, India",
    );
    expect(placeOfPosting("")).toBe("__________, India");
  });
});