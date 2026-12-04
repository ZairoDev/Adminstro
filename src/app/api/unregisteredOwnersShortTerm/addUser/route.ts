// import UnregisteredOwnersTable from "@/app/dashboard/unregistered-owner/unregisteredTable";
import { isValidOwnerPropertyFloor } from "@/app/spreadsheet/constants/ownerSheetFields";
import { normalizeOwnerPhoneInput } from "@/app/spreadsheet/utils/ownerPhoneNormalize";
import { unregisteredOwnerShortTerm } from "@/models/unregisteredOwnerShortTerm";
import {
  hasGeocodableFields,
  scheduleShortTermLocationGeoSync,
} from "@/services/unregistered-owner-geocode";
import { isLocationExempt } from "@/util/apiSecurity";
import { getDataFromToken } from "@/util/getDataFromToken";
import { enforceOwnerSheetRentalTypeAccess } from "@/lib/enforceEmployeeRentalType";
import { collaboratorOwnerWriteForbidden } from "@/util/collaboratorOwnerAccess";
import { ownerAddedByFromToken } from "@/lib/owner-sheet/added-by";
import { decideOwnerQuota } from "@/lib/owner-sheet/judge-owner-quota";
import {
  normalizeOwnerSheetCityName,
  resolveDefaultOwnerRowLocation,
} from "@/util/ownerSheetLocationFilter";
import { notifyAdvertPendingOwner } from "@/services/advert-owner-listing-notify";
import { NextRequest, NextResponse } from "next/server";

function normalizePropertyFloorInput(raw: unknown): string {
  const s = String(raw ?? "").trim();
  return isValidOwnerPropertyFloor(s) ? s : "";
}

export async function POST(req: NextRequest) {
  try {
    let token: {
      id?: unknown;
      name?: unknown;
      email?: unknown;
      role?: string;
      allotedArea?: unknown;
    };
    try {
      token = (await getDataFromToken(req)) as {
        id?: unknown;
        name?: unknown;
        email?: unknown;
        role?: string;
        allotedArea?: unknown;
      };
    } catch (err: unknown) {
      const authErr = err as { status?: number; code?: string };
      const status = authErr?.status ?? 401;
      const code = authErr?.code ?? "AUTH_FAILED";
      return NextResponse.json(
        { success: false, code, message: "Unauthorized" },
        { status },
      );
    }

    const denied = await enforceOwnerSheetRentalTypeAccess(token, "short-term");
    if (denied) return denied;
    const collaboratorDenied = collaboratorOwnerWriteForbidden(token.role);
    if (collaboratorDenied) return collaboratorDenied;

    const body = await req.json();
    const role = token.role ?? "";

    const requestedLocation = String(body.location ?? "").trim();
    const hasExplicitLocation =
      requestedLocation.length > 0 &&
      requestedLocation.toLowerCase() !== "unknown";

    let location = resolveDefaultOwnerRowLocation({
      role,
      tokenAllotedArea: token.allotedArea,
      filterPlace: hasExplicitLocation ? [requestedLocation] : [],
    });

    // Restricted user explicitly requested a city outside their allocation:
    // resolveDefaultOwnerRowLocation already snapped it back to an allowed city.
    // For exempt roles, honor the explicit value as-is.
    if (hasExplicitLocation && isLocationExempt(role)) {
      location = requestedLocation;
    }

    location = normalizeOwnerSheetCityName(location);

    if (!location) {
      return NextResponse.json(
        {
          success: false,
          message:
            "No allotted location on your account. Ask an admin to assign cities before adding rows.",
        },
        { status: 400 },
      );
    }

    const ownerFields = {
      address: body.address as string | undefined,
      location,
      area: body.area as string | undefined,
    };

    const quota = await decideOwnerQuota({
      employeeId: String(token.id ?? ""),
      price: body.price,
    });

    const data = await unregisteredOwnerShortTerm.create({
      name: body.name,
      phoneNumber: normalizeOwnerPhoneInput(String(body.phoneNumber ?? "")),
      email: String(body.email ?? "").trim(),
      advertListingStatus: "pending",
      location,
      price: body.price,
      interiorStatus: body.interiorStatus,
      propertyType: body.propertyType,
      link: body.link,
      area: body.area,
      referenceLink: body.referenceLink,
      address: body.address,
      remarks: body.remarks,
      geoAddressVerified:
        body.geoAddressVerified === "Verified" ? "Verified" : "None",
      propertyFloor: normalizePropertyFloorInput(body.propertyFloor),
      quotaRelevant: quota.quotaRelevant,
      ...ownerAddedByFromToken(token),
    });

    if (hasGeocodableFields(ownerFields)) {
      scheduleShortTermLocationGeoSync(data._id, ownerFields);
    }

    void notifyAdvertPendingOwner(
      {
        ownerSheetId: String(data._id),
        name: data.name,
        location: data.location,
        phoneNumber: data.phoneNumber,
        createdAt: data.createdAt,
      },
      String((token as { id?: string }).id ?? ""),
    ).catch((err) => console.error("notifyAdvertPendingOwner failed:", err));

    return NextResponse.json({ data }, { status: 200 });
  } catch (err) {
    console.log(err);
    return NextResponse.json({ error: err }, { status: 500 });
  }
}
