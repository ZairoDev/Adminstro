export const SELF_DESCRIPTION_MIN = 15;
export const SELF_DESCRIPTION_MAX = 100;

export function normalizeSelfDescription(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function selfDescriptionError(value: string): string | null {
  if (value.length < SELF_DESCRIPTION_MIN) {
    return `Write at least ${SELF_DESCRIPTION_MIN} characters.`;
  }
  if (value.length > SELF_DESCRIPTION_MAX) {
    return `Keep it under ${SELF_DESCRIPTION_MAX} characters.`;
  }
  return null;
}
