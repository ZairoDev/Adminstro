import type { Candidate } from "@/app/dashboard/candidatePortal/[id]/types";

type OfficeSource = {
  officeAddressId?: Candidate["officeAddressId"];
};

type PopulatedOffice = {
  _id: string;
  name: string;
  city: string;
  formattedAddress?: string;
};

function getPopulatedOffice(candidate: OfficeSource): PopulatedOffice | null {
  const office = candidate.officeAddressId;
  if (office && typeof office === "object" && "_id" in office) {
    return office as PopulatedOffice;
  }
  return null;
}

/** City of the office HR assigned. Empty when that office is not on the candidate. */
export function getCandidateOfficeCity(candidate: OfficeSource): string {
  return getPopulatedOffice(candidate)?.city || "";
}

/** Full address of the office HR assigned. Empty when that office is not on the candidate. */
export function getCandidateOfficePostingLocation(candidate: OfficeSource): string {
  const office = getPopulatedOffice(candidate);
  return office?.formattedAddress || office?.city || "";
}
