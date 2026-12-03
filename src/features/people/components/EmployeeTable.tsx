"use client";

import axios from "@/util/axios";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Ellipsis, Plus, RefreshCcw, Lock } from "lucide-react";

import {
  Table,
  TableRow,
  TableCell,
  TableHead,
  TableBody,
  TableHeader,
} from "@/components/ui/table";
import {
  Select,
  SelectItem,
  SelectValue,
  SelectTrigger,
  SelectContent,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { UserInterface } from "@/util/type";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { employeeRoles } from "@/constants/employeeRoles";
import { ToggleButton } from "@/components/toggle_button";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { formatEmployeeRentalTypeLabel } from "@/util/employeeRentalTypeAccess";
import { RevealablePhone } from "@/features/people/components/RevealablePhone";

type EmployeeRow = UserInterface & {
  organization?: string;
  pips?: { status: string; endDate: string; pipLevel?: string }[];
};

export interface PeopleEmployeeTableProps {
  employees: EmployeeRow[];
  role: string;
  showInactive?: boolean;
  showLockControls?: boolean;
  showPasswordRegen?: boolean;
}

const isHRViewingSuperAdmin = (
  viewerRole: string,
  employeeRole: string
): boolean => {
  return viewerRole === "HR" && employeeRole === "SuperAdmin";
};

function hasOverdueActivePIP(employee: EmployeeRow): boolean {
  const pips = employee.pips || [];
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);
  return pips.some(
    (p) => p.status === "active" && new Date(p.endDate) < startOfToday
  );
}

function applyVisibilityFilters(
  employees: EmployeeRow[],
  role: string,
  showInactive: boolean
): EmployeeRow[] {
  if (role === "HR") {
    return employees.filter((emp) => emp.isActive === true);
  }
  if (!showInactive) {
    return employees.filter((emp) => emp.isActive === true);
  }
  return employees;
}

export default function EmployeeTable({
  employees,
  role,
  showInactive = false,
  showLockControls = false,
  showPasswordRegen = false,
}: PeopleEmployeeTableProps) {
  const { toast } = useToast();
  const [employeeList, setEmployeeList] = useState<EmployeeRow[]>([]);
  const [filteredEmployee, setFilteredEmployee] = useState<EmployeeRow[]>([]);
  const [queryType, setQueryType] = useState("name");
  const [loadingIndex, setLoadingIndex] = useState("-1");
  const [revealedContactId, setRevealedContactId] = useState<string | null>(
    null
  );
  const [revealedEmailId, setRevealedEmailId] = useState<string | null>(null);
  const ellipsisRef = useRef<HTMLButtonElement>(null);
  const showOrgColumn = ["SuperAdmin", "HR"].includes(role);

  const regeneratePassword = async (employee: EmployeeRow) => {
    if (isHRViewingSuperAdmin(role, employee.role)) {
      return;
    }

    try {
      setLoadingIndex(employee._id);
      const response = await axios.post("/api/generateNewpassword", {
        employeeId: employee._id,
      });

      const updatedEmployeeList = filteredEmployee.map((emp) =>
        employee._id === emp._id
          ? {
              ...emp,
              password: response.data.newPassword,
              mobilePin: response.data.mobilePin,
            }
          : emp
      );
      setEmployeeList(updatedEmployeeList);
      setFilteredEmployee(updatedEmployeeList);
    } catch (error: unknown) {
      console.log(error, "Password error will be render here");
    } finally {
      setLoadingIndex("-1");
    }
  };

  const updateEmployee = async (
    employeeId: string,
    data: { isLocked: boolean; lockReason?: "manual" | "pip" | null }
  ) => {
    const response = await axios.put("/api/employee/editEmployee", {
      _id: employeeId,
      ...data,
    });
    return response.data;
  };

  useEffect(() => {
    const visible = applyVisibilityFilters(employees, role, showInactive);
    setEmployeeList(visible);
    setFilteredEmployee(visible);
  }, [employees, role, showInactive]);

  const maskEmail = (email?: string) => {
    if (!email) return "";
    const parts = email.split("@");
    if (parts.length !== 2) return "****";
    const name = parts[0];
    const domain = parts[1];
    if (name.length <= 2) return `${name[0]}****@${domain}`;
    return `${name[0]}****${name.slice(-1)}@${domain}`;
  };

  return (
    <div className={showLockControls ? " w-full mt-2" : " w-full "}>
      <div className=" flex justify-between">
        <div className=" flex gap-x-2">
          <Select
            value={queryType}
            onValueChange={(value) => setQueryType(value)}
          >
            <SelectTrigger>
              <span>{queryType}</span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="email">Email</SelectItem>
              <SelectItem value="phone">Phone</SelectItem>
              <SelectItem value="employeeCode">Employee Code</SelectItem>
            </SelectContent>
          </Select>

          <Input
            className=" border border-white w-48"
            onChange={(e) => {
              const value = e.target.value.trim().toLowerCase();
              if (value.length === 0) {
                setFilteredEmployee(employeeList);
                return;
              }
              const updatedEmployeeList = employeeList.filter((emp) =>
                String(
                  emp[queryType as "name" | "email" | "phone" | "employeeCode"] ?? ""
                )
                  .toLowerCase()
                  .includes(value)
              );
              setFilteredEmployee(updatedEmployeeList);
            }}
            placeholder="Search..."
          />

          {showPasswordRegen && (
            <Link
              className="flex items-center justify-center gap-x-2"
              href="/dashboard/createnewEmployee"
            >
              <Button className="w-full sm:flex items-center gap-x-1 hidden">
                Add Employee
                <Plus size={18} />
              </Button>
            </Link>
          )}
        </div>

        <div className=" flex gap-x-2">
          {role !== "LeadGen-TeamLead" && (
            <Select
              onValueChange={(value) => {
                if (value === "All") {
                  setFilteredEmployee(employeeList);
                  return;
                }
                const empList = employeeList.filter(
                  (emp) => emp.role === value
                );
                setFilteredEmployee(empList);
              }}
            >
              <SelectTrigger className="w-[100px]">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                {["All", ...employeeRoles].map((roleOption) => (
                  <SelectItem key={roleOption} value={roleOption}>
                    {roleOption}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Button
            onClick={() => {
              const copyPasswords = filteredEmployee
                .filter((row) => !isHRViewingSuperAdmin(role, row.role))
                .map(
                  (row) =>
                    `${row.email} : ${row.password} | PIN: ${row.mobilePin ?? "—"}`
                );
              navigator.clipboard.writeText(
                JSON.stringify(copyPasswords, null, 2)
              );
            }}
          >
            Copy Passwords
          </Button>
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>S.No.</TableHead>
            <TableHead>Employee Code</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Contact</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Job title</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Rental Type</TableHead>
            {showOrgColumn && <TableHead>Organization</TableHead>}
            {showLockControls && <TableHead>Status</TableHead>}
            <TableHead>Password / PIN</TableHead>
            <TableHead>Actions </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {filteredEmployee.map((employee, index) => {
            const isRestricted = isHRViewingSuperAdmin(role, employee.role);

            return (
              <TableRow key={employee._id}>
                <TableCell>{index + 1}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {employee.employeeCode || "—"}
                </TableCell>
                <TableCell
                  className={`${employee.isActive ? "text-green-600" : "text-red-600"}`}
                >
                  {isRestricted ? (
                    employee.name
                  ) : (
                    <Link
                      href={`/dashboard/employeedetails/${employee._id}`}
                      className="font-medium hover:underline"
                    >
                      {employee.name}
                    </Link>
                  )}
                </TableCell>
                <TableCell>
                  {isRestricted ? (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Lock size={16} />
                      <span>Restricted</span>
                    </div>
                  ) : showPasswordRegen ? (
                    <RevealablePhone
                      phone={employee.phone}
                      revealed={revealedContactId === employee._id}
                      onToggle={() =>
                        setRevealedContactId((prev) =>
                          prev === employee._id ? null : employee._id
                        )
                      }
                      className="text-sm text-gray-700 dark:text-gray-200"
                    />
                  ) : (
                    employee.phone
                  )}
                </TableCell>
                <TableCell>
                  {isRestricted ? (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Lock size={16} />
                      <span>Restricted</span>
                    </div>
                  ) : showPasswordRegen ? (
                    <span
                      className="cursor-pointer text-sm text-gray-700 dark:text-gray-200"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRevealedEmailId((prev) =>
                          prev === employee._id ? null : employee._id
                        );
                      }}
                    >
                      {revealedEmailId === employee._id
                        ? employee.email
                        : maskEmail(employee.email)}
                    </span>
                  ) : (
                    employee.email
                  )}
                </TableCell>
                <TableCell>{employee.role}</TableCell>
                <TableCell>{employee.jobTitle || "—"}</TableCell>
                <TableCell>{employee.department || "—"}</TableCell>
                <TableCell>
                  <Badge
                    variant={employee.rentalType ? "outline" : "secondary"}
                  >
                    {formatEmployeeRentalTypeLabel(employee.rentalType)}
                  </Badge>
                </TableCell>
                {showOrgColumn && (
                  <TableCell>
                    <Badge variant="secondary">
                      {employee.organization || "VacationSaga"}
                    </Badge>
                  </TableCell>
                )}
                {showLockControls && (
                  <TableCell>
                    {hasOverdueActivePIP(employee) && employee.isLocked ? (
                      <div
                        className="flex items-center gap-2 text-amber-600 cursor-help"
                        title="Clear the PIP or raise second/third PIP to unlock. For Level 3: Clear PIP or Terminate employee."
                        onClick={() => {
                          const isLevel3 = (employee.pips || []).some(
                            (p) =>
                              p.pipLevel === "level3" &&
                              p.status === "active" &&
                              new Date(p.endDate) < new Date()
                          );
                          toast({
                            variant: "destructive",
                            title: "Profile locked – PIP overdue",
                            description: isLevel3
                              ? "Clear the PIP or terminate the employee from the Actions page to unlock."
                              : "Clear the PIP or raise second/third PIP from the Actions page to unlock.",
                          });
                        }}
                      >
                        <Lock size={16} />
                        <span className="text-xs font-medium">PIP Overdue</span>
                      </div>
                    ) : (
                      <ToggleButton
                        value={employee.isLocked}
                        onChange={async (value) => {
                          const lockReason = value ? "manual" : null;
                          setEmployeeList(
                            employeeList.map((emp) =>
                              emp._id === employee._id
                                ? { ...emp, isLocked: value, lockReason }
                                : emp
                            )
                          );
                          setFilteredEmployee(
                            filteredEmployee.map((emp) =>
                              emp._id === employee._id
                                ? { ...emp, isLocked: value, lockReason }
                                : emp
                            )
                          );
                          try {
                            const res = await updateEmployee(employee._id, {
                              isLocked: value,
                              lockReason,
                            });
                            if (value === true) {
                              try {
                                await axios.post("/api/employee/forceLogout", {
                                  employeeId: employee._id,
                                });
                                toast({
                                  title: "Employee force-logged out",
                                  description: `${employee.name} has been logged out.`,
                                });
                              } catch (err: unknown) {
                                console.warn("Force logout API failed:", err);
                                toast({
                                  title: "Warning",
                                  description:
                                    "Employee locked but force-logout failed. They will be logged out on next request.",
                                  variant: "destructive",
                                });
                              }
                            }
                            return res;
                          } catch (error: unknown) {
                            setEmployeeList(
                              employeeList.map((emp) =>
                                emp._id === employee._id
                              ? {
                                ...emp,
                                isLocked: !value,
                                lockReason: employee.lockReason,
                              }
                                  : emp
                              )
                            );
                            setFilteredEmployee(
                              filteredEmployee.map((emp) =>
                                emp._id === employee._id
                              ? {
                                ...emp,
                                isLocked: !value,
                                lockReason: employee.lockReason,
                              }
                                  : emp
                              )
                            );
                            console.error(
                              "Failed to update isLocked status",
                              error
                            );
                          }
                        }}
                      />
                    )}
                  </TableCell>
                )}
                <TableCell className="flex h-[70px] gap-x-2 my-auto items-center">
                  {isRestricted ? (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Lock size={16} />
                      <span>Restricted</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col leading-tight">
                        <p className="text-sm">{employee.password}</p>
                        <p className="text-xs text-muted-foreground">
                          PIN: {employee.mobilePin ?? "—"}
                        </p>
                      </div>
                      {showPasswordRegen && (
                        <RefreshCcw
                          size={16}
                          className={`cursor-pointer ${
                            employee._id === loadingIndex ? "animate-spin" : ""
                          } `}
                          onClick={() => void regeneratePassword(employee)}
                        />
                      )}
                    </>
                  )}
                </TableCell>
                <TableCell>
                  {isRestricted ? (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Lock size={16} />
                      <span className="text-xs">Restricted</span>
                    </div>
                  ) : (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          ref={ellipsisRef}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Ellipsis size={18} />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="">
                        <DropdownMenuLabel>My Account</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                          <DropdownMenuItem
                            onClick={() => {
                              const textToCopy = `${employee.email} ${employee.password} PIN:${employee.mobilePin ?? "—"}`;
                              navigator.clipboard.writeText(textToCopy);
                            }}
                          >
                            Copy Credentials
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Link
                              href={`/dashboard/editemployeedetails/${employee._id}`}
                            >
                              Edit Profile
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Link
                              href={`/dashboard/employeedetails/${employee._id}`}
                            >
                              Actions
                            </Link>
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
