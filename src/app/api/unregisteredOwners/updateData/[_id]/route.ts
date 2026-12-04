import { isValidOwnerPropertyFloor } from "@/app/spreadsheet/constants/ownerSheetFields";
import { normalizeOwnerPhoneInput } from "@/app/spreadsheet/utils/ownerPhoneNormalize";
import { unregisteredOwner } from "@/models/unregisteredOwner";
import { Properties } from "@/models/property";
import {
  isGeoTriggerField,
  isValidLocationGeo,
  resolveLocationGeoAfterSync,
  syncLocationGeoForOwner,
  type LocationGeoPoint,
} from "@/services/unregistered-owner-geocode";
import { getDataFromToken } from "@/util/getDataFromToken";
import { enforceOwnerSheetRentalTypeAccess } from "@/lib/enforceEmployeeRentalType";
import { normalizeOwnerSheetCityName } from "@/util/ownerSheetLocationFilter";
import { isProtectedOwnerSheetField } from "@/lib/owner-sheet/added-by";
import { decideOwnerQuota } from "@/lib/owner-sheet/judge-owner-quota";
import type { IrrelevantOwnerNotice } from "@/lib/owner-sheet/quota-relevance";
import { collaboratorOwnerWriteForbidden } from "@/util/collaboratorOwnerAccess";
import { NextRequest, NextResponse } from "next/server";

export async function PUT(
  req: NextRequest,
  { params }: { params: { _id: string } },
) {
  try {
    let token: Awaited<ReturnType<typeof getDataFromToken>>;
    try {
      token = await getDataFromToken(req);
    } catch (err: unknown) {
      const authErr = err as { status?: number; code?: string };
      const status = authErr?.status ?? 401;
      const code = authErr?.code ?? "AUTH_FAILED";
      return NextResponse.json(
        { success: false, code, message: "Unauthorized" },
        { status },
      );
    }

    const denied = await enforceOwnerSheetRentalTypeAccess(token, "long-term");
    if (denied) return denied;
    const collaboratorDenied = collaboratorOwnerWriteForbidden(token.role);
    if (collaboratorDenied) return collaboratorDenied;

    const body = await req.json();
    const { field, value, unavailableUntil } = body as {
      field: string;
      value: unknown;
      unavailableUntil?: string;
    };

    const data = await unregisteredOwner.findById(params._id);
    if (!data) {
      return NextResponse.json({ message: "Data not found" }, { status: 404 });
    }

    if (isProtectedOwnerSheetField(field)) {
      return NextResponse.json(
        { message: "This field cannot be updated" },
        { status: 400 },
      );
    }

    if (field === "phoneNumber") {
      data.phoneNumber = normalizeOwnerPhoneInput(String(value ?? ""));
    } else if (field === "imageUrls" && Array.isArray(value)) {
      data.imageUrls = [...data.imageUrls, ...value];
    } else if (field === "geoAddressVerified") {
      data.geoAddressVerified = value === "Verified" ? "Verified" : "None";
    } else if (field === "propertyFloor") {
      const s = String(value ?? "").trim();
      data.propertyFloor = isValidOwnerPropertyFloor(s)
        ? s
        : (data.propertyFloor ?? "");
    } else if (field === "location") {
      data.location = normalizeOwnerSheetCityName(String(value ?? ""));
    } else {
      (data as Record<string, unknown>)[field] = value;
    }

    if (field === "availability") {
      if (value === "Not Available") {
        if (!unavailableUntil) {
          return NextResponse.json(
            { message: "unavailableUntil is required for Not Available" },
            { status: 400 },
          );
        }
        const parsedDate = new Date(unavailableUntil);
        if (Number.isNaN(parsedDate.getTime())) {
          return NextResponse.json(
            { message: "Invalid unavailableUntil date" },
            { status: 400 },
          );
        }
        parsedDate.setHours(23, 59, 59, 999);
        data.unavailableUntil = parsedDate;
      } else if (value === "Available") {
        data.unavailableUntil = null;
      }
    }

    let quotaNotice: IrrelevantOwnerNotice | null = null;
    if (field === "price") {
      const adderId = String(data.addedByEmployeeId ?? "");
      const quota = await decideOwnerQuota({ employeeId: adderId, price: data.price });
      data.quotaRelevant = quota.quotaRelevant;
      if (quota.notice && adderId && adderId === String(token.id ?? "")) {
        quotaNotice = quota.notice;
      }
    }

    await data.save();

    let locationGeo: LocationGeoPoint | null = isValidLocationGeo(
      data.locationGeo,
    )
      ? data.locationGeo
      : null;
    let geoSyncStatus: string | undefined;

    if (isGeoTriggerField(field)) {
      const existingGeo = locationGeo;
      const geoResult = await syncLocationGeoForOwner(data._id, {
        address: data.address,
        location: data.location,
        area: data.area,
      });
      geoSyncStatus = geoResult.status;
      locationGeo = resolveLocationGeoAfterSync(geoResult, existingGeo);
    }

    if (field === "availability" && data.VSID && data.VSID.trim() !== "") {
      await Properties.updateOne(
        { VSID: data.VSID },
        { $set: { availability: value } },
      );
    }

    return NextResponse.json(
      {
        message: "Data updated successfully",
        ...(geoSyncStatus !== undefined
          ? { locationGeo, geoSyncStatus }
          : {}),
        ...(quotaNotice ? { quotaNotice } : {}),
      },
      { status: 200 },
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: err }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { _id: string } },
) {
  const { _id } = params;
  try {
    const token = await getDataFromToken(req);
    const collaboratorDenied = collaboratorOwnerWriteForbidden(token.role);
    if (collaboratorDenied) return collaboratorDenied;
    await unregisteredOwner.findByIdAndDelete(_id);
    return NextResponse.json(
      { message: "Data deleted successfully" },
      { status: 200 },
    );
  } catch (err) {
    const error = err as { status?: number; code?: string };
    if (error?.status) {
      return NextResponse.json(
        { code: error.code || "AUTH_FAILED" },
        { status: error.status },
      );
    }
    console.log(err);
    return NextResponse.json({ error: err }, { status: 500 });
  }
}
