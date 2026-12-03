import { NextRequest, NextResponse } from "next/server";

import { connectDb } from "@/util/db";
import Employees from "@/models/employee";
import { getDataFromToken } from "@/util/getDataFromToken";
import { computePasswordExpiryDate } from "@/util/passwordExpiry";
import { normalizeAllotedArea } from "@/util/location";
import { normalizeEmployeeRentalType } from "@/util/employeeRentalTypeAccess";
import {
  asCandidateExitReason,
  clearCandidateExit,
  markCandidateExitedByEmployeeId,
} from "@/lib/candidate/markCandidateExited";
import {
  EmployeeSalaryError,
  parseGrossSalary,
  updateEmployeeGrossSalary,
} from "@/modules/finance/services/salary.service";
import { JobIdentityError, resolveJobIdentity } from "@/lib/departments/jobIdentity";
import {
  featuredDescriptionError,
  missingFeaturedFields,
} from "@/lib/employee/featuredProfile";
import { assertValidReportingManager } from "@/lib/employee/reportingManager";

connectDb();

interface RequestBody {
  _id: string;
  profilePic?: string;
  nationality?: string;
  name?: string;
  gender?: string;
  spokenLanguage?: string;
  isActive?: boolean;
  isfeatured?: boolean;
  phone?: string;
  address?: string;
  aadhar?: string;
  accountNo?: number;
  alias?: string;
  country?: string;
  experience?: string;
  ifsc?: string;
  role?: string;
  departmentId?: string | null;
  jobPositionId?: string | null;
  department?: string;
  jobTitle?: string;
  description?: string;
  organization?: string;
  assignedCountry?: string;
  rentalType?: string | null;
  allotedArea?: string[];
  salary?: number;
  empType?: string;
  duration?: string;
  dateOfJoining?: Date | string | null;
  isLocked?: boolean;
  lockReason?: "manual" | "pip" | null;
  inactiveReason?: string | null;
  inactiveDate?: Date | string | null;
  password?: string;
  passwordExpiresAt?: Date;
  /** null or "" clears; omit to leave unchanged */
  reportingManagerId?: string | null;
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  try {
    const data = await getDataFromToken(request);

    if (data.role != "SuperAdmin" && data.role != "HR") {
      return NextResponse.json(
        { error: "Unauthorized. Only SuperAdmin can edit employees." },
        { status: 403 }
      );
    }

    const body: RequestBody = await request.json();
    // console.log(body, "Body will print here");

    const { _id, ...updateFields } = body;
    if (!_id) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 }
      );
    }

    const updateData: Partial<RequestBody> = {};

    if (Object.keys(updateFields).includes("isActive")) {
      updateData.isActive = updateFields.isActive;
    }
    if (Object.keys(updateFields).includes("isfeatured")) {
      updateData.isfeatured = updateFields.isfeatured;
    }
    if (updateFields.profilePic)
      updateData.profilePic = updateFields.profilePic;
    if (updateFields.nationality)
      updateData.nationality = updateFields.nationality;
    if (typeof updateFields.name === "string" && updateFields.name.trim()) {
      updateData.name = updateFields.name.trim();
    }
    if (updateFields.gender) updateData.gender = updateFields.gender;
    if (updateFields.spokenLanguage)
      updateData.spokenLanguage = updateFields.spokenLanguage;
    if (updateFields.phone) updateData.phone = updateFields.phone;
    if (updateFields.address) updateData.address = updateFields.address;
    if (updateFields.aadhar) updateData.aadhar = updateFields.aadhar;
    if (updateFields.accountNo) updateData.accountNo = updateFields.accountNo;
    if (updateFields.alias) updateData.alias = updateFields.alias;
    if (updateFields.country) updateData.country = updateFields.country;
    if (updateFields.experience)
      updateData.experience = updateFields.experience;
    if (updateFields.ifsc) updateData.ifsc = updateFields.ifsc;
    if (updateFields.role) updateData.role = updateFields.role;

    const jobIdentityRequested =
      Object.prototype.hasOwnProperty.call(body, "departmentId") ||
      Object.prototype.hasOwnProperty.call(body, "jobPositionId");
    if (jobIdentityRequested) {
      try {
        const jobIdentity = await resolveJobIdentity(
          updateFields.departmentId,
          updateFields.jobPositionId,
        );
        updateData.departmentId = jobIdentity ? String(jobIdentity.departmentId) : null;
        updateData.jobPositionId = jobIdentity ? String(jobIdentity.jobPositionId) : null;
        updateData.department = jobIdentity?.department ?? "";
        updateData.jobTitle = jobIdentity?.jobTitle ?? "";
      } catch (error) {
        if (error instanceof JobIdentityError) {
          return NextResponse.json(
            { error: error.message },
            { status: error.status },
          );
        }
        throw error;
      }
    } else {
      if (typeof updateFields.department === "string") {
        updateData.department = updateFields.department.trim();
      }
      if (typeof updateFields.jobTitle === "string") {
        updateData.jobTitle = updateFields.jobTitle.trim();
      }
    }
    if (typeof updateFields.description === "string") {
      updateData.description = updateFields.description.trim();
    }
    // Ensure hSale always remains Holidaysera organization
    if (updateFields.role === "hSale") {
      updateData.organization = "Holidaysera";
    }
    if (updateFields.assignedCountry)
      updateData.assignedCountry = updateFields.assignedCountry;
    if (Object.keys(updateFields).includes("rentalType")) {
      updateData.rentalType = normalizeEmployeeRentalType(
        updateFields.rentalType,
      );
    }
    if (updateFields.allotedArea) {
      updateData.allotedArea = normalizeAllotedArea(updateFields.allotedArea);
    }
    if (updateFields.empType) updateData.empType = updateFields.empType;
    if (updateFields.duration) updateData.duration = updateFields.duration;
    if (Object.keys(updateFields).includes("dateOfJoining")) {
      const joining = updateFields.dateOfJoining;
      if (joining == null || joining === "") {
        updateData.dateOfJoining = null;
      } else {
        const parsed = new Date(joining);
        if (Number.isNaN(parsed.getTime())) {
          return NextResponse.json(
            { error: "dateOfJoining must be a valid date" },
            { status: 400 },
          );
        }
        updateData.dateOfJoining = parsed;
      }
    }
    if (Object.keys(updateFields).includes("isLocked")) {
      updateData.isLocked = updateFields.isLocked;
    }
    if (Object.keys(updateFields).includes("lockReason")) {
      updateData.lockReason = updateFields.lockReason;
    }
    if (Object.keys(updateFields).includes("inactiveReason")) {
      updateData.inactiveReason = updateFields.inactiveReason;
    }
    if (Object.keys(updateFields).includes("inactiveDate")) {
      if (updateFields.inactiveDate === null) {
        updateData.inactiveDate = null;
      } else if (typeof updateFields.inactiveDate === "string") {
        const parsed = new Date(updateFields.inactiveDate);
        updateData.inactiveDate = parsed;
      } else if (updateFields.inactiveDate instanceof Date) {
        updateData.inactiveDate = updateFields.inactiveDate;
      }
    }
    if (updateFields.password) {
      updateData.password = updateFields.password;
      updateData.passwordExpiresAt = computePasswordExpiryDate();
    }

    if (Object.prototype.hasOwnProperty.call(body, "reportingManagerId")) {
      const raw = updateFields.reportingManagerId;
      const nextManagerId =
        raw === null || raw === undefined || String(raw).trim() === ""
          ? null
          : String(raw).trim();
      const managerCheck = await assertValidReportingManager(_id, nextManagerId);
      if (!managerCheck.ok) {
        return NextResponse.json(
          { error: managerCheck.message },
          { status: managerCheck.status },
        );
      }
      (updateData as RequestBody).reportingManagerId = nextManagerId;
    }

    // The salary field on this form is the annual salary.
    const nextAnnualSalary = parseGrossSalary(updateFields.salary);
    if (nextAnnualSalary !== null) {
      try {
        await updateEmployeeGrossSalary({
          employeeId: _id,
          annualSalary: nextAnnualSalary,
          updatedById: typeof data.id === "string" ? data.id : undefined,
          updatedByName: typeof data.name === "string" ? data.name : undefined,
        });
      } catch (salaryError) {
        if (salaryError instanceof EmployeeSalaryError) {
          return NextResponse.json(
            { error: salaryError.message },
            { status: salaryError.status },
          );
        }
        throw salaryError;
      }
    }

    if (updateData.isfeatured === true) {
      const current = await Employees.findById(_id)
        .select("name jobTitle department description")
        .lean<{
          name?: string | null;
          jobTitle?: string | null;
          department?: string | null;
          description?: string | null;
        } | null>();
      if (!current) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
      const missingFields = missingFeaturedFields({
        name: updateData.name ?? current.name,
        jobTitle: updateData.jobTitle ?? current.jobTitle,
        department: updateData.department ?? current.department,
        description: updateData.description ?? current.description,
      });
      if (missingFields.length > 0) {
        const description =
          updateData.description ?? current.description ?? "";
        const descriptionError = missingFields.includes("description")
          ? featuredDescriptionError(description)
          : null;
        return NextResponse.json(
          {
            error:
              descriptionError && missingFields.length === 1
                ? descriptionError
                : "Fill name, position, department, and a 15–100 character description before featuring this employee.",
            missingFields,
          },
          { status: 400 },
        );
      }
    }

    const employeeUpdateFilter: Record<string, unknown> = { _id };
    if (updateFields.isLocked === false) {
      // The plain toggle may unlock the initial PIP lock while the plan is in
      // progress, but it must not bypass end-of-duration PIP resolution. Keep
      // the guard in the update predicate so a concurrent cron/status change
      // cannot race this request.
      const startOfToday = new Date();
      startOfToday.setUTCHours(0, 0, 0, 0);
      employeeUpdateFilter.pips = {
        $not: {
          $elemMatch: {
            status: "active",
            endDate: { $lt: startOfToday.toISOString().slice(0, 10) },
          },
        },
      };
    }

    const user = await Employees.findOneAndUpdate(
      employeeUpdateFilter,
      { $set: updateData },
      { new: true }
    ).select("-password");
    if (!user) {
      if (
        updateFields.isLocked === false &&
        await Employees.exists({ _id })
      ) {
        return NextResponse.json(
          {
            error:
              "Resolve the overdue PIP as Completed or Failed before unlocking this profile.",
          },
          { status: 409 },
        );
      }
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Reactivate guard:
    // Only clear candidate exit fields when the request explicitly reactivates the employee
    // and explicitly clears inactiveReason to null.
    const shouldClearCandidateExit =
      Object.keys(updateFields).includes("isActive") &&
      updateFields.isActive === true &&
      Object.keys(updateFields).includes("inactiveReason") &&
      updateFields.inactiveReason === null;

    if (shouldClearCandidateExit) {
      await clearCandidateExit(_id);
    }

    // Deactivate / Inactive Anyway: keep People Exited tab in sync even when
    // no formal separation reason is chosen.
    const shouldMarkCandidateExited =
      Object.keys(updateFields).includes("isActive") &&
      updateFields.isActive === false;

    if (shouldMarkCandidateExited) {
      const exitedAt =
        user.inactiveDate instanceof Date &&
        !Number.isNaN(user.inactiveDate.getTime())
          ? user.inactiveDate
          : new Date();
      await markCandidateExitedByEmployeeId(
        _id,
        asCandidateExitReason(user.inactiveReason),
        { exitedAt }
      );
    }

    return NextResponse.json({
      message: "User profile updated successfully",
      success: true,
    });
  } catch (error) {
    console.error("Error updating user:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
