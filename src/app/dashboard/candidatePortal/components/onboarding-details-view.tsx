"use client";

import { useState, useEffect, type ChangeEvent } from "react";
import {
  User,
  Building2,
  FileText,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  AlertCircle,
  Briefcase,
  Calendar,
  PenLine,
  Download,
  Eye,
  EyeOff,
  RefreshCw,
  Mail,
  Copy,
  ExternalLink,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { DocumentVerification } from "./document-verification";
import { OnboardingDocumentDropzone } from "./onboarding-document-dropzone";
import { useBunnyUpload } from "@/hooks/useBunnyUpload";
import { toast } from "sonner";
import { getOnboardingDocumentLabel } from "@/lib/people/onboarding-documents";
import { useEmailPreviewFlow } from "@/hooks/useEmailPreviewFlow";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";

interface OnboardingDetails {
  onboardingLink?: string;
  personalDetails?: {
    dateOfBirth?: string;
    gender?: string;
    nationality?: string;
    fatherName?: string;
    aadhaarNumber?: string;
    panNumber?: string;
  };
  bankDetails?: {
    hasBankAccount?: boolean;
    accountHolderName?: string;
    accountNumber?: string;
    ifscCode?: string;
    bankName?: string;
  };
  documents?: {
    aadharCard?: string;
    aadharCardFront?: string;
    aadharCardBack?: string;
    panCard?: string;
    cancelledCheque?: string;
    passbookPhoto?: string;
    highSchoolMarksheet?: string;
    interMarksheet?: string;
    graduationMarksheet?: string;
    experienceLetter?: string;
    relievingLetter?: string;
    salarySlips?: string[];
  };
  documentVerification?: {
    [key: string]: {
      verified: boolean;
      verifiedBy?: string | null;
      verifiedAt?: Date | string | null;
    };
  };
  eSign?: {
    signatureImage?: string;
    signedAt?: string | Date;
  };
  // Experience data - persisted from onboarding form
  yearsOfExperience?: string;
  companies?: Array<{
    companyName?: string;
    yearsInCompany?: string;
    experienceLetter?: string;
    relievingLetter?: string;
    salarySlip?: string;
    hrPhone?: string;
    hrEmail?: string;
  }>;
  // Signed PDF URL - authoritative document after signing
  // Once set, this should always be used instead of unsigned PDF
  signedPdfUrl?: string;
  termsAccepted?: boolean;
  termsAcceptedAt?: string | Date;
  onboardingComplete?: boolean;
  completedAt?: string | Date;
  verifiedByHR?: {
    verified: boolean;
    verifiedBy?: string | null;
    verifiedAt?: Date | string | null;
    notes?: string | null;
  };
  reuploadRequest?: {
    isActive?: boolean;
    requestedDocuments?: string[];
    requestedAt?: Date | string;
    requestedBy?: string;
    reason?: string;
    tokenExpiresAt?: Date | string;
    emailSentAt?: Date | string;
    completedAt?: Date | string;
  };
}

interface SelectionDetails {
  positionType?: string;
  duration?: string;
  internDuration?: string;
  trainingPeriod?: string;
  trainingDate?: string;
  workingHours?: string;
  probationMonths?: 3 | 6 | null;
  role?: string;
  salary?: string;
  trainerId?: string | null;
  trainerName?: string | null;
}

interface OnboardingDetailsViewProps {
  onboardingDetails: OnboardingDetails | null | undefined;
  selectionDetails?: SelectionDetails;
  candidateId: string;
  candidateName?: string;
  candidateEmail?: string;
  canVerify: boolean;
  onUpdate?: () => void | Promise<void>;
}

function InfoRow({ label, value, mono = false }: { label: string; value: string | undefined; mono?: boolean }) {
  if (!value) return null;
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-dashed last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={`text-sm font-medium ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}

function maskAccountNumber(accountNumber: string): string {
  const cleaned = accountNumber.replace(/\s+/g, "");
  if (cleaned.length <= 4) return "****";
  return `****${cleaned.slice(-4)}`;
}

function MaskedInfoRow({ label, value }: { label: string; value: string | undefined }) {
  const [revealed, setRevealed] = useState(false);

  if (!value) return null;

  return (
    <div className="flex items-center justify-between py-1.5 border-b border-dashed last:border-0 gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <button
        type="button"
        onClick={() => setRevealed((prev) => !prev)}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-sm text-sm font-medium font-mono cursor-pointer hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-label={revealed ? `Hide ${label}` : `Show ${label}`}
        aria-pressed={revealed}
      >
        <span>{revealed ? value : maskAccountNumber(value)}</span>
        {revealed ? (
          <EyeOff className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        ) : (
          <Eye className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        )}
      </button>
    </div>
  );
}

export function OnboardingDetailsView({
  onboardingDetails,
  selectionDetails,
  candidateId,
  candidateName,
  candidateEmail,
  canVerify,
  onUpdate,
}: OnboardingDetailsViewProps) {
  const [hrVerificationDialogOpen, setHrVerificationDialogOpen] = useState(false);
  const [hrVerificationNotes, setHrVerificationNotes] = useState("");
  const [isUpdatingHR, setIsUpdatingHR] = useState(false);
  const [verificationMap, setVerificationMap] = useState(
    onboardingDetails?.documentVerification
  );

  // Re-upload request state
  const [reuploadDialogOpen, setReuploadDialogOpen] = useState(false);
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([]);
  const [reuploadReason, setReuploadReason] = useState("");
  const [isRequestingReupload, setIsRequestingReupload] = useState(false);
  const [reuploadLink, setReuploadLink] = useState<string | null>(null);
  const [bankEditOpen, setBankEditOpen] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [editHasBankAccount, setEditHasBankAccount] = useState(true);
  const [editBankDetails, setEditBankDetails] = useState({
    accountHolderName: "",
    accountNumber: "",
    ifscCode: "",
    bankName: "",
  });
  const [editChequeUrl, setEditChequeUrl] = useState<string | null>(null);
  const [editPassbookUrl, setEditPassbookUrl] = useState<string | null>(null);
  const [uploadingBankDoc, setUploadingBankDoc] = useState<string | null>(null);
  const { uploadFiles } = useBunnyUpload();
  const emailPreview = useEmailPreviewFlow();

  useEffect(() => {
    if (onboardingDetails?.verifiedByHR?.notes) {
      setHrVerificationNotes(onboardingDetails.verifiedByHR.notes);
    }
  }, [onboardingDetails]);

  useEffect(() => {
    setVerificationMap(onboardingDetails?.documentVerification);
  }, [onboardingDetails?.documentVerification]);

  const documentVerification =
    verificationMap ?? onboardingDetails?.documentVerification;

  // Get unverified documents
  const getUnverifiedDocuments = () => {
    if (!onboardingDetails?.documents || !documentVerification) {
      return [];
    }
    return Object.keys(onboardingDetails.documents).filter(
      (key) => 
        onboardingDetails.documents?.[key as keyof typeof onboardingDetails.documents] &&
        !documentVerification?.[key]?.verified
    );
  };

  // Handle document selection for re-upload
  const toggleDocumentSelection = (docKey: string) => {
    setSelectedDocuments((prev) =>
      prev.includes(docKey)
        ? prev.filter((d) => d !== docKey)
        : [...prev, docKey]
    );
  };

  // Handle re-upload request
  const handleRequestReupload = async () => {
    if (selectedDocuments.length === 0) {
      toast.error("Please select at least one document");
      return;
    }

    setIsRequestingReupload(true);
    try {
      let resolvedName = candidateName?.trim() || "";
      let resolvedEmail = candidateEmail?.trim() || "";
      if (!resolvedName || !resolvedEmail) {
        const contactRes = await fetch(`/api/candidates/${candidateId}`);
        const contactJson = await contactRes.json();
        const contact = contactJson?.data;
        resolvedName = resolvedName || contact?.name || "Candidate";
        resolvedEmail = resolvedEmail || contact?.email || "";
      }
      if (!resolvedEmail) {
        toast.error("Candidate email is required");
        return;
      }

      const documentLabels = selectedDocuments.map((doc) =>
        getOnboardingDocumentLabel(doc)
      );
      const reuploadLinkPreview = `${window.location.origin}/dashboard/candidatePortal/${candidateId}/onboarding?reupload=preview`;

      const opened = await emailPreview.openPreview({
        type: "reupload",
        payload: {
          candidateName: resolvedName,
          documentLabels,
          reuploadLink: reuploadLinkPreview,
          reason: reuploadReason || null,
        },
        recipientEmail: resolvedEmail,
        onConfirm: async (subject, html) => {
          const response = await fetch(
            `/api/candidates/${candidateId}/request-reupload`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                documentTypes: selectedDocuments,
                reason: reuploadReason || null,
                customEmailSubject: subject,
                customEmailHtml: html,
              }),
            }
          );

          const result = await response.json();
          if (result.success) {
            setReuploadLink(result.data.reuploadLink);
            toast.success("Re-upload request sent to candidate");
            if (onUpdate) onUpdate();
          } else {
            toast.error(result.error || "Failed to request re-upload");
            throw new Error(result.error || "Failed to request re-upload");
          }
        },
      });
      if (!opened) return;
    } catch (error: unknown) {
      console.error("Error requesting re-upload:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to request re-upload";
      toast.error(errorMessage);
    } finally {
      setIsRequestingReupload(false);
    }
  };

  // Handle cancel re-upload request
  const handleCancelReupload = async () => {
    try {
      const response = await fetch(`/api/candidates/${candidateId}/request-reupload`, {
        method: "DELETE",
      });

      const result = await response.json();
      if (result.success) {
        toast.success("Re-upload request cancelled");
        if (onUpdate) onUpdate();
      } else {
        throw new Error(result.error || "Failed to cancel re-upload request");
      }
    } catch (error: unknown) {
      console.error("Error cancelling re-upload:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to cancel re-upload request";
      toast.error(errorMessage);
    }
  };

  // Copy link to clipboard
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Link copied to clipboard");
  };

  // Reset dialog state
  const resetReuploadDialog = () => {
    setSelectedDocuments([]);
    setReuploadReason("");
    setReuploadLink(null);
    setReuploadDialogOpen(false);
  };

  const handleDocumentVerify = async (documentType: string, verified: boolean) => {
    try {
      const response = await fetch(`/api/candidates/${candidateId}/verification`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentType, verified }),
      });

      const result = (await response.json()) as {
        success: boolean;
        error?: string;
        data?: {
          onboardingDetails?: {
            documentVerification?: OnboardingDetails["documentVerification"];
          };
        };
      };

      if (!result.success) {
        throw new Error(result.error || "Failed to update verification");
      }

      const updatedEntry =
        result.data?.onboardingDetails?.documentVerification?.[documentType];
      setVerificationMap((prev) => ({
        ...(prev ?? onboardingDetails?.documentVerification ?? {}),
        [documentType]: updatedEntry ?? {
          verified,
          verifiedBy: null,
          verifiedAt: verified ? new Date().toISOString() : null,
        },
      }));

      if (onUpdate) {
        void onUpdate();
      }
    } catch (error: unknown) {
      console.error("Error updating document verification:", error);
      throw error;
    }
  };

  const handleHRVerification = async () => {
    setIsUpdatingHR(true);
    try {
      const response = await fetch(`/api/candidates/${candidateId}/hr-verification`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verified: true, notes: hrVerificationNotes || null }),
      });

      const result = await response.json();
      if (result.success) {
        toast.success("Candidate verified by HR successfully");
        setHrVerificationDialogOpen(false);
        if (onUpdate) onUpdate();
      } else {
        throw new Error(result.error || "Failed to update HR verification");
      }
    } catch (error: unknown) {
      console.error("Error updating HR verification:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to update HR verification";
      toast.error(errorMessage);
    } finally {
      setIsUpdatingHR(false);
    }
  };

  const openBankEdit = () => {
    const bank = onboardingDetails?.bankDetails;
    setEditHasBankAccount(bank?.hasBankAccount !== false);
    setEditBankDetails({
      accountHolderName: bank?.accountHolderName || "",
      accountNumber: bank?.accountNumber || "",
      ifscCode: bank?.ifscCode || "",
      bankName: bank?.bankName || "",
    });
    setEditChequeUrl(onboardingDetails?.documents?.cancelledCheque || null);
    setEditPassbookUrl(onboardingDetails?.documents?.passbookPhoto || null);
    setBankEditOpen(true);
  };

  const handleBankDocumentChange = async (
    event: ChangeEvent<HTMLInputElement>,
    docType: "cancelledCheque" | "passbookPhoto"
  ) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);
    event.target.value = "";
    setUploadingBankDoc(docType);
    try {
      const { imageUrls, error } = await uploadFiles(
        fileArray,
        `Documents/${docType}`
      );
      if (error || !imageUrls?.length) {
        toast.error(error || "Failed to upload file");
        return;
      }
      if (docType === "cancelledCheque") {
        setEditChequeUrl(imageUrls[0]);
      } else {
        setEditPassbookUrl(imageUrls[0]);
      }
      toast.success("Upload successful");
    } catch (error) {
      console.error(`Error uploading ${docType}:`, error);
      toast.error("Failed to upload file");
    } finally {
      setUploadingBankDoc(null);
    }
  };

  const handleSaveBankDetails = async () => {
    if (editHasBankAccount) {
      if (
        !editBankDetails.accountHolderName.trim() ||
        !editBankDetails.accountNumber.trim() ||
        !editBankDetails.ifscCode.trim() ||
        !editBankDetails.bankName.trim()
      ) {
        toast.error("Please fill all bank details");
        return;
      }
      if (!editChequeUrl) {
        toast.error("Please upload a cancelled cheque");
        return;
      }
    }

    setSavingBank(true);
    try {
      const response = await fetch(`/api/candidates/${candidateId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingBankUpdate: {
            hasBankAccount: editHasBankAccount,
            ...editBankDetails,
            cancelledCheque: editHasBankAccount ? editChequeUrl : null,
            passbookPhoto: editHasBankAccount ? editPassbookUrl : null,
          },
        }),
      });
      const result = await response.json();
      if (result.success) {
        toast.success("Bank details updated");
        setBankEditOpen(false);
        if (onUpdate) onUpdate();
      } else {
        throw new Error(result.error || "Failed to update bank details");
      }
    } catch (error: unknown) {
      console.error("Error updating bank details:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Failed to update bank details";
      toast.error(errorMessage);
    } finally {
      setSavingBank(false);
    }
  };

  if (!onboardingDetails) {
    return (
      <Card className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground">
          <AlertCircle className="h-4 w-4" />
          <p className="text-sm">No onboarding details available</p>
        </div>
      </Card>
    );
  }

  const formatDate = (date: string | Date | null | undefined) => {
    if (!date) return "N/A";
    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Digital signature only (the eSign image the candidate uploaded) - not the signed PDF
  const hasDigitalSignature = () => !!onboardingDetails.eSign?.signatureImage;

  const allDocumentsVerified = () => {
    if (!documentVerification) {
      return false;
    }
    // All uploaded file documents must be verified
    if (onboardingDetails.documents) {
      const docs = onboardingDetails.documents;
      const hasOldAadhar = !!docs.aadharCard;
      const hasNewAadhar = !!(docs.aadharCardFront || docs.aadharCardBack);

      const documentTypes = Object.keys(docs).filter((key) => {
        const value = docs[key as keyof typeof docs];
        if (!value || (Array.isArray(value) && value.length === 0)) return false;
        if (hasOldAadhar && (key === "aadharCardFront" || key === "aadharCardBack")) return false;
        if (hasNewAadhar && key === "aadharCard") return false;
        return true;
      });

      const allFileDocsVerified = documentTypes.every(
        (docType) => documentVerification?.[docType]?.verified === true
      );
      if (!allFileDocsVerified) return false;
    }
    // Digital signature must be verified when candidate has uploaded one
    if (hasDigitalSignature()) {
      if (documentVerification?.sign?.verified !== true) return false;
    }
    return true;
  };

  const getVerifiedCount = () => {
    let verified = 0;
    let total = 0;

    if (onboardingDetails.documents && documentVerification) {
      const docs = onboardingDetails.documents;
      const hasOldAadhar = !!docs.aadharCard;
      const hasNewAadhar = !!(docs.aadharCardFront || docs.aadharCardBack);

      const documentTypes = Object.keys(docs).filter((key) => {
        const value = docs[key as keyof typeof docs];
        if (!value || (Array.isArray(value) && value.length === 0)) return false;
        if (hasOldAadhar && (key === "aadharCardFront" || key === "aadharCardBack")) return false;
        if (hasNewAadhar && key === "aadharCard") return false;
        return true;
      });

      total = documentTypes.length;
      verified = documentTypes.filter(
        (docType) => documentVerification?.[docType]?.verified === true
      ).length;
    }

    // Include digital signature in count when candidate has uploaded one
    if (hasDigitalSignature()) {
      total += 1;
      if (documentVerification?.sign?.verified === true) verified += 1;
    }

    return { verified, total };
  };

  const { verified: verifiedCount, total: totalDocs } = getVerifiedCount();

  return (
    <div className="space-y-4">
      {/* Top Status Bar */}
      <div className="rounded-xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#1c1c1e]">
        <p className="text-base font-semibold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7]">
          {onboardingDetails.onboardingComplete
            ? "Onboarding is complete."
            : "Onboarding is still in progress."}
        </p>
        <p className="mt-1 max-w-prose text-sm leading-6 text-[#3a3a3c] dark:text-[#d1d1d6]">
          {verifiedCount} of {totalDocs} documents are verified.
          {onboardingDetails.verifiedByHR?.verified
            ? " HR has verified this file."
            : " HR has not verified this file yet."}
        </p>
        {canVerify && !onboardingDetails.verifiedByHR?.verified && onboardingDetails.onboardingComplete ? (
          <Button
            onClick={() => setHrVerificationDialogOpen(true)}
            disabled={!allDocumentsVerified()}
            className="mt-3 h-9 px-3 text-sm"
          >
            Verify
          </Button>
        ) : null}
      </div>

      {/* HR Verified Info */}
      {onboardingDetails.verifiedByHR?.verified && (
        <Card className="p-3 bg-green-50 border-green-200">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-green-600" />
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium text-green-800">Verified by HR</span>
                <span className="text-xs text-green-600">•</span>
                <span className="text-sm text-green-700">{onboardingDetails.verifiedByHR.verifiedBy || "HR Team"}</span>
                <span className="text-xs text-green-600">•</span>
                <span className="text-xs text-green-600">{formatDate(onboardingDetails.verifiedByHR.verifiedAt)}</span>
              </div>
              {onboardingDetails.verifiedByHR.notes && (
                <p className="text-xs text-green-700 mt-1">Note: {onboardingDetails.verifiedByHR.notes}</p>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Pending documents warning */}
      {canVerify && !allDocumentsVerified() && !onboardingDetails.verifiedByHR?.verified && onboardingDetails.onboardingComplete && (
        <Card className="p-3 bg-amber-50 border-amber-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <p className="text-xs text-amber-800">
                Verify all {totalDocs - verifiedCount} remaining document{totalDocs - verifiedCount > 1 ? "s" : ""} to complete HR verification.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setReuploadDialogOpen(true)}
              className="h-7 text-xs border-amber-300 text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-300 dark:hover:bg-amber-950"
            >
              <RefreshCw className="h-3 w-3 mr-1" />
              Request Re-upload
            </Button>
          </div>
        </Card>
      )}

      {/* Active Re-upload Request Banner */}
      {onboardingDetails.reuploadRequest?.isActive && (
        <Card className="p-3 bg-blue-50 border-blue-200">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <Mail className="h-4 w-4 text-blue-600 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-blue-800">
                  Document Re-upload Requested
                </p>
                <p className="text-xs text-blue-600 mt-1">
                  Requested by {onboardingDetails.reuploadRequest.requestedBy} on{" "}
                  {formatDate(onboardingDetails.reuploadRequest.requestedAt)}
                </p>
                {onboardingDetails.reuploadRequest.reason && (
                  <p className="text-xs text-blue-700 mt-1 italic">
                    Reason: {onboardingDetails.reuploadRequest.reason}
                  </p>
                )}
                <div className="flex flex-wrap gap-1 mt-2">
                  {onboardingDetails.reuploadRequest.requestedDocuments?.map((doc) => (
                    <Badge key={doc} variant="outline" className="text-[10px] bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800">
                      {getOnboardingDocumentLabel(doc)}
                    </Badge>
                  ))}
                </div>
                <p className="text-xs text-blue-500 mt-2">
                  ⏰ Expires: {formatDate(onboardingDetails.reuploadRequest.tokenExpiresAt)}
                  {onboardingDetails.reuploadRequest.emailSentAt && (
                    <span className="ml-2">• Email sent: {formatDate(onboardingDetails.reuploadRequest.emailSentAt)}</span>
                  )}
                </p>
              </div>
            </div>
            {canVerify && (
              <Button
                size="sm"
                variant="ghost"
                onClick={handleCancelReupload}
                className="h-7 text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-100 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:bg-blue-950"
              >
                Cancel Request
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,13fr)]">
        {/* Left Column - Personal & Role Info */}
        <div className="min-w-0 space-y-3 sm:space-y-4">
          {/* Role & Selection Details */}
          {selectionDetails && (
            <Card className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <Briefcase className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">Role Details</h3>
              </div>
              <div className="space-y-0">
                <InfoRow label="Designation" value={selectionDetails.role} />
                <InfoRow label="Date of joining" value={selectionDetails.trainingDate} />
                <InfoRow label="Working hours" value={selectionDetails.workingHours} />
                <InfoRow
                  label="Probation"
                  value={
                    selectionDetails.probationMonths
                      ? `${selectionDetails.probationMonths} months`
                      : undefined
                  }
                />
                <InfoRow label="Annual CTC" value={selectionDetails.salary} />
                <InfoRow label="Position Type" value={selectionDetails.positionType} />
                <InfoRow
                  label="Trainer"
                  value={
                    selectionDetails.trainerName ||
                    (selectionDetails.trainerId
                      ? String(selectionDetails.trainerId)
                      : undefined)
                  }
                />
                <InfoRow label="Training Period" value={selectionDetails.trainingPeriod} />
                <InfoRow label="Training Time" value={selectionDetails.duration} />
                <InfoRow label="Intern Duration" value={selectionDetails.internDuration} />
              </div>
            </Card>
          )}

          {/* Personal Details */}
          {onboardingDetails.personalDetails && (
            <Card className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <User className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">Personal Details</h3>
              </div>
              <div className="space-y-0">
                <InfoRow label="Date of Birth" value={onboardingDetails.personalDetails.dateOfBirth} />
                <InfoRow label="Gender" value={onboardingDetails.personalDetails.gender} />
                <InfoRow label="Nationality" value={onboardingDetails.personalDetails.nationality} />
                <InfoRow label="Father's Name" value={onboardingDetails.personalDetails.fatherName} />
                {onboardingDetails.personalDetails.aadhaarNumber && (
                  <InfoRow 
                    label="Aadhaar Number" 
                    value={canVerify 
                      ? onboardingDetails.personalDetails.aadhaarNumber.replace(/(\d{4})/g, '$1 ').trim()
                      : `XXXX XXXX ${onboardingDetails.personalDetails.aadhaarNumber.slice(-4)}`
                    } 
                    mono 
                  />
                )}
                {onboardingDetails.personalDetails.panNumber && (
                  <InfoRow 
                    label="PAN Number" 
                    value={canVerify 
                      ? onboardingDetails.personalDetails.panNumber
                      : `${onboardingDetails.personalDetails.panNumber.slice(0, 2)}****${onboardingDetails.personalDetails.panNumber.slice(-2)}`
                    } 
                    mono 
                  />
                )}
              </div>
            </Card>
          )}

          {/* Bank Details */}
          <Card className="p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">Bank Details</h3>
                </div>
                {canVerify && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11"
                    onClick={openBankEdit}
                  >
                    <PenLine className="h-3.5 w-3.5 mr-1.5" />
                    Edit
                  </Button>
                )}
              </div>
              {onboardingDetails.bankDetails?.hasBankAccount === false ? (
                <p className="text-sm text-muted-foreground">
                  Candidate does not have a bank account.
                </p>
              ) : (
              <div className="space-y-0">
                <InfoRow label="Account Holder" value={onboardingDetails.bankDetails?.accountHolderName} />
                <MaskedInfoRow
                  label="Account Number"
                  value={onboardingDetails.bankDetails?.accountNumber}
                />
                <InfoRow label="IFSC Code" value={onboardingDetails.bankDetails?.ifscCode} mono />
                <InfoRow label="Bank Name" value={onboardingDetails.bankDetails?.bankName} />
              </div>
              )}
            </Card>

          {/* Experience Details */}
          {onboardingDetails.yearsOfExperience && (
            <Card className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <Briefcase className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">Work Experience</h3>
              </div>
              <div className="space-y-0">
                <InfoRow 
                  label="Years of Experience" 
                  value={onboardingDetails.yearsOfExperience} 
                />
                {onboardingDetails.companies?.some((company) => company.companyName?.trim()) && (
                  <div className="mt-3 pt-3 border-t">
                    <p className="text-xs font-medium text-muted-foreground mb-2">Companies:</p>
                    {onboardingDetails.companies.filter((company) => company.companyName?.trim()).map((company, index) => (
                      <div key={index} className="mb-3 last:mb-0 p-2 bg-muted/30 rounded text-xs">
                        <p className="font-medium">{company.companyName || `Company ${index + 1}`}</p>
                        {company.yearsInCompany && <p className="text-muted-foreground">Years in Company: {company.yearsInCompany}</p>}
                        {company.hrPhone && <p className="text-muted-foreground">HR Phone: {company.hrPhone}</p>}
                        {company.hrEmail && <p className="text-muted-foreground">HR Email: {company.hrEmail}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* E-Signature */}
          {onboardingDetails.eSign?.signatureImage && (
            <Card className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <PenLine className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">Digital Signature</h3>
              </div>
              <div className="border rounded-lg p-3 bg-muted/30">
                <img
                  src={onboardingDetails.eSign.signatureImage}
                  alt="Digital Signature"
                  className="max-h-16 w-auto"
                />
              </div>
              <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                <Calendar className="h-3 w-3" />
                <span>Signed: {formatDate(onboardingDetails.eSign.signedAt)}</span>
              </div>
            </Card>
          )}

          {/* Signed PDF Document - CRITICAL: This is the authoritative document after signing */}
          {onboardingDetails.signedPdfUrl && (
            <Card className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <FileText className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">Signed Onboarding Document</h3>
                <Badge variant="outline" className="text-[10px] bg-green-50 text-green-700 border-green-200 dark:bg-green-950 dark:text-green-300 dark:border-green-800">
                  Signed
                </Badge>
              </div>
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  This is the final signed onboarding document. Once signed, this version is authoritative.
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.open(onboardingDetails.signedPdfUrl, "_blank")}
                    className="h-8"
                  >
                    <Eye className="h-3.5 w-3.5 mr-1.5" />
                    View PDF
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const a = document.createElement("a");
                      a.href = onboardingDetails.signedPdfUrl!;
                      a.download = `ZIPL-Service-Agreement-${candidateId}-Signed.pdf`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                    }}
                    className="h-8"
                  >
                    <Download className="h-3.5 w-3.5 mr-1.5" />
                    Download
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>

        {/* Right Column - Documents */}
        <Card className="min-w-0 p-3 sm:p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Documents</h3>
            </div>
            <Badge 
              variant="outline" 
              className={`text-[10px] ${
                verifiedCount === totalDocs
                  ? "bg-green-50 text-green-700 border-green-200 dark:bg-green-950 dark:text-green-300 dark:border-green-800"
                  : ""
              }`}
            >
              {verifiedCount}/{totalDocs} verified
            </Badge>
          </div>

          {((onboardingDetails.documents && Object.keys(onboardingDetails.documents).length > 0) || hasDigitalSignature()) && (() => {
            // Filter documents: only show uploaded ones
            // Handle backward compatibility: if aadharCard exists, don't show front/back, and vice versa
            const docs = onboardingDetails.documents || {};
            const hasOldAadhar = !!docs.aadharCard;
            const hasNewAadhar = !!(docs.aadharCardFront || docs.aadharCardBack);
            
            const filteredDocs = Object.entries(docs).filter(([key, value]) => {
              // Only show documents that are uploaded
              if (!value || (Array.isArray(value) && value.length === 0)) {
                return false;
              }
              
              // Handle Aadhar backward compatibility
              if (hasOldAadhar) {
                // If old aadharCard exists, hide new front/back
                if (key === "aadharCardFront" || key === "aadharCardBack") {
                  return false;
                }
              } else if (hasNewAadhar) {
                // If new front/back exists, hide old aadharCard
                if (key === "aadharCard") {
                  return false;
                }
              }
              
              return true;
            });

            return (
              <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:grid-cols-3">
                {filteredDocs.map(([key, value]) => {
                  return (
                    <DocumentVerification
                      key={key}
                      documentType={key}
                      documentUrl={value || null}
                      verified={documentVerification?.[key]?.verified || false}
                      verifiedBy={documentVerification?.[key]?.verifiedBy || null}
                      verifiedAt={documentVerification?.[key]?.verifiedAt || null}
                      canVerify={canVerify}
                      onVerifyChange={handleDocumentVerify}
                      label={getOnboardingDocumentLabel(key)}
                    />
                  );
                })}
                {/* Digital signature (eSign image) must be verified before HR verification can complete */}
                {hasDigitalSignature() && (
                  <DocumentVerification
                    key="sign"
                    documentType="sign"
                    documentUrl={onboardingDetails.eSign?.signatureImage || null}
                    verified={documentVerification?.sign?.verified || false}
                    verifiedBy={documentVerification?.sign?.verifiedBy || null}
                    verifiedAt={documentVerification?.sign?.verifiedAt || null}
                    canVerify={canVerify}
                    onVerifyChange={handleDocumentVerify}
                    label={getOnboardingDocumentLabel("sign")}
                  />
                )}
              </div>
            );
          })()}
        </Card>
      </div>

      {/* HR Verification Dialog */}
      <Dialog open={hrVerificationDialogOpen} onOpenChange={setHrVerificationDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Complete HR Verification</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center gap-2 text-green-800">
                <CheckCircle2 className="h-4 w-4" />
                <span className="text-sm font-medium">All documents verified</span>
              </div>
              <p className="text-xs text-green-700 mt-1">
                {totalDocs} document{totalDocs > 1 ? "s" : ""} have been reviewed and verified.
              </p>
            </div>
            <div>
              <Label htmlFor="notes" className="text-sm">Verification Notes (Optional)</Label>
              <Textarea
                id="notes"
                value={hrVerificationNotes}
                onChange={(e) => setHrVerificationNotes(e.target.value)}
                placeholder="Add any notes about this verification..."
                className="mt-1.5 text-sm"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setHrVerificationDialogOpen(false)}
              disabled={isUpdatingHR}
              size="sm"
            >
              Cancel
            </Button>
            <Button
              onClick={handleHRVerification}
              disabled={isUpdatingHR}
              size="sm"
            >
              {isUpdatingHR ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                  Complete Verification
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Re-upload Request Dialog */}
      <Dialog open={reuploadDialogOpen} onOpenChange={(open) => {
        if (!open) resetReuploadDialog();
        else setReuploadDialogOpen(true);
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Request Document Re-upload</DialogTitle>
            <DialogDescription>
              Select documents that need to be re-uploaded by the candidate due to clarity or format issues.
            </DialogDescription>
          </DialogHeader>
          
          {!reuploadLink ? (
            <>
              <div className="space-y-4 py-2">
                <div>
                  <Label className="text-sm font-medium mb-2 block">Select Documents to Re-upload</Label>
                  <div className="space-y-2 max-h-[200px] overflow-y-auto border rounded-lg p-3">
                    {onboardingDetails?.documents && (() => {
                      const docs = onboardingDetails.documents;
                      const hasOldAadhar = !!docs.aadharCard;
                      const hasNewAadhar = !!(docs.aadharCardFront || docs.aadharCardBack);
                      
                      // Filter: only show uploaded documents
                      // Handle backward compatibility for Aadhar
                      const availableDocs = Object.entries(docs).filter(([key, value]) => {
                        // Skip if not uploaded
                        if (!value || (Array.isArray(value) && value.length === 0)) {
                          return false;
                        }
                        
                        // Handle Aadhar backward compatibility
                        if (hasOldAadhar) {
                          // If old aadharCard exists, hide new front/back
                          if (key === "aadharCardFront" || key === "aadharCardBack") {
                            return false;
                          }
                        } else if (hasNewAadhar) {
                          // If new front/back exists, hide old aadharCard
                          if (key === "aadharCard") {
                            return false;
                          }
                        }
                        
                        return true;
                      });

                      // If old aadharCard exists, replace it with front/back options
                      const docOptions: Array<{ key: string; label: string; isVerified: boolean }> = [];
                      
                      availableDocs.forEach(([key, value]) => {
                        if (key === "aadharCard") {
                          // Replace old aadharCard with front and back options
                          // Check if old aadharCard is verified - if so, both front/back are considered verified
                          const oldAadharVerified = documentVerification?.aadharCard?.verified || false;
                          
                          docOptions.push({
                            key: "aadharCardFront",
                            label: getOnboardingDocumentLabel("aadharCardFront"),
                            isVerified: oldAadharVerified || (documentVerification?.aadharCardFront?.verified || false),
                          });
                          docOptions.push({
                            key: "aadharCardBack",
                            label: getOnboardingDocumentLabel("aadharCardBack"),
                            isVerified: oldAadharVerified || (documentVerification?.aadharCardBack?.verified || false),
                          });
                        } else {
                          docOptions.push({
                            key,
                            label: getOnboardingDocumentLabel(key),
                            isVerified: documentVerification?.[key]?.verified || false,
                          });
                        }
                      });

                      if (
                        onboardingDetails.bankDetails?.hasBankAccount !== false &&
                        !docOptions.some((option) => option.key === "cancelledCheque")
                      ) {
                        docOptions.push({
                          key: "cancelledCheque",
                          label: `${getOnboardingDocumentLabel("cancelledCheque")} (not uploaded)`,
                          isVerified: false,
                        });
                      }

                      if (
                        onboardingDetails.bankDetails?.hasBankAccount !== false &&
                        !docOptions.some((option) => option.key === "passbookPhoto")
                      ) {
                        docOptions.push({
                          key: "passbookPhoto",
                          label: `${getOnboardingDocumentLabel("passbookPhoto")} (not uploaded)`,
                          isVerified: false,
                        });
                      }

                      return docOptions.map(({ key, label, isVerified }) => (
                        <div key={key} className="flex items-center gap-3">
                          <Checkbox
                            id={`doc-${key}`}
                            checked={selectedDocuments.includes(key)}
                            onCheckedChange={() => toggleDocumentSelection(key)}
                          />
                          <label
                            htmlFor={`doc-${key}`}
                            className="text-sm flex-1 cursor-pointer flex items-center justify-between"
                          >
                            <span>{label}</span>
                            {isVerified ? (
                              <Badge variant="outline" className="text-[10px] bg-green-50 text-green-700 border-green-200 dark:bg-green-950 dark:text-green-300 dark:border-green-800">
                                Verified
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800">
                                Pending
                              </Badge>
                            )}
                          </label>
                        </div>
                      ));
                    })()}
                  </div>
                  {selectedDocuments.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-2">
                      {selectedDocuments.length} document{selectedDocuments.length > 1 ? "s" : ""} selected
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="reupload-reason" className="text-sm">Reason for Re-upload (Optional)</Label>
                  <Textarea
                    id="reupload-reason"
                    value={reuploadReason}
                    onChange={(e) => setReuploadReason(e.target.value)}
                    placeholder="e.g., Documents are blurry, text not readable, wrong document uploaded..."
                    className="mt-1.5 text-sm"
                    rows={2}
                  />
                </div>
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-xs text-blue-800">
                    <strong>Note:</strong> An email will be sent to the candidate with a secure link to re-upload the selected documents. The link will expire in 7 days.
                  </p>
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button
                  variant="outline"
                  onClick={resetReuploadDialog}
                  disabled={isRequestingReupload}
                  size="sm"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleRequestReupload}
                  disabled={isRequestingReupload || selectedDocuments.length === 0}
                  size="sm"
                >
                  {isRequestingReupload ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Mail className="h-3.5 w-3.5 mr-1.5" />
                      Send Request
                    </>
                  )}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <div className="space-y-4 py-2">
                <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                  <div className="flex items-center gap-2 text-green-800">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="text-sm font-medium">Re-upload request sent!</span>
                  </div>
                  <p className="text-xs text-green-700 mt-1">
                    The candidate has been notified via email.
                  </p>
                </div>
                <div>
                  <Label className="text-sm">Re-upload Link</Label>
                  <div className="flex gap-2 mt-1.5">
                    <input
                      type="text"
                      value={reuploadLink}
                      readOnly
                      className="flex-1 text-xs px-3 py-2 border rounded-md bg-muted/30 font-mono"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(reuploadLink)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open(reuploadLink, "_blank")}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={resetReuploadDialog} size="sm">
                  Done
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={bankEditOpen} onOpenChange={setBankEditOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit bank details</DialogTitle>
            <DialogDescription>
              Update the salary account or mark that this person does not have a bank account.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <label
              htmlFor="edit-no-bank-account"
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-3"
            >
              <Checkbox
                id="edit-no-bank-account"
                className="mt-0.5"
                checked={!editHasBankAccount}
                onCheckedChange={(checked) => {
                  setEditHasBankAccount(!Boolean(checked));
                }}
              />
              <span className="text-sm">Does not have a bank account</span>
            </label>
            {editHasBankAccount ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-account-holder">Account holder</Label>
                    <Input
                      id="edit-account-holder"
                      value={editBankDetails.accountHolderName}
                      onChange={(e) =>
                        setEditBankDetails((prev) => ({
                          ...prev,
                          accountHolderName: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-account-number">Account number</Label>
                    <Input
                      id="edit-account-number"
                      value={editBankDetails.accountNumber}
                      onChange={(e) =>
                        setEditBankDetails((prev) => ({
                          ...prev,
                          accountNumber: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-ifsc">IFSC code</Label>
                    <Input
                      id="edit-ifsc"
                      value={editBankDetails.ifscCode}
                      onChange={(e) =>
                        setEditBankDetails((prev) => ({
                          ...prev,
                          ifscCode: e.target.value.toUpperCase(),
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-bank-name">Bank name</Label>
                    <Input
                      id="edit-bank-name"
                      value={editBankDetails.bankName}
                      onChange={(e) =>
                        setEditBankDetails((prev) => ({
                          ...prev,
                          bankName: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
                <OnboardingDocumentDropzone
                  id="edit-cancelledCheque"
                  label="Cancelled cheque"
                  file={
                    editChequeUrl
                      ? { url: editChequeUrl, name: "Cancelled Cheque" }
                      : null
                  }
                  uploading={uploadingBankDoc === "cancelledCheque"}
                  hint='Write “CANCELLED” across a cheque of this account.'
                  onChange={(e) => handleBankDocumentChange(e, "cancelledCheque")}
                />
                <OnboardingDocumentDropzone
                  id="edit-passbookPhoto"
                  label="Passbook photo"
                  file={
                    editPassbookUrl
                      ? { url: editPassbookUrl, name: "Passbook photo" }
                      : null
                  }
                  uploading={uploadingBankDoc === "passbookPhoto"}
                  required={false}
                  hint="Optional."
                  onChange={(e) => handleBankDocumentChange(e, "passbookPhoto")}
                />
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setBankEditOpen(false)}
              disabled={savingBank}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void handleSaveBankDetails()}
              disabled={savingBank || Boolean(uploadingBankDoc)}
            >
              {savingBank ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {emailPreview.previewDialog}
    </div>
  );
}
