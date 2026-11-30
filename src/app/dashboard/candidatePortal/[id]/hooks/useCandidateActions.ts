import { useState } from "react";
import axios from "@/util/axios";
import { toast } from "sonner";
import { Candidate } from "../types";
import { SelectionData } from "../../components/select-candidate-dialog";
import { ShortlistData } from "../../components/shortlist-candidate-dialog";
import { RejectionData } from "../../components/reject-candidate-dialog";

export function useCandidateActions(
  candidateId: string,
  onSuccess?: (updatedCandidate: Candidate) => void
) {
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectCandidate = async (
    data: SelectionData,
    customEmail?: { subject: string; html: string }
  ) => {
    setActionLoading(true);
    setError(null);
    try {
      const response = await axios.post(
        `/api/candidates/${candidateId}/action`,
        {
          status: "selected",
          selectionDetails: {
            positionType: data.positionType,
            trainingDate: data.dateOfJoining,
            role: data.role,
            salary: data.annualCtc,
            workingHours: data.workingHours,
            ...(data.probationMonths ? { probationMonths: data.probationMonths } : {}),
            ...(data.trainerId
              ? {
                  trainerId: data.trainerId,
                  trainerName: data.trainerName || null,
                }
              : {}),
          },
          ...(customEmail && {
            customEmailSubject: customEmail.subject,
            customEmailHtml: customEmail.html,
          }),
        }
      );

      const result = response.data;
      if (result.success) {
        onSuccess?.(result.data);
        return { success: true, data: result.data };
      } else {
        const errorMsg = result.error || "Failed to select candidate";
        setError(errorMsg);
        toast.error(errorMsg);
        return { success: false, error: errorMsg };
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || "An error occurred while selecting the candidate";
      setError(errorMsg);
      toast.error(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setActionLoading(false);
    }
  };

  const handleShortlistCandidate = async (
    data: ShortlistData,
    customEmail?: { subject: string; html: string }
  ) => {
    setActionLoading(true);
    setError(null);
    try {
      const response = await axios.post(
        `/api/candidates/${candidateId}/action`,
        {
          status: "shortlisted",
          shortlistDetails: {
            suitableRoles: data.suitableRoles,
            notes: data.notes,
          },
          ...(customEmail && {
            customEmailSubject: customEmail.subject,
            customEmailHtml: customEmail.html,
          }),
        }
      );

      const result = response.data;
      if (result.success) {
        onSuccess?.(result.data);
        return { success: true, data: result.data };
      } else {
        const errorMsg = result.error || "Failed to shortlist candidate";
        setError(errorMsg);
        toast.error(errorMsg);
        return { success: false, error: errorMsg };
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || "An error occurred while shortlisting the candidate";
      setError(errorMsg);
      toast.error(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectCandidate = async (
    data: RejectionData,
    customEmail?: { subject: string; html: string }
  ) => {
    setActionLoading(true);
    setError(null);
    try {
      const response = await axios.post(
        `/api/candidates/${candidateId}/action`,
        {
          status: "rejected",
          rejectionDetails: {
            reason: data.reason,
          },
          ...(customEmail && {
            customEmailSubject: customEmail.subject,
            customEmailHtml: customEmail.html,
          }),
        }
      );

      const result = response.data;
      if (result.success) {
        onSuccess?.(result.data);
        return { success: true, data: result.data };
      } else {
        const errorMsg = result.error || "Failed to reject candidate";
        setError(errorMsg);
        toast.error(errorMsg);
        return { success: false, error: errorMsg };
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || "An error occurred while rejecting the candidate";
      setError(errorMsg);
      toast.error(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectFromOnboarding = async (
    data: RejectionData,
    customEmail?: { subject: string; html: string }
  ) => {
    setActionLoading(true);
    setError(null);
    try {
      const response = await axios.post(
        `/api/candidates/${candidateId}/action`,
        {
          status: "rejected",
          rejectionDetails: {
            reason: data.reason,
          },
          isOnboardingRejection: true,
          ...(customEmail && {
            customEmailSubject: customEmail.subject,
            customEmailHtml: customEmail.html,
          }),
        }
      );

      const result = response.data;
      if (result.success) {
        onSuccess?.(result.data);
        return { success: true, data: result.data };
      } else {
        const errorMsg = result.error || "Failed to reject from onboarding";
        setError(errorMsg);
        toast.error(errorMsg);
        return { success: false, error: errorMsg };
      }
    } catch (err: unknown) {
      const errorMsg =
        axios.isAxiosError(err) &&
        typeof err.response?.data === "object" &&
        err.response?.data &&
        "error" in err.response.data &&
        typeof err.response.data.error === "string"
          ? err.response.data.error
          : "An error occurred while rejecting from onboarding";
      setError(errorMsg);
      toast.error(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setActionLoading(false);
    }
  };

  const handleDiscontinueTraining = async (
    data: RejectionData,
    customEmail?: { subject: string; html: string }
  ) => {
    setActionLoading(true);
    setError(null);
    try {
      const response = await axios.post(
        `/api/candidates/${candidateId}/action`,
        {
          status: "rejected",
          rejectionDetails: {
            reason: data.reason,
          },
          isTrainingDiscontinuation: true,
          ...(customEmail && {
            customEmailSubject: customEmail.subject,
            customEmailHtml: customEmail.html,
          }),
        }
      );

      const result = response.data;
      if (result.success) {
        onSuccess?.(result.data);
        return { success: true, data: result.data };
      } else {
        const errorMsg = result.error || "Failed to discontinue training";
        setError(errorMsg);
        toast.error(errorMsg);
        return { success: false, error: errorMsg };
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || "An error occurred while discontinuing training";
      setError(errorMsg);
      toast.error(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setActionLoading(false);
    }
  };

  const handleOnboarding = async (
    customEmail?: { subject: string; html: string }
  ) => {
    setActionLoading(true);
    setError(null);
    try {
      const response = await axios.post(
        `/api/candidates/${candidateId}/action`,
        {
          status: "onboarding",
          ...(customEmail && {
            customEmailSubject: customEmail.subject,
            customEmailHtml: customEmail.html,
          }),
        }
      );
      const result = response.data;
      if (result.success) {
        onSuccess?.(result.data);
        return { success: true, data: result.data };
      } else {
        const errorMsg = result.error || "Failed to update candidate";
        setError(errorMsg);
        toast.error(errorMsg);
        return { success: false, error: errorMsg };
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || "An error occurred while updating the candidate";
      setError(errorMsg);
      toast.error(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setActionLoading(false);
    }
  };

  return {
    actionLoading,
    error,
    handleSelectCandidate,
    handleShortlistCandidate,
    handleRejectCandidate,
    handleRejectFromOnboarding,
    handleDiscontinueTraining,
    handleOnboarding,
  };
}

