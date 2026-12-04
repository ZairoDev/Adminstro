import mongoose, { Schema, type InferSchemaType } from "mongoose";

import { COMPLIANCE_ALERT_KINDS } from "@/modules/compliance-alerts/rules";

const complianceAlertSchema = new Schema(
  {
    employeeId: { type: String, required: true, index: true },
    employeeName: { type: String, required: true },
    employeeEmail: { type: String, required: true, default: "" },
    role: { type: String, required: true, default: "" },
    kind: { type: String, enum: COMPLIANCE_ALERT_KINDS, required: true },
    periodStart: { type: String, required: true },
    periodEnd: { type: String, required: true },
    required: { type: Number, required: true },
    actual: { type: Number, required: true },
    /** Owner rows added that day that do not match the employee's leads. */
    notRelevant: { type: Number, default: 0 },
    title: { type: String, required: true, maxlength: 300 },
    message: { type: String, required: true, maxlength: 4000 },
    dedupeKey: { type: String, required: true, unique: true },
    emailSentAt: { type: Date, default: null },
  },
  { timestamps: true },
);

complianceAlertSchema.index({ createdAt: -1 });
complianceAlertSchema.index({ emailSentAt: 1, createdAt: -1 });

export type ComplianceAlertDoc = InferSchemaType<typeof complianceAlertSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
};

const ComplianceAlert =
  (mongoose.models.ComplianceAlert as mongoose.Model<ComplianceAlertDoc> | undefined) ??
  mongoose.model<ComplianceAlertDoc>("ComplianceAlert", complianceAlertSchema, "complianceAlerts");

export default ComplianceAlert;
