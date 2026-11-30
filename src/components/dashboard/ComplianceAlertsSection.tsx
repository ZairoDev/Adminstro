"use client";

import { useEffect, useState } from "react";

import { complianceLetter } from "@/modules/compliance-alerts/rules";

type ComplianceAlertRow = {
  id: string;
  kind: "owners" | "visits" | "booking" | "leads" | "late";
  kindLabel: string;
  employeeName: string;
  employeeRole: string;
  title: string;
  message: string;
  periodLabel: string;
  required: number;
  actual: number;
  emailSent: boolean;
};

export function ComplianceAlertsSection() {
  const [alerts, setAlerts] = useState<ComplianceAlertRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/compliance-alerts", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Failed to load alerts");
        const body = (await response.json()) as { alerts?: ComplianceAlertRow[] };
        if (!cancelled) setAlerts(body.alerts ?? []);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="mb-6 rounded-lg border border-border bg-card" aria-label="Alerts">
      <div className="border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground">Alerts</h2>
      </div>

      {alerts === null && !failed ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">Loading alerts</p>
      ) : null}

      {failed ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          Alerts could not be loaded.
        </p>
      ) : null}

      {alerts && alerts.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">No alerts</p>
      ) : null}

      {alerts && alerts.length > 0 ? (
        <ul className="divide-y divide-border">
          {alerts.map((alert) => {
            const open = openId === alert.id;
            const recorded =
              alert.kind === "late"
                ? `${alert.actual} late arrivals`
                : `${alert.actual} of ${alert.required}`;
            return (
              <li key={alert.id}>
                <button
                  type="button"
                  className="flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-muted/40"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : alert.id)}
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {alert.employeeName}
                      <span className="ml-2 font-normal text-muted-foreground">
                        {alert.employeeRole}
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">{alert.kindLabel}</span>
                  </span>
                  <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{alert.periodLabel}</span>
                    <span>{recorded}</span>
                    <span>{alert.emailSent ? "Email sent" : "Email pending"}</span>
                  </span>
                </button>
                {open ? (
                  <p className="whitespace-pre-wrap px-4 pb-4 text-sm leading-6 text-foreground">
                    {complianceLetter(alert.employeeName, alert.message)}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
