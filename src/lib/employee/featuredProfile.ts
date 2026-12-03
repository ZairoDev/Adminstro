export const FEATURED_DESCRIPTION_MIN = 15;
export const FEATURED_DESCRIPTION_MAX = 100;

export const FEATURED_PUBLIC_FIELDS = [
  "name",
  "position",
  "department",
  "description",
] as const;

export type FeaturedPublicField = (typeof FEATURED_PUBLIC_FIELDS)[number];

export type FeaturedProfileValues = Record<FeaturedPublicField, string>;

export type FeaturedProfileSource = {
  name?: string | null;
  jobTitle?: string | null;
  department?: string | null;
  description?: string | null;
};

export function toFeaturedProfileValues(
  source: FeaturedProfileSource,
): FeaturedProfileValues {
  return {
    name: source.name?.trim() ?? "",
    position: source.jobTitle?.trim() ?? "",
    department: source.department?.trim() ?? "",
    description: source.description?.trim() ?? "",
  };
}

export function featuredDescriptionError(value: string): string | null {
  const length = value.trim().length;
  if (length < FEATURED_DESCRIPTION_MIN) {
    return `Write at least ${FEATURED_DESCRIPTION_MIN} characters.`;
  }
  if (length > FEATURED_DESCRIPTION_MAX) {
    return `Keep it under ${FEATURED_DESCRIPTION_MAX} characters.`;
  }
  return null;
}

export function missingFeaturedFields(
  source: FeaturedProfileSource,
): FeaturedPublicField[] {
  const values = toFeaturedProfileValues(source);
  return FEATURED_PUBLIC_FIELDS.filter((field) => {
    if (field === "description") {
      return featuredDescriptionError(values.description) !== null;
    }
    return values[field].length === 0;
  });
}
