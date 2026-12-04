import type { PipelineStage } from "mongoose";

import { isHoliday, resolveWorkShift } from "@/modules/attendance/calculate";
import { addAttendanceDays, isWeeklyOffDay } from "@/modules/attendance/dates";
import type { AttendancePolicyRules, HolidayMark, ShiftAssignmentRange, ShiftChoice } from "@/modules/attendance/types";
import { isExpectedWorkingDay } from "@/modules/compliance-alerts/rules";

const MAX_WALK_DAYS = 4000;

export type CountRow = {
  _id: { key?: string; date?: string };
  count?: number;
  /** Owner rows that fill the daily target. */
  relevant?: number;
  /** Priced owner rows outside the employee's fresh and good-to-go leads. */
  notRelevant?: number;
};

export type OwnerCounts = {
  relevant: Map<string, number>;
  notRelevant: Map<string, number>;
};

export type AggregateModel = {
  aggregate: (pipeline: PipelineStage[]) => Promise<CountRow[]>;
};

export type LeaveRange = { fromDate: string; toDate: string };

export function countKey(ownerKey: string, date: string): string {
  return `${ownerKey}|${date}`;
}

export function readCount(map: Map<string, number>, ownerKey: string, date: string): number {
  return map.get(countKey(ownerKey, date)) ?? 0;
}

export function sumCounts(map: Map<string, number>, ownerKey: string, dates: string[]): number {
  return dates.reduce((total, date) => total + readCount(map, ownerKey, date), 0);
}

export function eachDate(start: string, end: string): string[] {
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

export function mergeCounts(left: Map<string, number>, right: Map<string, number>): Map<string, number> {
  const merged = new Map(left);
  for (const [key, count] of right) {
    merged.set(key, (merged.get(key) ?? 0) + count);
  }
  return merged;
}

const emailExpression = {
  $toLower: { $trim: { input: { $ifNull: ["$createdBy", ""] } } },
};

export async function loadEmailDateCounts(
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

export async function loadOwnerDateCounts(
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

export function expectedWorkingDates(input: {
  from: string;
  through: string;
  joiningDate: string | null;
  exitDate: string | null;
  departmentId: string | null;
  jobPositionId: string | null;
  personalShifts: ShiftAssignmentRange[];
  departmentShifts: ReadonlyMap<string, ShiftChoice>;
  positionShifts: ReadonlyMap<string, ShiftChoice>;
  policy: AttendancePolicyRules;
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
