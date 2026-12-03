import {
  FEATURED_DESCRIPTION_MAX,
  FEATURED_DESCRIPTION_MIN,
  featuredDescriptionError,
  missingFeaturedFields,
} from "@/lib/employee/featuredProfile";

const complete = {
  name: "Asha Rao",
  jobTitle: "Guide",
  department: "Sales",
  description: "Leads guest visits across the north region.",
};

describe("featured profile description", () => {
  it("accepts a short description from 15 to 100 characters", () => {
    expect(featuredDescriptionError("a".repeat(FEATURED_DESCRIPTION_MIN))).toBeNull();
    expect(featuredDescriptionError("a".repeat(FEATURED_DESCRIPTION_MAX))).toBeNull();
    expect(missingFeaturedFields(complete)).toEqual([]);
  });

  it("asks for the description when it is under 15 or over 100 characters", () => {
    expect(featuredDescriptionError("too short")).toBe(
      `Write at least ${FEATURED_DESCRIPTION_MIN} characters.`,
    );
    expect(featuredDescriptionError("a".repeat(FEATURED_DESCRIPTION_MAX + 1))).toBe(
      `Keep it under ${FEATURED_DESCRIPTION_MAX} characters.`,
    );
    expect(missingFeaturedFields({ ...complete, description: "short" })).toEqual([
      "description",
    ]);
    expect(
      missingFeaturedFields({
        ...complete,
        description: "a".repeat(FEATURED_DESCRIPTION_MAX + 1),
      }),
    ).toEqual(["description"]);
  });
});
