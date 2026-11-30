import { Schema, model, models } from "mongoose";

const CandidateSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    experience: { type: Number, required: true },
    address: { type: String, required: true },
    city: { type: String, required: true },
    gender: { type: String, enum: ["Male", "Female", "Other", "Prefer not to say"], default: null },
    country: { type: String, required: true },
    college: { type: String, required: true },
    /** Preferred office location chosen on the public application form (e.g. Kanpur, Noida). */
    officeLocation: { type: String, default: null },
    /** Reference to managed OfficeAddress used in HR PDFs and interview emails. */
    officeAddressId: {
      type: Schema.Types.ObjectId,
      ref: "OfficeAddress",
      default: null,
      index: true,
    },
    position: { type: String, required: true },
    /** Snapshot of the department name at application time. */
    department: { type: String, default: "" },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      default: null,
      index: true,
    },
    jobPositionId: {
      type: Schema.Types.ObjectId,
      ref: "JobPosition",
      default: null,
      index: true,
    },
    jobOpeningId: {
      type: Schema.Types.ObjectId,
      ref: "JobOpening",
      default: null,
      index: true,
    },
    employmentType: {
      type: String,
      enum: ["fulltime", "intern"],
      default: null,
    },
    coverLetter: { type: String },
    linkedin: { type: String },
    portfolio: { type: String },
    /** Other social profile links, one per line. */
    socials: { type: String, default: "" },
    /** How the applicant heard about the role. */
    referralSource: { type: String, default: "" },
    resumeUrl: { type: String, required: true },
    photoUrl: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "interview", "shortlisted", "selected", "rejected", "onboarding"],
      default: "pending",
    },
    // Date tracking for different stages
    selectedForTrainingAt: { type: Date, default: null }, // When candidate was selected for training
    onboardingStartedAt: { type: Date, default: null }, // When onboarding process started
    interviewDetails: {
      scheduledDate: { type: Date, default: null },
      scheduledTime: { type: String, default: null },
      /** physical = in-office, virtual = online */
      interviewMode: {
        type: String,
        enum: ["physical", "virtual"],
        default: null,
      },
      /** Office for physical interviews (ref OfficeAddress) */
      officeAddressId: {
        type: Schema.Types.ObjectId,
        ref: "OfficeAddress",
        default: null,
      },
      /** Snapshot of office name at schedule time (for display/email history) */
      officeName: { type: String, default: null },
      scheduledBy: { type: String, default: null },
      scheduledAt: { type: Date, default: null },
      interviewerEmployeeId: {
        type: Schema.Types.ObjectId,
        ref: "Employees",
        default: null,
      },
      interviewerName: { type: String, default: null },
      interviewerEmail: { type: String, default: null },
      googleEventId: { type: String, default: null },
      googleMeetLink: { type: String, default: null },
      calendarSyncError: { type: String, default: null },
      notes: { type: String, default: null },
      remarks: {
        experienceValidation: { type: String, default: null },
        motherTongueInfluence: { type: String, default: null },
        englishSpeaking: { type: String, default: null },
        understandingScale: { type: String, default: null },
        listeningSkills: { type: String, default: null },
        basicProfessionalism: { type: String, default: null },
        stabilitySignals: { type: String, default: null },
        salaryExpectations: { type: String, default: null },
        hrNotes: { type: String, default: null },
        evaluatedBy: { type: String, default: null },
        evaluatedAt: { type: Date, default: null },
        lastUpdatedBy: { type: String, default: null },
        lastUpdatedAt: { type: Date, default: null },
      },
      rescheduleRequest: {
        requestedDate: { type: String, default: null },
        requestedTime: { type: String, default: null },
        reason: { type: String, default: null },
        requestedAt: { type: Date, default: null },
        status: { type: String, enum: ["pending", "approved", "rejected"], default: null },
        reviewedBy: { type: String, default: null },
        reviewedAt: { type: Date, default: null },
        token: { type: String, default: null },
      },
    },
    secondRoundInterviewDetails: {
      scheduledDate: { type: Date, default: null },
      scheduledTime: { type: String, default: null },
      /** physical = in-office, virtual = online */
      interviewMode: {
        type: String,
        enum: ["physical", "virtual"],
        default: null,
      },
      /** Office for physical interviews (ref OfficeAddress) */
      officeAddressId: {
        type: Schema.Types.ObjectId,
        ref: "OfficeAddress",
        default: null,
      },
      /** Snapshot of office name at schedule time (for display/email history) */
      officeName: { type: String, default: null },
      scheduledBy: { type: String, default: null },
      scheduledAt: { type: Date, default: null },
      interviewerEmployeeId: {
        type: Schema.Types.ObjectId,
        ref: "Employees",
        default: null,
      },
      interviewerName: { type: String, default: null },
      interviewerEmail: { type: String, default: null },
      googleEventId: { type: String, default: null },
      googleMeetLink: { type: String, default: null },
      calendarSyncError: { type: String, default: null },
      notes: { type: String, default: null },
      rescheduleRequest: {
        requestedDate: { type: String, default: null },
        requestedTime: { type: String, default: null },
        reason: { type: String, default: null },
        requestedAt: { type: Date, default: null },
        status: { type: String, enum: ["pending", "approved", "rejected"], default: null },
        reviewedBy: { type: String, default: null },
        reviewedAt: { type: Date, default: null },
        token: { type: String, default: null },
      },
    },
    selectionDetails: {
      positionType: {
        type: String,
        enum: ["fulltime", "intern"],
        default: null,
      },
      duration: { type: String, default: null }, // Daily training time slot (e.g. 12:00 pm to 4:00 pm)
      internDuration: { type: String, default: null }, // Internship length (e.g. 3 months)
      trainingPeriod: { type: String, default: null },
      trainingDate: { type: String, default: null }, // Date of joining (YYYY-MM-DD)
      workingHours: { type: String, default: null },
      /** Full-time probation chosen by HR. 3 or 6 months. Interns leave this empty. */
      probationMonths: { type: Number, enum: [3, 6], default: null },
      role: { type: String, default: null },
      salary: { type: String, default: null }, // Annual CTC
      /** Optional onboarding trainer (employee marked isTrainer). Copied to employee on create. */
      trainerId: {
        type: Schema.Types.ObjectId,
        ref: "Employees",
        default: null,
      },
      trainerName: { type: String, default: null },
      offerLetterSent: { type: Boolean, default: false },
      offerLetterSentAt: { type: Date, default: null },
      offerLetterSigningLink: { type: String, default: null },
      unsignedOfferLetterPdfUrl: { type: String, default: null },
      signedOfferLetterPdfUrl: { type: String, default: null },
      unsignedSalaryAnnexurePdfUrl: { type: String, default: null },
      signedSalaryAnnexurePdfUrl: { type: String, default: null },
      salaryAnnexureSent: { type: Boolean, default: false },
      salaryAnnexureSentAt: { type: Date, default: null },
      salaryAnnexureSigningLink: { type: String, default: null },
      salaryAnnexureSignedAt: { type: Date, default: null },
      salaryAnnexureSignature: { type: String, default: null },
      offerLetterSigned: { type: Boolean, default: false },
      offerLetterSignedAt: { type: Date, default: null },
      offerLetterSignature: { type: String, default: null },
      signedDocumentsEmailSentAt: { type: Date, default: null },
    },
    shortlistDetails: {
      suitableRoles: [{ type: String }],
      notes: { type: String, default: null },
    },
    rejectionDetails: {
      reason: { type: String, default: null },
      /** pipeline = hiring reject, training = discontinued training, onboarding = rejected before employment */
      category: {
        type: String,
        enum: ["pipeline", "training", "onboarding", null],
        default: null,
      },
    },
    notes: [
      {
        content: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
    // Additional documents uploaded by HR/admin
    additionalDocuments: [
      {
        name: { type: String, required: true },
        url: { type: String, required: true },
        uploadedAt: { type: Date, default: Date.now },
        uploadedBy: { type: String, default: null },
      },
    ],
    trainingAgreementDetails: {
      signingLink: { type: String, default: null },
      eSign: {
        signatureImage: { type: String, default: null },
        signedAt: { type: Date, default: null },
      },
      signedPdfUrl: { type: String, default: null },
      signedHrPoliciesPdfUrl: { type: String, default: null },
      hrPoliciesSignedAt: { type: Date, default: null },
      signedLetterOfIntentPdfUrl: { type: String, default: null },
      letterOfIntentSigningDate: { type: Date, default: null },
      agreementAccepted: { type: Boolean, default: false },
      agreementAcceptedAt: { type: Date, default: null },
      agreementComplete: { type: Boolean, default: false },
      completedAt: { type: Date, default: null },
      resignatureRequest: {
        agreementType: { type: String, default: null },
        token: { type: String, default: null },
        tokenExpiresAt: { type: Date, default: null },
        requestedBy: { type: String, default: null },
        requestedAt: { type: Date, default: null },
        reason: { type: String, default: null },
        isActive: { type: Boolean, default: false },
        emailSentAt: { type: Date, default: null },
        completedAt: { type: Date, default: null },
      },
    },
    onboardingDetails: {
      onboardingLink: { type: String, default: null },
      personalDetails: {
        dateOfBirth: { type: String, default: null },
        gender: { type: String, default: null },
        nationality: { type: String, default: null },
        fatherName: { type: String, default: null },
        aadhaarNumber: { type: String, default: null },
        panNumber: { type: String, default: null },
      },
      bankDetails: {
        hasBankAccount: { type: Boolean, default: true },
        accountHolderName: { type: String, default: null },
        accountNumber: { type: String, default: null },
        ifscCode: { type: String, default: null },
        bankName: { type: String, default: null },
      },
      // Document re-upload request tracking
      reuploadRequest: {
        isActive: { type: Boolean, default: false },
        requestedDocuments: [{ type: String }], // Array of document keys that need re-upload
        requestedAt: { type: Date, default: null },
        requestedBy: { type: String, default: null },
        reason: { type: String, default: null },
        token: { type: String, default: null }, // Secure token for re-upload link
        tokenExpiresAt: { type: Date, default: null },
        emailSentAt: { type: Date, default: null },
        completedAt: { type: Date, default: null },
      },
      // Audit history for document re-uploads
      reuploadHistory: [
        {
          documentType: { type: String },
          previousUrl: { type: String },
          newUrl: { type: String },
          reuploadedAt: { type: Date },
          requestedBy: { type: String },
        },
      ],
      documents: {
        // New fields: front and back of Aadhar card
        aadharCard: { type: String, default: null },
        aadharCardFront: { type: String, default: null },
        aadharCardBack: { type: String, default: null },
        panCard: { type: String, default: null },
        cancelledCheque: { type: String, default: null },
        passbookPhoto: { type: String, default: null },
        highSchoolMarksheet: { type: String, default: null },
        interMarksheet: { type: String, default: null },
        graduationMarksheet: { type: String, default: null },
        experienceLetter: { type: String, default: null },
        relievingLetter: { type: String, default: null },
        salarySlips: [{ type: String }],
      },
      documentVerification: {
        aadharCard: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
        aadharCardFront: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
        aadharCardBack: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
        panCard: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
        cancelledCheque: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
        passbookPhoto: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
        highSchoolMarksheet: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
        interMarksheet: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
        graduationMarksheet: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
        experienceLetter: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
        relievingLetter: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
        salarySlips: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
        sign: {
          verified: { type: Boolean, default: false },
          verifiedBy: { type: String, default: null },
          verifiedAt: { type: Date, default: null },
        },
      },
      eSign: {
        signatureImage: { type: String, default: null },
        signedAt: { type: Date, default: null },
      },
      // Experience details - stored as submitted during onboarding
      yearsOfExperience: { type: String, default: null },
      companies: [
        {
          companyName: { type: String, default: null },
          yearsInCompany: { type: String, default: null },
          experienceLetter: { type: String, default: null },
          relievingLetter: { type: String, default: null },
          salarySlip: { type: String, default: null },
          hrPhone: { type: String, default: null },
          hrEmail: { type: String, default: null },
        },
      ],
      // Signed PDF URL - authoritative source after signing
      // Once set, this should always be used instead of unsigned PDF
      signedPdfUrl: { type: String, default: null },
      termsAccepted: { type: Boolean, default: false },
      termsAcceptedAt: { type: Date, default: null },
      onboardingComplete: { type: Boolean, default: false },
      completedAt: { type: Date, default: null },
      verifiedByHR: {
        verified: { type: Boolean, default: false },
        verifiedBy: { type: String, default: null },
        verifiedAt: { type: Date, default: null },
        notes: { type: String, default: null },
      },
      resignatureRequest: {
        agreementType: { type: String, default: null },
        token: { type: String, default: null },
        tokenExpiresAt: { type: Date, default: null },
        requestedBy: { type: String, default: null },
        requestedAt: { type: Date, default: null },
        reason: { type: String, default: null },
        isActive: { type: Boolean, default: false },
        emailSentAt: { type: Date, default: null },
        completedAt: { type: Date, default: null },
      },
    },
    // Important candidate flag
    isImportant: { type: Boolean, default: false },
    // Interview attendance status
    interviewAttendance: {
      type: String,
      enum: ["appeared", "not_appeared", null],
      default: null,
    },
    /** Set when HR creates an employee record from this candidate */
    employeeId: {
      type: Schema.Types.ObjectId,
      ref: "Employees",
      default: null,
      index: true,
    },
    employedAt: { type: Date, default: null },
    /** Set when the linked employee resigns / is separated (Exited tab) */
    exitedAt: { type: Date, default: null, index: true },
    exitReason: {
      type: String,
      enum: ["resigned", "terminated", "suspended", "abscond", null],
      default: null,
    },
    exitNotes: { type: String, default: null },
  },
  { timestamps: true }
);

// Delete the cached model to pick up schema changes (needed for development)
if (models.Candidate) {
  delete models.Candidate;
}

const Candidate = model("Candidate", CandidateSchema);
export default Candidate;
