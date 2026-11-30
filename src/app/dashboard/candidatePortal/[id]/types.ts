export interface Candidate {
  _id: string;
  name: string;
  email: string;
  phone: string;
  position: string;
  department?: string;
  departmentId?: string | null;
  jobPositionId?: string | null;
  employmentType?: "fulltime" | "intern" | null;
  experience: number;
  address: string;
  city: string;
  country: string;
  college?: string;
  officeLocation?: string | null;
  officeAddressId?:
    | string
    | {
        _id: string;
        name: string;
        city: string;
        formattedAddress?: string;
        addressLine1?: string;
      }
    | null;
  coverLetter?: string;
  linkedin?: string;
  portfolio?: string;
  socials?: string;
  referralSource?: string;
  resumeUrl: string;
  photoUrl?: string;
  status: "pending"|"interview"|"shortlisted"|"selected"|"rejected"|"onboarding";
  createdAt: string;
  isImportant?: boolean;
  interviewAttendance?: "appeared" | "not_appeared" | null;
  /** Present after Create Employee succeeds */
  employeeId?: string | null;
  employedAt?: string | null;
  // Additional documents uploaded by HR/admin
  additionalDocuments?: Array<{
    name: string;
    url: string;
    uploadedAt: string | Date;
    uploadedBy?: string | null;
  }>;
  interviewDetails?: {
    scheduledDate?: string;
    scheduledTime?: string;
    interviewMode?: "physical" | "virtual" | null;
    officeAddressId?: string | null;
    officeName?: string | null;
    scheduledBy?: string;
    scheduledAt?: string;
    interviewerEmployeeId?: string | null;
    interviewerName?: string | null;
    interviewerEmail?: string | null;
    googleEventId?: string | null;
    googleMeetLink?: string | null;
    calendarSyncError?: string | null;
    notes?: string;
    remarks?: {
      experienceValidation?: string;
      motherTongueInfluence?: string;
      englishSpeaking?: string;
      understandingScale?: string;
      listeningSkills?: string;
      basicProfessionalism?: string;
      stabilitySignals?: string;
      salaryExpectations?: string;
      hrNotes?: string;
      evaluatedBy?: string;
      evaluatedAt?: string;
      lastUpdatedBy?: string;
      lastUpdatedAt?: string;
    };
    rescheduleRequest?: {
      requestedDate?: string;
      requestedTime?: string;
      reason?: string;
      requestedAt?: string;
      status?: "pending" | "approved" | "rejected";
      reviewedBy?: string;
      reviewedAt?: string;
      token?: string;
    };
  };
  secondRoundInterviewDetails?: {
    scheduledDate?: string;
    scheduledTime?: string;
    interviewMode?: "physical" | "virtual" | null;
    officeAddressId?: string | null;
    officeName?: string | null;
    scheduledBy?: string;
    scheduledAt?: string;
    interviewerEmployeeId?: string | null;
    interviewerName?: string | null;
    interviewerEmail?: string | null;
    googleEventId?: string | null;
    googleMeetLink?: string | null;
    calendarSyncError?: string | null;
    notes?: string;
    rescheduleRequest?: {
      requestedDate?: string;
      requestedTime?: string;
      reason?: string;
      requestedAt?: string;
      status?: "pending" | "approved" | "rejected";
      reviewedBy?: string;
      reviewedAt?: string;
      token?: string;
    };
  };
  selectionDetails?: {
    positionType: "fulltime" | "intern";
    duration: string;
    internDuration?: string;
    trainingPeriod?: string;
    trainingDate?: string; // Date of joining (YYYY-MM-DD)
    workingHours?: string;
    probationMonths?: 3 | 6 | null;
    role: string;
    salary?: string;
    offerLetterSent?: boolean;
    offerLetterSentAt?: string;
    offerLetterSigningLink?: string;
    unsignedOfferLetterPdfUrl?: string;
    signedOfferLetterPdfUrl?: string;
    signedSalaryAnnexurePdfUrl?: string;
    salaryAnnexureSent?: boolean;
    offerLetterSigned?: boolean;
    offerLetterSignedAt?: string;
    signedDocumentsEmailSentAt?: string;
  };
  shortlistDetails?: {
    suitableRoles: string[];
    notes?: string;
  };
  rejectionDetails?: {
    reason: string;
    category?: "pipeline" | "training" | "onboarding" | null;
  };
  onboardingDetails?: {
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
      signedAt?: string;
    };
    termsAccepted?: boolean;
    termsAcceptedAt?: string;
    onboardingComplete?: boolean;
    completedAt?: string | Date;
    signedPdfUrl?: string;
    verifiedByHR?: {
      verified: boolean;
      verifiedBy?: string | null;
      verifiedAt?: Date | string | null;
      notes?: string | null;
    };
    resignatureRequest?: {
      agreementType: string;
      token: string;
      tokenExpiresAt: string;
      requestedBy: string;
      requestedAt: string;
      reason?: string | null;
      isActive: boolean;
      emailSentAt?: string | null;
    };
  };
  trainingAgreementDetails?: {
    signingLink?: string;
    eSign?: {
      signatureImage?: string;
      signedAt?: string;
    };
    signedPdfUrl?: string;
    signedHrPoliciesPdfUrl?: string;
    hrPoliciesSignedAt?: string;
    signedLetterOfIntentPdfUrl?: string;
    letterOfIntentSigningDate?: string;
    agreementAccepted?: boolean;
    agreementAcceptedAt?: string;
    agreementComplete?: boolean;
    completedAt?: string;
    resignatureRequest?: {
      agreementType: string;
      token: string;
      tokenExpiresAt: string;
      requestedBy: string;
      requestedAt: string;
      reason?: string | null;
      isActive: boolean;
      emailSentAt?: string | null;
    };
  };
}

