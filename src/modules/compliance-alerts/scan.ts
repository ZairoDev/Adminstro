import type { PipelineStage } from "mongoose";

import AttendanceRecord from "@/models/attendanceRecord";
import CompanyHoliday from "@/models/companyHoliday";
import EmployeeShiftAssignment from "@/models/employeeShiftAssignment";
import Employees from "@/models/employee";
import LeaveRequest from "@/models/leaveRequest";
import Query from "@/models/query";
import Visits from "@/models/visit";
import Bookings from "@/models/booking";
import { unregisteredOwner } from "@/models/unregisteredOwner";
import { unregisteredOwnerShortTerm } from "@/models/unregisteredOwnerShortTerm";
import { isHoliday, resolveWorkShift } from "@/modules/attendance/calculate";
import {
  addAttendanceDays,
  cutoffInstant,
  istDateKey,
  istDayBounds,
  isWeeklyOffDay,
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
import type { HolidayMark, ShiftAssignmentRange, ShiftChoice } from "@/modules/attendance/types";
import {
  BOOKINGS_REQUIRED,
  BOOKING_WINDOW_WORKING_DAYS,
  LEADS_PER_DAY,
  LATE_DAYS_THRESHOLD,
  LATE_WINDOW_WORKING_DAYS,
  OWNERS_PER_DAY,
  VISITS_PER_DAY,
  bookingWindowAnchor,
  closedMandateWindow,
  complianceCopy,
  complianceDedupeKey,
  dailyMandateShort,
  isExpectedWorkingDay,
  isLeadMandateRole,
  isSalesMandateRole,
  lateBreach,
  pastShiftCutoff,
  trailingExpectedDates,
  type ComplianceAlertKind,
} from "@/modules/compliance-alerts/rules";
import {
  recordComplianceAlert,
  retryUnsentComplianceEmails,
  type ComplianceAlertDraft,
} from "@/modules/compliance-alerts/service";
import { connectDb } from "@/util/db";
import { TEST_SUPERADMIN_EMAIL } from "@/util/employeeConstants";

const MAX_WALK_DAYS = 4000;
const COUNT_LOOKBACK_DAYS = 400;

type CountRow = {
  _id: { key?: string; date?: string };
  count?: number;
  /** Owner rows that fill the daily target. */
  relevant?: number;
  /** Priced owner rows outside the employee's fresh and good-to-go leads. */
  notRelevant?: number;
};

type OwnerCounts = {
  relevant: Map<string, number>;
  notRelevant: Map<string, number>;
};

type AggregateModel = {
  aggregate: (pipeline: PipelineStage[]) => Promise<CountRow[]>;
};

type LeaveRange = { fromDate: string; toDate: string };

function countKey(ownerKey: string, date: string): string {
  return `${ownerKey}|${date}`;
}

function readCount(map: Map<string, number>, ownerKey: string, date: string): number {
  return map.get(countKey(ownerKey, date)) ?? 0;
}

function sumCounts(map: Map<string, number>, ownerKey: string, dates: string[]): number {
  return dates.reduce((total, date) => total + readCount(map, ownerKey, date), 0);
}

function eachDate(start: string, end: string): string[] {
  const dates: string[] = [];
  let cursor = start;
  while (cursor <= end && dates.length < 500) {
    dates.push(cursor);
    cursor = addAttendanceDays(cursor, 1);
  }
  return dates;
}

function rowsToMap(
  rows: CountRow[],
  pick: (row: CountRow) => number = (row) => row.count ?? 0,
): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) {
    const key = row._id?.key?.trim();
    const date = row._id?.date;
    if (!key || !date) continue;
    map.set(countKey(key, date), (map.get(countKey(key, date)) ?? 0) + pick(row));
  }
  return map;
}

function mergeCounts(left: Map<string, number>, right: Map<string, number>): Map<string, number> {
  const merged = new Map(left);
  for (const [key, count] of right) {
    merged.set(key, (merged.get(key) ?? 0) + count);
  }
  return merged;
}

const emailExpression = {
  $toLower: { $trim: { input: { $ifNull: ["$createdBy", ""] } } },
};

async function loadEmailDateCounts(
  model: AggregateModel,
  emails: string[],
  rangeStart: Date,
  rangeEnd: Date,
): Promise<Map<string, number>> {
  if (emails.length === 0) return new Map();
  const rows = await model.aggregate([
    {
      $match: {
        createdAt: { $gte: rangeStart, $lt: rangeEnd },
        $expr: { $in: [emailExpression, emails] },
      },
    },
    {
      $group: {
        _id: {
          key: emailExpression,
          date: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$createdAt",
              timezone: "Asia/Kolkata",
            },
          },
        },
        count: { $sum: 1 },
      },
    },
  ]);
  return rowsToMap(rows);
}

async function loadOwnerDateCounts(
  model: AggregateModel,
  employeeIds: string[],
  rangeStart: Date,
  rangeEnd: Date,
): Promise<OwnerCounts> {
  if (employeeIds.length === 0) return { relevant: new Map(), notRelevant: new Map() };
  const flaggedOut = { $eq: ["$quotaRelevant", false] };
  const hasPrice = {
    $ne: [{ $trim: { input: { $toString: { $ifNull: ["$price", ""] } } } }, ""],
  };
  const rows = await model.aggregate([
    {
      $match: {
        createdAt: { $gte: rangeStart, $lt: rangeEnd },
        addedByEmployeeId: { $in: employeeIds },
      },
    },
    {
      $group: {
        _id: {
          key: "$addedByEmployeeId",
          date: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$createdAt",
              timezone: "Asia/Kolkata",
            },
          },
        },
        // A row with no flag is an older row and still counts.
        relevant: { $sum: { $cond: [flaggedOut, 0, 1] } },
        notRelevant: { $sum: { $cond: [{ $and: [flaggedOut, hasPrice] }, 1, 0] } },
      },
    },
  ]);
  return {
    relevant: rowsToMap(rows, (row) => row.relevant ?? 0),
    notRelevant: rowsToMap(rows, (row) => row.notRelevant ?? 0),
  };
}

function expectedWorkingDates(input: {
  from: string;
  through: string;
  joiningDate: string | null;
  exitDate: string | null;
  departmentId: string | null;
  jobPositionId: string | null;
  personalShifts: ShiftAssignmentRange[];
  departmentShifts: ReadonlyMap<string, ShiftChoice>;
  positionShifts: ReadonlyMap<string, ShiftChoice>;
  policy: ReturnType<typeof toRules>;
  holidays: HolidayMark[];
  leaveRanges: LeaveRange[];
}): string[] {
  const dates: string[] = [];
  let cursor = input.from;
  let guard = 0;
  while (cursor <= input.through && guard < MAX_WALK_DAYS) {
    guard += 1;
    const shift = resolveWorkShift({
      date: cursor,
      policy: input.policy,
      personalShifts: input.personalShifts,
      departmentId: input.departmentId,
      jobPositionId: input.jobPositionId,
      departmentShifts: input.departmentShifts,
      positionShifts: input.positionShifts,
    });
    const onApprovedLeave = input.leaveRanges.some(
      (leave) => leave.fromDate <= cursor && leave.toDate >= cursor,
    );
    if (
      isExpectedWorkingDay({
        date: cursor,
        holiday: isHoliday(cursor, input.departmentId, input.holidays),
        weeklyOff: isWeeklyOffDay(cursor, shift.weeklyOffDays, input.policy.alternateSaturdayOff),
        onApprovedLeave,
        joiningDate: input.joiningDate,
        exitDate: input.exitDate,
      })
    ) {
      dates.push(cursor);
    }
    cursor = addAttendanceDays(cursor, 1);
  }
  return dates;
}

function draftFor(input: {
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  role: string;
  kind: ComplianceAlertKind;
  periodStart: string;
  periodEnd: string;
  required: number;
  actual: number;
  notRelevant?: number;
  lateDate?: string;
}): ComplianceAlertDraft {
  const copy = complianceCopy({
    kind: input.kind,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    required: input.required,
    actual: input.actual,
    notRelevant: input.notRelevant,
  });
  return {
    employeeId: input.employeeId,
    employeeName: input.employeeName,
    employeeEmail: input.employeeEmail,
    role: input.role,
    kind: input.kind,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    required: input.required,
    actual: input.actual,
    notRelevant: input.notRelevant ?? 0,
    title: copy.title,
    message: copy.message,
    dedupeKey: complianceDedupeKey({
      kind: input.kind,
      employeeId: input.employeeId,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      lateDate: input.lateDate,
    }),
  };
}

/**
 * After each person's shift cutoff, record one alert per missed mandate.
 * Yesterday and today are scanned so a restart the next morning still catches the previous day.
 */
export async function scanComplianceAlerts(now: Date = new Date()): Promise<{ created: number }> {
  await connectDb();
  const today = istDateKey(now);
  const yesterday = addAttendanceDays(today, -1);
  const scanDates = [yesterday, today];
  const countFrom = addAttendanceDays(today, -COUNT_LOOKBACK_DAYS);
  const rangeStart = istDayBounds(countFrom).start;
  const rangeEnd = istDayBounds(addAttendanceDays(today, 1)).end;

  const [policy, workShifts, employees, holidays, shifts, leaves, lateRows] = await Promise.all([
    getOrCreatePolicy(),
    loadWorkShiftContext(),
    Employees.find({
      role: { $ne: "Guest" },
      isActive: { $ne: false },
      email: { $ne: TEST_SUPERADMIN_EMAIL },
    })
      .select(
        "name email role department departmentId jobTitle jobPositionId dateOfJoining inactiveDate isActive",
      )
      .lean<EmployeeLean[]>(),
    CompanyHoliday.find({ date: { $lte: today } })
      .select("date departmentId")
      .lean<{ date: string; departmentId?: string | null }[]>(),
    EmployeeShiftAssignment.find({})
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
    LeaveRequest.find({ status: "approved", fromDate: { $lte: today } })
      .select("employeeId fromDate toDate")
      .lean<{ employeeId: string; fromDate: string; toDate: string }[]>(),
    AttendanceRecord.find({
      attendanceDate: { $gte: countFrom, $lte: today },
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

  const profiles = employees
    .map((employee) => ({ employee, profile: employeeView(employee, today) }))
    .filter(({ profile, employee }) => {
      if (employee.role === "Guest") return false;
      if (profile.exitDate && profile.exitDate < yesterday) return false;
      if (profile.joiningDate && profile.joiningDate > today) return false;
      return true;
    });

  const salesIds = profiles
    .filter(({ employee }) => isSalesMandateRole(employee.role ?? ""))
    .map(({ profile }) => profile.id);
  const salesEmails = [
    ...new Set(
      profiles
        .filter(({ employee }) => isSalesMandateRole(employee.role ?? ""))
        .map(({ profile }) => profile.email.trim().toLowerCase())
        .filter((email) => email.length > 0),
    ),
  ];
  const leadEmails = [
    ...new Set(
      profiles
        .filter(({ employee }) => isLeadMandateRole(employee.role ?? ""))
        .map(({ profile }) => profile.email.trim().toLowerCase())
        .filter((email) => email.length > 0),
    ),
  ];

  const [longOwners, shortOwners, visits, bookings, leads] = await Promise.all([
    loadOwnerDateCounts(unregisteredOwner as AggregateModel, salesIds, rangeStart, rangeEnd),
    loadOwnerDateCounts(unregisteredOwnerShortTerm as AggregateModel, salesIds, rangeStart, rangeEnd),
    loadEmailDateCounts(Visits as AggregateModel, salesEmails, rangeStart, rangeEnd),
    loadEmailDateCounts(Bookings as AggregateModel, salesEmails, rangeStart, rangeEnd),
    loadEmailDateCounts(Query as AggregateModel, leadEmails, rangeStart, rangeEnd),
  ]);
  const owners = mergeCounts(longOwners.relevant, shortOwners.relevant);
  const ownersNotRelevant = mergeCounts(longOwners.notRelevant, shortOwners.notRelevant);

  let created = 0;
  const emit = async (draft: ComplianceAlertDraft): Promise<void> => {
    try {
      const result = await recordComplianceAlert(draft);
      if (result === "created") created += 1;
    } catch (error) {
      console.warn("[compliance-alert] Failed to record alert:", error);
    }
  };

  for (const { employee, profile } of profiles) {
    const role = employee.role ?? "";
    const org = orgIdsForEmployee(profile, workShifts);
    const personal = shiftsByEmployee.get(profile.id) ?? [];
    const leaveRanges = leaveByEmployee.get(profile.id) ?? [];
    const anchor = bookingWindowAnchor(profile.joiningDate);
    const expected = expectedWorkingDates({
      from: anchor,
      through: today,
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
    const emailKey = profile.email.trim().toLowerCase();
    const sales = isSalesMandateRole(role);
    const leadGen = isLeadMandateRole(role);

    for (const date of scanDates) {
      if (!expected.includes(date)) continue;
      const shift = resolveWorkShift({
        date,
        policy: rules,
        personalShifts: personal,
        departmentId: org.departmentId,
        jobPositionId: org.jobPositionId,
        departmentShifts: workShifts.departmentShifts,
        positionShifts: workShifts.positionShifts,
      });
      const window = shiftWindow(date, shift.startTime, shift.endTime);
      if (!pastShiftCutoff(now, cutoffInstant(window, rules.cutoffTime, date))) continue;

      if (sales) {
        const ownerCount = readCount(owners, profile.id, date);
        if (dailyMandateShort(ownerCount, OWNERS_PER_DAY)) {
          await emit(
            draftFor({
              employeeId: profile.id,
              employeeName: profile.name,
              employeeEmail: emailKey,
              role,
              kind: "owners",
              periodStart: date,
              periodEnd: date,
              required: OWNERS_PER_DAY,
              actual: ownerCount,
              notRelevant: readCount(ownersNotRelevant, profile.id, date),
            }),
          );
        }
        if (emailKey) {
          const visitCount = readCount(visits, emailKey, date);
          if (dailyMandateShort(visitCount, VISITS_PER_DAY)) {
            await emit(
              draftFor({
                employeeId: profile.id,
                employeeName: profile.name,
                employeeEmail: emailKey,
                role,
                kind: "visits",
                periodStart: date,
                periodEnd: date,
                required: VISITS_PER_DAY,
                actual: visitCount,
              }),
            );
          }
          const bookingWindow = closedMandateWindow({
            anchor,
            expectedDates: expected,
            closingDate: date,
            size: BOOKING_WINDOW_WORKING_DAYS,
          });
          if (bookingWindow && bookingWindow.periodStart >= countFrom) {
            const bookingCount = sumCounts(
              bookings,
              emailKey,
              eachDate(bookingWindow.periodStart, bookingWindow.periodEnd),
            );
            if (dailyMandateShort(bookingCount, BOOKINGS_REQUIRED)) {
              await emit(
                draftFor({
                  employeeId: profile.id,
                  employeeName: profile.name,
                  employeeEmail: emailKey,
                  role,
                  kind: "booking",
                  periodStart: bookingWindow.periodStart,
                  periodEnd: bookingWindow.periodEnd,
                  required: BOOKINGS_REQUIRED,
                  actual: bookingCount,
                }),
              );
            }
          }
        }
      }

      if (leadGen && emailKey) {
        const leadCount = readCount(leads, emailKey, date);
        if (dailyMandateShort(leadCount, LEADS_PER_DAY)) {
          await emit(
            draftFor({
              employeeId: profile.id,
              employeeName: profile.name,
              employeeEmail: emailKey,
              role,
              kind: "leads",
              periodStart: date,
              periodEnd: date,
              required: LEADS_PER_DAY,
              actual: leadCount,
            }),
          );
        }
      }

      const lateWindow = trailingExpectedDates(expected, date, LATE_WINDOW_WORKING_DAYS);
      const late = lateBreach({
        windowDates: lateWindow,
        lateDates: lateByEmployee.get(profile.id) ?? new Set<string>(),
        threshold: LATE_DAYS_THRESHOLD,
      });
      if (late.short && late.latestLateDate) {
        const periodStart = lateWindow[0] ?? date;
        await emit(
          draftFor({
            employeeId: profile.id,
            employeeName: profile.name,
            employeeEmail: emailKey,
            role,
            kind: "late",
            periodStart,
            periodEnd: date,
            required: LATE_DAYS_THRESHOLD,
            actual: late.actual,
            lateDate: late.latestLateDate,
          }),
        );
      }
    }
  }

  await retryUnsentComplianceEmails(now);
  if (created > 0) {
    console.log(`[compliance-alert] Recorded ${created} alert(s)`);
  }
  return { created };
}
