import cron from "node-cron";

import { scanComplianceAlerts } from "@/modules/compliance-alerts/scan";

const DEFAULT_CRON = "*/30 18-23 * * *";

/** Checks sales, lead, and late mandates after the working day can be closed. */
export function startComplianceAlertScheduler(): void {
  const expression = process.env.COMPLIANCE_ALERT_CRON ?? DEFAULT_CRON;
  cron.schedule(
    expression,
    () => {
      scanComplianceAlerts().catch((error: unknown) => {
        console.warn("[compliance-alert] Scan failed:", error);
      });
    },
    { timezone: "Asia/Kolkata" },
  );
  console.log("[compliance-alert] Scheduler started | cron:", expression);
}
