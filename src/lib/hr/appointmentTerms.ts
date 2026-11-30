/** Wording printed in the appointment and onboarding documents. Missing values keep the previous six-month letter. */
export function formatProbationPeriod(months: number | null | undefined): string {
  return months === 3 ? "03 (three) months" : "06 (six) months";
}

/** Hours phrase for “from …”. Uses what HR entered, otherwise the previous office default. */
export function appointmentHoursPhrase(workingHours: string | null | undefined): string {
  const trimmed = workingHours?.trim();
  if (trimmed) return trimmed;
  return "10:00 hrs ISD to 18:30 hrs ISD";
}

/** Full office address for “place of posting”, without repeating the country. */
export function placeOfPosting(address: string | null | undefined): string {
  const trimmed = (address ?? "").trim().replace(/,\s*$/, "");
  if (!trimmed) return "__________, India";
  if (/india$/i.test(trimmed)) return trimmed;
  return `${trimmed}, India`;
}
