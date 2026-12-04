import mongoose from "mongoose";

import AttendanceRecord from "@/models/attendanceRecord";
import Bookings from "@/models/booking";
import CompanyHoliday from "@/models/companyHoliday";
import EmployeeShiftAssignment from "@/models/employeeShiftAssignment";
import Employees from "@/models/employee";
import LeaveRequest from "@/models/leaveRequest";
import { Boosters } from "@/models/propertyBooster";
import Query from "@/models/query";
import { unregisteredOwner } from "@/models/unregisteredOwner";
import { unregisteredOwnerShortTerm } from "@/models/unregisteredOwnerShortTerm";
import Visits from "@/models/visit";
import { overlapsAttendanceMonth, resolveWorkShift } from "@/modules/attendance/calculate";
import {
  addAttendanceDays,
  cutoffInstant,
  datesInPayrollMonth,
  istDateKey,
  istDayBounds,
  shiftWindow,
} from "@/modules/attendance/dates";
import {
  employeeView,
  getOrCreatePolicy,
  loadWorkShiftContext,
  orgIdsForEmployee,
  toRules,
  type EmployeeLean,
} from "@/modules/attendance/service";
import type { AttendancePolicyRules, HolidayMark, ShiftAssignmentRange, ShiftChoice } from "@/modules/attendance/types";
import {
  eachDate,
  expectedWorkingDates,
  loadEmailDateCounts,
  loadOwnerDateCounts,
  mergeCounts,
  readCount,
  type AggregateModel,
  type LeaveRange,
} from "@/modules/compliance-alerts/activity";
import {
  assessManagedEmployee,
  dueWorkingDates,
  type ManagedEmployeeInsight,
  type MandateDayActivity,
} from "@/modules/compliance-alerts/insights";
import {
  bookingWindowAnchor,
  isLeadMandateRole,
  isSalesMandateRole,
  pastShiftCutoff,
} from "@/modules/compliance-alerts/rules";
import { parsePayrollMonth } from "@/modules/finance/salary-month";
import { connectDb } from "@/util/db";
import { TEST_SUPERADMIN_EMAIL } from "@/util/employeeConstants";

const ACTIVITY_LOOKBACK_DAYS = 45;

export async function listManagedEmployeeInsights(input: {
  managerId: string;
  month: string;
  now?: Date;
}): Promise<{ hasDirectReports: boolean; employees: ManagedEmployeeInsight[] }> {
  if (!mongoose.Types.ObjectId.isValid(input.managerId)) {
    return { hasDirectReports: false, employees: [] };
  }
  const payrollMonth = parsePayrollMonth(input.month);
  if (!payrollMonth) return { hasDirectReports: false, employees: [] };

  await connectDb();
  const now = input.now ?? new Date();
  const today = istDateKey(now);
  const monthDates = datesInPayrollMonth(payrollMonth);
  const monthStart = monthDates[0];
  const monthEnd = monthDates[monthDates.length - 1];
  if (!monthStart || !monthEnd) return { hasDirectReports: false, employees: [] };

  const reports = await Employees.find({
    reportingManagerId: new mongoose.Types.ObjectId(input.managerId),
    role: { $ne: "Guest" },
    ...(TEST_SUPERADMIN_EMAIL ? { email: { $ne: TEST_SUPERADMIN_EMAIL } } : {}),
  })
    .select(
      "name email role department departmentId jobTitle jobPositionId dateOfJoining inactiveDate isActive",
    )
    .lean<EmployeeLean[]>();

  if (reports.length === 0) return { hasDirectReports: false, employees: [] };

  const employed = reports
    .map((employee) => ({ employee, profile: employeeView(employee, today) }))
    .filter(({ employee, profile }) => {
      if (employee.role === "Guest") return false;
      return overlapsAttendanceMonth({
        joiningDate: profile.joiningDate,
        exitDate: profile.exitDate,
        monthStart,
        monthEnd,
      });
    });

  if (employed.length === 0) return { hasDirectReports: true, employees: [] };

  const through = monthEnd < today ? monthEnd : today;
  const countFrom = addAttendanceDays(monthStart, -ACTIVITY_LOOKBACK_DAYS);
  const ids = employed.map(({ profile }) => profile.id);

  const [policy, workShifts, holidays, shifts, leaves, lateRows] = await Promise.all([
    getOrCreatePolicy(),
    loadWorkShiftContext(),
    CompanyHoliday.find({ date: { $lte: through } })
      .select("date departmentId")
      .lean<{ date: string; departmentId?: string | null }[]>(),
    EmployeeShiftAssignment.find({ employeeId: { $in: ids } })
      .select("employeeId startTime endTime weeklyOffDays effectiveFrom effectiveTo")
      .lean<
        {
          employeeId: string;
          startTime: string;
          endTime: string;
          weeklyOffDays?: number[];
          effectiveFrom: string;
          effectiveTo?: string | null;
        }[]
      >(),
    LeaveRequest.find({ status: "approved", employeeId: { $in: ids }, fromDate: { $lte: through } })
      .select("employeeId fromDate toDate")
      .lean<{ employeeId: string; fromDate: string; toDate: string }[]>(),
    AttendanceRecord.find({
      employeeId: { $in: ids },
      attendanceDate: { $gte: countFrom, $lte: through },
      isLate: true,
      status: { $in: ["present", "half_day"] },
    })
      .select("employeeId attendanceDate")
      .lean<{ employeeId: string; attendanceDate: string }[]>(),
  ]);

  const rules = toRules(policy);
  const holidayMarks: HolidayMark[] = holidays.map((holiday) => ({
    date: holiday.date,
    departmentId: holiday.departmentId ?? null,
  }));
  const shiftsByEmployee = new Map<string, ShiftAssignmentRange[]>();
  for (const shift of shifts) {
    const list = shiftsByEmployee.get(shift.employeeId) ?? [];
    list.push({
      startTime: shift.startTime,
      endTime: shift.endTime,
      weeklyOffDays: shift.weeklyOffDays ?? [],
      effectiveFrom: shift.effectiveFrom,
      effectiveTo: shift.effectiveTo ?? null,
    });
    shiftsByEmployee.set(shift.employeeId, list);
  }
  const leaveByEmployee = new Map<string, LeaveRange[]>();
  for (const leave of leaves) {
    const list = leaveByEmployee.get(leave.employeeId) ?? [];
    list.push({ fromDate: leave.fromDate, toDate: leave.toDate });
    leaveByEmployee.set(leave.employeeId, list);
  }
  const lateByEmployee = new Map<string, Set<string>>();
  for (const row of lateRows) {
    const set = lateByEmployee.get(row.employeeId) ?? new Set<string>();
    set.add(row.attendanceDate);
    lateByEmployee.set(row.employeeId, set);
  }

  const sales = employed.filter(({ employee }) => isSalesMandateRole(employee.role ?? ""));
  const lead = employed.filter(({ employee }) => isLeadMandateRole(employee.role ?? ""));
  const salesIds = sales.map(({ profile }) => profile.id);
  const salesEmails = uniqueKeys(sales.map(({ profile }) => profile.email));
  const salesNames = uniqueKeys(
    sales
      .map(({ profile }) => profile.name)
      .filter((name) => name.trim().toLowerCase() !== "unnamed employee"),
  );
  const leadEmails = uniqueKeys(lead.map(({ profile }) => profile.email));

  const rangeStart = istDayBounds(countFrom).start;
  const rangeEnd = istDayBounds(addAttendanceDays(through, 1)).end;
  const [longOwners, shortOwners, visits, bookings, leads, boosts] = await Promise.all([
    loadOwnerDateCounts(unregisteredOwner as AggregateModel, salesIds, rangeStart, rangeEnd),
    loadOwnerDateCounts(unregisteredOwnerShortTerm as AggregateModel, salesIds, rangeStart, rangeEnd),
    loadEmailDateCounts(Visits as AggregateModel, salesEmails, rangeStart, rangeEnd),
    loadEmailDateCounts(Bookings as AggregateModel, salesEmails, rangeStart, rangeEnd),
    loadEmailDateCounts(Query as AggregateModel, leadEmails, rangeStart, rangeEnd),
    loadEmailDateCounts(Boosters as AggregateModel, salesNames, rangeStart, rangeEnd),
  ]);
  const owners = mergeCounts(longOwners.relevant, shortOwners.relevant);
  const ownersNotRelevant = mergeCounts(longOwners.notRelevant, shortOwners.notRelevant);

  const employees = employed.map(({ employee, profile }) => {
    const role = employee.role ?? "";
    const org = orgIdsForEmployee(profile, workShifts);
    const personal = shiftsByEmployee.get(profile.id) ?? [];
    const leaveRanges = leaveByEmployee.get(profile.id) ?? [];
    const anchor = bookingWindowAnchor(profile.joiningDate);
    const expected = expectedWorkingDates({
      from: anchor,
      through,
      joiningDate: profile.joiningDate,
      exitDate: profile.exitDate,
      departmentId: org.departmentId,
      jobPositionId: org.jobPositionId,
      personalShifts: personal,
      departmentShifts: workShifts.departmentShifts,
      positionShifts: workShifts.positionShifts,
      policy: rules,
      holidays: holidayMarks,
      leaveRanges,
    });
    const todayClosed = todayIsClosed({
      today,
      monthStart,
      monthEnd,
      expected,
      now,
      cutoffTime: rules.cutoffTime,
      personal,
      departmentId: org.departmentId,
      jobPositionId: org.jobPositionId,
      departmentShifts: workShifts.departmentShifts,
      positionShifts: workShifts.positionShifts,
      policy: rules,
    });
    const dueDates = dueWorkingDates({
      expectedDates: expected,
      monthStart,
      monthEnd,
      today,
      todayClosed,
    });
    const emailKey = profile.email.trim().toLowerCase();
    const nameKey = profile.name.trim().toLowerCase();
    const boostKey = nameKey && nameKey !== "unnamed employee" ? nameKey : "";
    const days = eachDate(countFrom, through).map((date): MandateDayActivity => ({
      date,
      owners: readCount(owners, profile.id, date),
      ownersNotRelevant: readCount(ownersNotRelevant, profile.id, date),
      boosts: boostKey ? readCount(boosts, boostKey, date) : 0,
      visits: emailKey ? readCount(visits, emailKey, date) : 0,
      bookings: emailKey ? readCount(bookings, emailKey, date) : 0,
      leads: emailKey ? readCount(leads, emailKey, date) : 0,
      late: lateByEmployee.get(profile.id)?.has(date) ?? false,
    }));

    return assessManagedEmployee({
      id: profile.id,
      name: profile.name,
      designation: profile.designation || role || "Employee",
      role,
      expectedDates: expected,
      dueDates,
      anchor,
      days,
      tracked: {
        owners: true,
        boosts: Boolean(boostKey),
        visits: Boolean(emailKey),
        booking: Boolean(emailKey),
        leads: Boolean(emailKey),
        late: true,
      },
    });
  });

  employees.sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
  return { hasDirectReports: true, employees };
}

function uniqueKeys(values: string[]): string[] {
  return [
    ...new Set(values.map((value) => value.trim().toLowerCase()).filter((value) => value.length > 0)),
  ];
}

function todayIsClosed(input: {
  today: string;
  monthStart: string;
  monthEnd: string;
  expected: string[];
  now: Date;
  cutoffTime: string;
  personal: ShiftAssignmentRange[];
  departmentId: string | null;
  jobPositionId: string | null;
  departmentShifts: ReadonlyMap<string, ShiftChoice>;
  positionShifts: ReadonlyMap<string, ShiftChoice>;
  policy: AttendancePolicyRules;
}): boolean {
  if (input.today < input.monthStart || input.today > input.monthEnd) return false;
  if (!input.expected.includes(input.today)) return false;
  const shift = resolveWorkShift({
    date: input.today,
    policy: input.policy,
    personalShifts: input.personal,
    departmentId: input.departmentId,
    jobPositionId: input.jobPositionId,
    departmentShifts: input.departmentShifts,
    positionShifts: input.positionShifts,
  });
  const window = shiftWindow(input.today, shift.startTime, shift.endTime);
  return pastShiftCutoff(input.now, cutoffInstant(window, input.cutoffTime, input.today));
}
