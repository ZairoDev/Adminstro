"use client";

import {
  Copy,
  Loader2,
  BookUser,
  ArrowUp01,
  LucideIcon,
  ShieldPlus,
  AlertTriangle,
  Ban,
  Book,
  BookMarked,
  BookOpen,
  Circle,
  ClipboardList,
  Sparkles,
  Plus,
  Trash2,
  Mail,
  MailCheck,
  MailX,
  Clock,
  Building2,
  UserCheck,
  TrendingUp,
  CalendarRange,
  CheckCircle2,
  XCircle,
  Target,
  Award,
  Star,
  Trophy,
  FileText,
  Briefcase,
  Layers,
  Eye,
  EyeOff,
  KeyRound,
} from "lucide-react";
import axios from "@/util/axios";
import { useAuthStore } from "@/AuthStore";
import { EmployeeIntroduction } from "@/components/employee/EmployeeIntroduction";
import { format } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import React, { useEffect, useState } from "react";

import {
  User,
  Flag,
  Home,
  Phone,
  Globe,
  AtSign,
  Calendar,
  Languages,
  MapPin,
  Pencil,
} from "lucide-react";
import Link from "next/link";
import {
  AlertDialog,
  AlertDialogTitle,
  AlertDialogHeader,
  AlertDialogCancel,
  AlertDialogAction,
  AlertDialogFooter,
  AlertDialogContent,
  AlertDialogTrigger,
  AlertDialogDescription,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import Loader from "@/components/loader";
import Heading from "@/components/Heading";
import { useToast } from "@/hooks/use-toast";
import { formatEmployeeRentalTypeLabel } from "@/util/employeeRentalTypeAccess";
import { Badge } from "@/components/ui/badge";
import {
  EmployeeInterface,
  WarningRecord,
  WarningType,
  PIPRecord,
  PIPLevel,
  AppreciationRecord,
  AppreciationType,
} from "@/util/type";
import { Button } from "@/components/ui/button";
import { FeaturedProfileDialog } from "@/components/employee/FeaturedProfileDialog";
import {
  toFeaturedProfileValues,
  missingFeaturedFields,
  type FeaturedProfileValues,
} from "@/lib/employee/featuredProfile";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmailPreviewDialog } from "@/components/EmailPreviewDialog";
import { PipIssueConfirmationDialog } from "@/components/pip/PipIssueConfirmationDialog";
import { hiringWorkspacePath } from "@/features/people/navigation";

interface PageProps {
  params: {
    id: string[];
  };
}

const statusVariants = {
  inactive: { x: 3 },
  active: { x: 48 },
};

function ConfigIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <Icon className="mr-1 inline h-3 w-3" aria-hidden />;
}

// Warning type labels and colors
const WARNING_TYPE_CONFIG: Record<
  WarningType,
  { label: string; color: string; icon: LucideIcon }
> = {
  disciplineIssue: {
    label: "Discipline Issue",
    color: "bg-red-500/10 text-red-600 border-red-500/30",
    icon: Ban,
  },
  lateAttendance: {
    label: "Late Attendance",
    color: "bg-amber-500/10 text-amber-600 border-amber-500/30",
    icon: Clock,
  },
  unplannedLeaves: {
    label: "Unplanned Leaves",
    color: "bg-blue-500/10 text-blue-600 border-blue-500/30",
    icon: Calendar,
  },
  poshWarning: {
    label: "POSH Warning",
    color: "bg-purple-500/10 text-purple-600 border-purple-500/30",
    icon: AlertTriangle,
  },
  combinedWarning: {
    label: "Combined Warning",
    color: "bg-red-700/10 text-red-700 border-red-700/30",
    icon: Circle,
  },
};

// PIP level labels and colors
const PIP_LEVEL_CONFIG: Record<
  PIPLevel,
  { label: string; shortLabel: string; color: string; icon: LucideIcon }
> = {
  forTrainees: {
    label: "For Trainees",
    shortLabel: "For Trainees",
    color: "bg-green-500/10 text-green-600 border-green-500/30",
    icon: BookOpen,
  },
  level1: {
    label: "Level 1 - Supportive Guidance",
    shortLabel: "Level 1",
    color: "bg-blue-500/10 text-blue-600 border-blue-500/30",
    icon: BookOpen,
  },
  level2: {
    label: "Level 2 - Strict Monitoring",
    shortLabel: "Level 2",
    color: "bg-amber-500/10 text-amber-600 border-amber-500/30",
    icon: Book,
  },
  level3: {
    label: "Level 3 - Final Warning",
    shortLabel: "Level 3",
    color: "bg-red-500/10 text-red-600 border-red-500/30",
    icon: BookMarked,
  },
};

const PIP_STATUS_CONFIG = {
  active: { label: "Active", color: "bg-blue-500/10 text-blue-600 border-blue-500/30" },
  completed: { label: "Completed", color: "bg-green-500/10 text-green-600 border-green-500/30" },
  failed: { label: "Failed", color: "bg-red-500/10 text-red-600 border-red-500/30" },
};

// Appreciation type labels and colors
const APPRECIATION_TYPE_CONFIG: Record<
  AppreciationType,
  { label: string; color: string; icon: LucideIcon }
> = {
  outstandingContribution: {
    label: "Outstanding Contribution",
    color: "bg-green-500/10 text-green-600 border-green-500/30",
    icon: Sparkles,
  },
  outstandingAchievement: {
    label: "Outstanding Achievement",
    color: "bg-purple-500/10 text-purple-600 border-purple-500/30",
    icon: Trophy,
  },
  excellentAttendance: {
    label: "Excellent Attendance",
    color: "bg-blue-500/10 text-blue-600 border-blue-500/30",
    icon: Star,
  },
};

export default function EmployeeProfilePage({ params }: PageProps) {
  const userId = params.id[0];
  const { toast } = useToast();
  const { token } = useAuthStore();
  const canSeeIntroduction =
    token?.role === "HR" || token?.role === "SuperAdmin";
  const [user, setUser] = useState<EmployeeInterface>();
  const [loadinguserDetails, setLoadinguserDetails] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [featuredDialogOpen, setFeaturedDialogOpen] = useState(false);
  const [savingFeatured, setSavingFeatured] = useState(false);

  // Warning Section State - declared before getUserDetails
  const [warnings, setWarnings] = useState<WarningRecord[]>([]);
  const [warningDialogOpen, setWarningDialogOpen] = useState(false);
  const [sendingWarning, setSendingWarning] = useState(false);
  const [deletingWarningId, setDeletingWarningId] = useState<string | null>(null);
  const [newWarning, setNewWarning] = useState({
    warningType: "" as WarningType | "",
    department: "",
    reportingManager: "",
    date: "",
    notes: "",
    sendEmail: true,
  });

  const [recordsTab, setRecordsTab] = useState("warnings");
  const [infoTab, setInfoTab] = useState("personal");

  // PIP Section State
  const [pips, setPips] = useState<PIPRecord[]>([]);
  const [pipDialogOpen, setPipDialogOpen] = useState(false);
  const [pipIssueConfirmationOpen, setPipIssueConfirmationOpen] = useState(false);
  const [sendingPIP, setSendingPIP] = useState(false);
  const [deletingPIPId, setDeletingPIPId] = useState<string | null>(null);
  const [newPIP, setNewPIP] = useState({
    pipLevel: "" as PIPLevel | "",
    startDate: "",
    endDate: "",
    concerns: [""],
    notes: "",
    sendEmail: true,
  });

  // Appreciation Section State
  const [appreciations, setAppreciations] = useState<AppreciationRecord[]>([]);
  const [appreciationDialogOpen, setAppreciationDialogOpen] = useState(false);
  const [sendingAppreciation, setSendingAppreciation] = useState(false);
  const [deletingAppreciationId, setDeletingAppreciationId] = useState<string | null>(null);
  const [newAppreciation, setNewAppreciation] = useState({
    appreciationType: "" as AppreciationType | "",
    notes: "",
    sendEmail: true,
  });

  // Email Preview State
  const [emailPreviewOpen, setEmailPreviewOpen] = useState(false);
  const [emailPreviewSubject, setEmailPreviewSubject] = useState("");
  const [emailPreviewHtml, setEmailPreviewHtml] = useState("");
  const [emailPreviewType, setEmailPreviewType] = useState<"warning" | "pip" | "appreciation" | "separation" | "pipCompletion" | null>(null);
  const [emailPreviewPayload, setEmailPreviewPayload] = useState<any>(null);
  
  // State for PIP completion/failure actions
  const [pendingPIPAction, setPendingPIPAction] = useState<{
    pipId: string;
    action: "completed" | "failed" | "nextLevel";
    pip: PIPRecord;
  } | null>(null);

  // Separation (Termination/Suspension/Abscond) State
  const [separationDialogOpen, setSeparationDialogOpen] = useState(false);
  const [separationType, setSeparationType] = useState<"terminated" | "suspended" | "abscond" | "resigned" | "">("");
  const [separationReason, setSeparationReason] = useState("");
  const [separationDate, setSeparationDate] = useState("");
  const [sendSeparationEmail, setSendSeparationEmail] = useState(true);
  const [processingSeparation, setProcessingSeparation] = useState(false);
  const [separationEmailDialogOpen, setSeparationEmailDialogOpen] = useState(false);

  const getUserDetails = async () => {
    try {
      setLoadinguserDetails(true);
      const response = await axios.post("/api/employee/getEmployeeDetails", {
        userId,
      });
      setIsActive(response?.data?.data?.isActive ?? false);
      setIsFeatured(response?.data?.data?.isfeatured ?? false);
      if (response.status == 404) {
        toast({
          variant: "destructive",
          title: "Uh oh! Error",
          description: "Looks like the user doesn't exist.",
        });
        setLoadinguserDetails(false);
      } else {
        setUser(response?.data?.data);
        setWarnings(response?.data?.data?.warnings || []);
        setPips(response?.data?.data?.pips || []);
        setAppreciations(response?.data?.data?.appreciations || []);
        setLoadinguserDetails(false);
      }
    } catch (error: any) {
      console.log(error);
      setLoadinguserDetails(false);
      toast({
        variant: "destructive",
        title: "Uh oh! Something went wrong.",
        description: `Some error occured ${error}`,
      });
    }
  };
  useEffect(() => {
    getUserDetails();
  }, []);

  const [copySuccess, setCopySuccess] = useState("");
  const [generatingPassword, setGeneratingPassword] = useState<boolean>(false);
  const [newpassword, setNewPassword] = useState<string>("");
  const [showNewPassword, setShowNewPassword] = useState(false);

  const copyToClipboard = () => {
    navigator.clipboard
      .writeText(newpassword)
      .then(() => {
        setCopySuccess("Password copied!");
        toast({
          description: "Password copied successfully",
        });
      })
      .catch((err) => {
        setCopySuccess("Failed to copy!");
        toast({
          description: "An error occurred while processing your request.",
        });
        console.error("Error copying text: ", err);
      });
  };

  const passwordGeneration = async () => {
    try {
      setGeneratingPassword(true);
      const resposne = await axios.post("/api/generateNewpassword", {
        employeeId: userId,
      });

      setNewPassword(resposne.data.newPassword);
      setShowNewPassword(false);
      setGeneratingPassword(false);
    } catch (error: any) {
      console.log(error, "Password error will be render here");

      setGeneratingPassword(false);
      return error;
    }
  };
  const [open, setOpen] = useState(false);

  const handleConfirm = () => {
    setOpen(false);
    setGeneratingPassword(true);
    passwordGeneration();
  };

  const handleStatusChange = async (active: boolean) => {
    if (!active) {
      // When making inactive, show separation dialog
      setSeparationDialogOpen(true);
      setSeparationType("");
      setSeparationReason("");
      setSeparationDate(new Date().toISOString().split("T")[0]);
      setSendSeparationEmail(true);
      return;
    }
    
    // When making active, directly update
    setIsActive(active);
    try {
      await axios.put("/api/employee/editEmployee", {
        _id: user?._id,
        isActive: active,
        inactiveReason: null,
        inactiveDate: null,
      });
      toast({
        title: "Status Updated",
        description: "Employee has been activated successfully.",
      });
    } catch (error) {
      setIsActive(!active);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to update status.",
      });
    }
  };

  const handleSeparationSubmit = async () => {
    if (!separationType) {
      toast({
        variant: "destructive",
        title: "Missing Selection",
        description: "Please select whether the employee is terminated or suspended.",
      });
      return;
    }

    if (sendSeparationEmail && user?.email) {
      // Show email preview dialog
      try {
        setProcessingSeparation(true);
        const formattedDate = separationDate
          ? new Date(separationDate).toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            })
          : new Date().toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            });

        const response = await axios.get(
          `/api/employee/separation?employeeId=${userId}&separationType=${separationType}&reason=${encodeURIComponent(separationReason)}&effectiveDate=${encodeURIComponent(formattedDate)}`
        );

        if (response.data.success) {
          setEmailPreviewSubject(response.data.template.subject);
          setEmailPreviewHtml(response.data.template.html);
          setEmailPreviewType("separation");
          setEmailPreviewPayload({
            separationType,
            reason: separationReason,
            effectiveDate: formattedDate,
          });
          setSeparationDialogOpen(false);
          setSeparationEmailDialogOpen(true);
        }
      } catch (error: any) {
        toast({
          variant: "destructive",
          title: "Error",
          description: error?.response?.data?.error || "Failed to generate email template.",
        });
      } finally {
        setProcessingSeparation(false);
      }
    } else {
      // No email, directly process separation
      await processSeparation();
    }
  };

  const processSeparation = async (customSubject?: string, customHtml?: string) => {
    try {
      setProcessingSeparation(true);
      const formattedDate = separationDate
        ? new Date(separationDate).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "long",
            year: "numeric",
          })
        : new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "long",
            year: "numeric",
          });

      const response = await axios.post("/api/employee/separation", {
        employeeId: userId,
        separationType,
        reason: separationReason,
        effectiveDate: formattedDate,
        sendEmail: sendSeparationEmail && !!user?.email,
        customEmailSubject: customSubject,
        customEmailHtml: customHtml,
      });

      if (response.data.success) {
        setIsActive(false);
        setSeparationDialogOpen(false);
        setSeparationEmailDialogOpen(false);
        setEmailPreviewOpen(false);
        toast({
          title: "Success",
          description: `Employee has been ${separationType} successfully.${response.data.emailSent ? " Email sent." : ""}`,
        });
        await getUserDetails();
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error?.response?.data?.error || "Failed to process separation.",
      });
    } finally {
      setProcessingSeparation(false);
    }
  };

  // Make inactive without any reason or email
  const handleInactiveAnyway = async () => {
    try {
      setProcessingSeparation(true);
      await axios.put("/api/employee/editEmployee", {
        _id: user?._id,
        isActive: false,
        inactiveReason: null,
        inactiveDate: new Date(),
      });
      setIsActive(false);
      setSeparationDialogOpen(false);
      toast({
        title: "Status Updated",
        description: "Employee has been marked as inactive.",
      });
      await getUserDetails();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to update status.",
      });
    } finally {
      setProcessingSeparation(false);
    }
  };

  const handleFeaturedChange = async (featured: boolean) => {
    if (!user?._id) return;
    if (featured) {
      const missing = missingFeaturedFields(user);
      if (missing.length > 0) {
        setFeaturedDialogOpen(true);
        return;
      }
    }
    setIsFeatured(featured);
    try {
      await axios.put("/api/employee/editEmployee", {
        _id: user._id,
        isfeatured: featured,
      });
    } catch (error) {
      setIsFeatured(!featured);
      alert("Featured cannot be changed");
    }
  };

  const handleFeaturedProfileSave = async (values: FeaturedProfileValues) => {
    if (!user?._id) return;
    setSavingFeatured(true);
    try {
      await axios.put("/api/employee/editEmployee", {
        _id: user._id,
        isfeatured: true,
        name: values.name,
        jobTitle: values.position,
        department: values.department,
        description: values.description,
      });
      setUser((current) =>
        current
          ? {
              ...current,
              name: values.name,
              jobTitle: values.position,
              department: values.department,
              description: values.description,
              isfeatured: true,
            }
          : current,
      );
      setIsFeatured(true);
      setFeaturedDialogOpen(false);
      toast({
        title: "Featured",
        description: "This employee now appears on the company site.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Could not feature employee",
        description:
          error?.response?.data?.error || "Featured cannot be changed",
      });
    } finally {
      setSavingFeatured(false);
    }
  };

  const employeeDepartment = user?.department?.trim() || "";

  const resetWarningForm = () => {
    setNewWarning({
      warningType: "",
      department: employeeDepartment,
      reportingManager: "",
      date: "",
      notes: "",
      sendEmail: true,
    });
  };

  const handleWarningDialogOpenChange = (open: boolean) => {
    if (open) {
      setNewWarning((prev) => ({
        ...prev,
        department: employeeDepartment || prev.department,
      }));
    }
    setWarningDialogOpen(open);
  };

  const handleSendWarning = async () => {
    if (
      !newWarning.warningType ||
      !newWarning.department ||
      !newWarning.reportingManager ||
      !newWarning.date
    ) {
      toast({
        variant: "destructive",
        title: "Missing fields",
        description:
          "Please fill all required fields (Warning Type, Department, Reporting Manager, Date).",
      });
      return;
    }

    if (!newWarning.sendEmail || !user?.email) {
      // If email is not to be sent, directly save without preview
      try {
        setSendingWarning(true);
        const response = await axios.post("/api/employee/warnings", {
          employeeId: userId,
          warningType: newWarning.warningType,
          department: newWarning.department,
          reportingManager: newWarning.reportingManager,
          date: newWarning.date,
          issuedBy: "Admin",
          notes: newWarning.notes,
          sendEmail: false,
        });

        if (response?.data?.success) {
          await getUserDetails();
          resetWarningForm();
          setWarningDialogOpen(false);
          toast({
            title: "Warning recorded",
            description: "Warning has been recorded without sending email.",
          });
        }
      } catch (error: any) {
        toast({
          variant: "destructive",
          title: "Error",
          description: error?.response?.data?.error || "Failed to record warning",
        });
      } finally {
        setSendingWarning(false);
      }
      return;
    }

    // Generate email template and show preview
    try {
      setSendingWarning(true);
      const templateResponse = await axios.post("/api/email/generateTemplate", {
        type: "warning",
        payload: {
          to: user?.email,
          employeeName: user?.name,
          warningType: newWarning.warningType,
          department: newWarning.department,
          reportingManager: newWarning.reportingManager,
          date: newWarning.date,
          dateTime: newWarning.date,
          companyName: "Zairo International",
        },
      });

      if (templateResponse?.data?.success) {
        setEmailPreviewSubject(templateResponse.data.subject);
        setEmailPreviewHtml(templateResponse.data.html);
        setEmailPreviewType("warning");
        setEmailPreviewPayload({
          employeeId: userId,
          warningType: newWarning.warningType,
          department: newWarning.department,
          reportingManager: newWarning.reportingManager,
          date: newWarning.date,
          issuedBy: "Admin",
          notes: newWarning.notes,
          sendEmail: true,
        });
        setWarningDialogOpen(false);
        setEmailPreviewOpen(true);
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error?.response?.data?.error || "Failed to generate email template",
      });
    } finally {
      setSendingWarning(false);
    }
  };

  const handleSendWarningWithCustomEmail = async (subject: string, html: string) => {
    try {
      setSendingWarning(true);
      const response = await axios.post("/api/employee/warnings", {
        ...emailPreviewPayload,
        customEmailSubject: subject,
        customEmailHtml: html,
      });

      if (response?.data?.success) {
        await getUserDetails();
        resetWarningForm();
        setEmailPreviewOpen(false);
        toast({
          title: response?.data?.emailSent
            ? "Warning sent successfully"
            : "Warning recorded",
          description: response?.data?.emailSent
            ? `Warning email has been sent to ${user?.email}`
            : "Warning has been recorded without sending email.",
        });
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error?.response?.data?.error || "Failed to send warning",
      });
    } finally {
      setSendingWarning(false);
    }
  };

  const handleDeleteWarning = async (warningId: string) => {
    try {
      setDeletingWarningId(warningId);
      const response = await axios.delete("/api/employee/warnings", {
        data: { employeeId: userId, warningId },
      });

      if (response?.data?.success) {
        // Refetch employee details to get updated warnings
        await getUserDetails();
        toast({
          title: "Warning removed",
          description: "The warning has been removed from the record.",
        });
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description:
          error?.response?.data?.error || "Failed to delete warning.",
      });
    } finally {
      setDeletingWarningId(null);
    }
  };

  // PIP Functions
  const resetPIPForm = () => {
    setNewPIP({
      pipLevel: "",
      startDate: "",
      endDate: "",
      concerns: [""],
      notes: "",
      sendEmail: true,
    });
    // Clear pending action when form is reset
    setPendingPIPAction(null);
  };

  const addConcern = () => {
    setNewPIP({ ...newPIP, concerns: [...newPIP.concerns, ""] });
  };

  const removeConcern = (index: number) => {
    const updatedConcerns = newPIP.concerns.filter((_, i) => i !== index);
    setNewPIP({ ...newPIP, concerns: updatedConcerns.length ? updatedConcerns : [""] });
  };

  const updateConcern = (index: number, value: string) => {
    const updatedConcerns = [...newPIP.concerns];
    updatedConcerns[index] = value;
    setNewPIP({ ...newPIP, concerns: updatedConcerns });
  };

  const handleSendPIP = async () => {
    if (!newPIP.pipLevel || !newPIP.startDate || !newPIP.endDate) {
      toast({
        variant: "destructive",
        title: "Missing fields",
        description: "Please fill all required fields (PIP Level, Start Date, End Date).",
      });
      return;
    }

    const validConcerns = newPIP.concerns.filter((c) => c.trim() !== "");
    if (validConcerns.length === 0) {
      toast({
        variant: "destructive",
        title: "Missing concerns",
        description: "Please add at least one concern or issue.",
      });
      return;
    }

    if (!newPIP.sendEmail || !user?.email) {
      // If email is not to be sent, directly save without preview
      try {
        setSendingPIP(true);
        const response = await axios.post("/api/employee/pip", {
          employeeId: userId,
          pipLevel: newPIP.pipLevel,
          startDate: newPIP.startDate,
          endDate: newPIP.endDate,
          concerns: validConcerns,
          issuedBy: "Admin",
          notes: newPIP.notes,
          sendEmail: false,
          currentPipId:
            pendingPIPAction?.action === "nextLevel"
              ? pendingPIPAction.pipId
              : undefined,
        });

        if (response?.data?.success) {
          await getUserDetails();
          resetPIPForm();
          setPipDialogOpen(false);
          
          // Clear pending action if it was next level PIP
          if (pendingPIPAction?.action === "nextLevel") {
            const levelLabel = pendingPIPAction.pip.pipLevel === "level1" || pendingPIPAction.pip.pipLevel === "forTrainees" 
              ? "Level 2" 
              : "Level 3";
            toast({
              title: "Next level PIP recorded",
              description: `${levelLabel} PIP recorded. The profile is locked${response.data.forceLoggedOut ? " and active sessions were ended" : ""}.`,
            });
            setPendingPIPAction(null);
          } else {
            toast({
              title: "PIP recorded",
              description: `The profile is locked${response.data.forceLoggedOut ? " and active sessions were ended" : ""}.`,
            });
          }
        }
      } catch (error: any) {
        toast({
          variant: "destructive",
          title: "Error",
          description: error?.response?.data?.error || "Failed to record PIP",
        });
      } finally {
        setSendingPIP(false);
      }
      return;
    }

    // Generate email template and show preview
    try {
      setSendingPIP(true);
      const templateResponse = await axios.post("/api/email/generateTemplate", {
        type: "pip",
        payload: {
          to: user?.email,
          employeeName: user?.name,
          pipLevel: newPIP.pipLevel,
          startDate: newPIP.startDate,
          endDate: newPIP.endDate,
          concerns: (newPIP.pipLevel === "level1" || newPIP.pipLevel === "forTrainees") ? validConcerns : undefined,
          issues: newPIP.pipLevel === "level2" ? validConcerns : undefined,
          criticalIssues: newPIP.pipLevel === "level3" ? validConcerns : undefined,
          companyName: "Zairo International",
        },
      });

      if (templateResponse?.data?.success) {
        setEmailPreviewSubject(templateResponse.data.subject);
        setEmailPreviewHtml(templateResponse.data.html);
        setEmailPreviewType("pip");
        setEmailPreviewPayload({
          employeeId: userId,
          pipLevel: newPIP.pipLevel,
          startDate: newPIP.startDate,
          endDate: newPIP.endDate,
          concerns: validConcerns,
          issuedBy: "Admin",
          notes: newPIP.notes,
          sendEmail: true,
          // Store current PIP ID if this is next level PIP
          currentPipId: pendingPIPAction?.action === "nextLevel" ? pendingPIPAction.pipId : undefined,
        });
        setPipDialogOpen(false);
        setEmailPreviewOpen(true);
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error?.response?.data?.error || "Failed to generate email template",
      });
    } finally {
      setSendingPIP(false);
    }
  };

  const requestPipIssue = () => {
    if (!newPIP.pipLevel || !newPIP.startDate || !newPIP.endDate) {
      toast({
        variant: "destructive",
        title: "Missing fields",
        description: "Please fill all required fields (PIP Level, Start Date, End Date).",
      });
      return;
    }
    if (!newPIP.concerns.some((concern) => concern.trim().length > 0)) {
      toast({
        variant: "destructive",
        title: "Missing concerns",
        description: "Please add at least one concern or issue.",
      });
      return;
    }
    setPipIssueConfirmationOpen(true);
  };

  const handleSendPIPWithCustomEmail = async (subject: string, html: string) => {
    try {
      setSendingPIP(true);
      
      const response = await axios.post("/api/employee/pip", {
        ...emailPreviewPayload,
        customEmailSubject: subject,
        customEmailHtml: html,
      });

      if (response?.data?.success) {
        await getUserDetails();
        resetPIPForm();
        setEmailPreviewOpen(false);
        
        // Clear pending action if it was a next level PIP
        if (pendingPIPAction?.action === "nextLevel" || emailPreviewPayload?.currentPipId) {
          const nextLevel = pendingPIPAction?.pip?.pipLevel === "level1" || pendingPIPAction?.pip?.pipLevel === "forTrainees" 
            ? "Level 2" 
            : "Level 3";
          toast({
            title: response?.data?.emailSent ? "Next level PIP sent successfully" : "PIP recorded",
            description: response?.data?.emailSent
              ? `${nextLevel} PIP sent to ${user?.email}. The profile is locked${response.data.forceLoggedOut ? " and active sessions were ended" : ""}.`
              : `PIP recorded and profile locked${response.data.forceLoggedOut ? "; active sessions were ended" : ""}.`,
          });
          setPendingPIPAction(null);
        } else {
          toast({
            title: response?.data?.emailSent ? "PIP sent successfully" : "PIP recorded",
            description: response?.data?.emailSent
              ? `PIP sent to ${user?.email}. The profile is locked${response.data.forceLoggedOut ? " and active sessions were ended" : ""}.`
              : `PIP recorded and profile locked${response.data.forceLoggedOut ? "; active sessions were ended" : ""}.`,
          });
        }
        
        setEmailPreviewPayload(null);
        setEmailPreviewType(null);
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error?.response?.data?.error || "Failed to send PIP",
      });
    } finally {
      setSendingPIP(false);
    }
  };

  // Show email preview for PIP completion
  const handlePIPCompletionPreview = async (pip: PIPRecord) => {
    try {
      setSendingPIP(true);
      const templateResponse = await axios.post("/api/email/generateTemplate", {
        type: "pipCompletion",
        payload: {
          employeeName: user?.name,
          pipLevel: pip.pipLevel,
          startDate: pip.startDate,
          endDate: pip.endDate,
          companyName: "Zairo International",
        },
      });

      if (templateResponse?.data?.success) {
        setEmailPreviewSubject(templateResponse.data.subject);
        setEmailPreviewHtml(templateResponse.data.html);
        setEmailPreviewType("pipCompletion");
        setEmailPreviewPayload({
          employeeId: userId,
          pipId: pip._id,
          status: "completed",
        });
        setEmailPreviewOpen(true);
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error?.response?.data?.error || "Failed to generate completion email template",
      });
    } finally {
      setSendingPIP(false);
    }
  };

  // Handle sending PIP completion email with custom content
  const handleSendPIPCompletionWithCustomEmail = async (subject: string, html: string) => {
    try {
      setSendingPIP(true);
      const response = await axios.put("/api/employee/pip", {
        employeeId: userId,
        pipId: emailPreviewPayload.pipId,
        status: "completed",
        customCompletionEmailSubject: subject,
        customCompletionEmailHtml: html,
      });

      if (response?.data?.success) {
        await getUserDetails();
        setEmailPreviewOpen(false);
        setEmailPreviewPayload(null);
        setEmailPreviewType(null);
        toast({
          title: "PIP completed",
          description: response?.data?.emailSent
            ? `PIP has been marked as completed and completion email has been sent to ${user?.email}`
            : "PIP has been marked as completed.",
        });
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error?.response?.data?.error || "Failed to complete PIP",
      });
    } finally {
      setSendingPIP(false);
    }
  };

  const handleUpdatePIPStatus = async (pipId: string, status: "active" | "completed" | "failed") => {
    // For completed status, show email preview first
    if (status === "completed") {
      const pip = pips.find((p) => p._id === pipId);
      if (pip) {
        await handlePIPCompletionPreview(pip);
        return;
      }
    }

    // For failed status, proceed directly (will trigger next level PIP flow)
    try {
      const response = await axios.put("/api/employee/pip", {
        employeeId: userId,
        pipId,
        status,
      });

      if (response?.data?.success) {
        await getUserDetails();
        toast({
          title: "PIP status updated",
          description: `PIP has been marked as ${status}.`,
        });
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error?.response?.data?.error || "Failed to update PIP status.",
      });
    }
  };

  // Handle sending next level PIP when current PIP fails - opens PIP dialog with pre-filled data
  const handleSendNextLevelPIP = (currentPip: PIPRecord) => {
    // Determine next level
    let nextLevel: PIPLevel;
    if (currentPip.pipLevel === "level1" || currentPip.pipLevel === "forTrainees") {
      nextLevel = "level2";
    } else if (currentPip.pipLevel === "level2") {
      nextLevel = "level3";
    } else {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Cannot send next level PIP. Maximum level reached.",
      });
      return;
    }

    // Store pending action to mark current PIP as failed after new PIP is sent
    setPendingPIPAction({
      pipId: currentPip._id || "",
      action: "nextLevel",
      pip: currentPip,
    });

    // Calculate dates for next PIP (default: 10 days from today)
    const today = new Date();
    const startDate = today.toISOString().split("T")[0];
    const endDate = new Date(today);
    endDate.setDate(endDate.getDate() + 10);
    const endDateStr = endDate.toISOString().split("T")[0];

    // Use the same concerns/issues from current PIP
    const concerns = currentPip.concerns || [];
    if (concerns.length === 0) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Cannot send next level PIP. No concerns found in current PIP.",
      });
      setPendingPIPAction(null);
      return;
    }

    // Pre-fill the PIP form with next level data
    setNewPIP({
      pipLevel: nextLevel,
      startDate,
      endDate: endDateStr,
      concerns: concerns,
      notes: `Automatically issued after ${currentPip.pipLevel} PIP was not cleared.`,
      sendEmail: true,
    });

    // Open the PIP dialog so admin can review/edit before sending
    setPipDialogOpen(true);
  };

  const handleDeletePIP = async (pipId: string) => {
    try {
      setDeletingPIPId(pipId);
      const response = await axios.delete("/api/employee/pip", {
        data: { employeeId: userId, pipId },
      });

      if (response?.data?.success) {
        await getUserDetails();
        toast({
          title: "PIP removed",
          description: "The PIP has been removed from the record.",
        });
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error?.response?.data?.error || "Failed to delete PIP.",
      });
    } finally {
      setDeletingPIPId(null);
    }
  };

  // Appreciation Functions
  const resetAppreciationForm = () => {
    setNewAppreciation({
      appreciationType: "",
      notes: "",
      sendEmail: true,
    });
  };

  const handleSendAppreciation = async () => {
    if (!newAppreciation.appreciationType) {
      toast({
        variant: "destructive",
        title: "Missing fields",
        description: "Please select an appreciation type.",
      });
      return;
    }

    if (!newAppreciation.sendEmail || !user?.email) {
      // If email is not to be sent, directly save without preview
      try {
        setSendingAppreciation(true);
        const response = await axios.post("/api/employee/appreciations", {
          employeeId: userId,
          appreciationType: newAppreciation.appreciationType,
          issuedBy: "Admin",
          notes: newAppreciation.notes,
          sendEmail: false,
        });

        if (response?.data?.success) {
          await getUserDetails();
          resetAppreciationForm();
          setAppreciationDialogOpen(false);
          toast({
            title: "Appreciation recorded",
            description: "Appreciation has been recorded without sending email.",
          });
        }
      } catch (error: any) {
        toast({
          variant: "destructive",
          title: "Error",
          description: error?.response?.data?.error || "Failed to record appreciation",
        });
      } finally {
        setSendingAppreciation(false);
      }
      return;
    }

    // Generate email template and show preview
    try {
      setSendingAppreciation(true);
      const templateResponse = await axios.post("/api/email/generateTemplate", {
        type: "appreciation",
        payload: {
          to: user?.email,
          employeeName: user?.name,
          appreciationType: newAppreciation.appreciationType,
          companyName: "Zairo International",
        },
      });

      if (templateResponse?.data?.success) {
        setEmailPreviewSubject(templateResponse.data.subject);
        setEmailPreviewHtml(templateResponse.data.html);
        setEmailPreviewType("appreciation");
        setEmailPreviewPayload({
          employeeId: userId,
          appreciationType: newAppreciation.appreciationType,
          issuedBy: "Admin",
          notes: newAppreciation.notes,
          sendEmail: true,
        });
        setAppreciationDialogOpen(false);
        setEmailPreviewOpen(true);
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error?.response?.data?.error || "Failed to generate email template",
      });
    } finally {
      setSendingAppreciation(false);
    }
  };

  const handleSendAppreciationWithCustomEmail = async (subject: string, html: string) => {
    try {
      setSendingAppreciation(true);
      const response = await axios.post("/api/employee/appreciations", {
        ...emailPreviewPayload,
        customEmailSubject: subject,
        customEmailHtml: html,
      });

      if (response?.data?.success) {
        await getUserDetails();
        resetAppreciationForm();
        setEmailPreviewOpen(false);
        toast({
          title: response?.data?.emailSent
            ? "Appreciation sent successfully"
            : "Appreciation recorded",
          description: response?.data?.emailSent
            ? `Appreciation email has been sent to ${user?.email}`
            : "Appreciation has been recorded without sending email.",
        });
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error?.response?.data?.error || "Failed to send appreciation",
      });
    } finally {
      setSendingAppreciation(false);
    }
  };

  const handleDeleteAppreciation = async (appreciationId: string) => {
    try {
      setDeletingAppreciationId(appreciationId);
      const response = await axios.delete("/api/employee/appreciations", {
        data: { employeeId: userId, appreciationId },
      });

      if (response?.data?.success) {
        await getUserDetails();
        toast({
          title: "Appreciation removed",
          description: "The appreciation has been removed from the record.",
        });
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description:
          error?.response?.data?.error || "Failed to delete appreciation.",
      });
    } finally {
      setDeletingAppreciationId(null);
    }
  };

  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);
  const activeOverduePIP = pips?.find(
    (p) => p.status === "active" && new Date(p.endDate) < startOfToday
  );

  return (
    <>
      {loadinguserDetails ? (
        <div className="flex items-center justify-center mt-10">
          <Loader />
        </div>
      ) : (
        <div className="m-auto">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <Heading
              heading="Employee Details"
              subheading="You can generate a new password for the employee"
            />
            <div className="flex flex-wrap items-center gap-2">
              {user?.candidateId && (
                <Link href={hiringWorkspacePath(String(user.candidateId), {
                  returnTo: `/dashboard/employeedetails/${userId}`,
                })}>
                  <Button variant="outline" size="sm">
                    <FileText className="h-4 w-4 mr-2" />
                    Open hiring record
                  </Button>
                </Link>
              )}
              <Link href={`/dashboard/editemployeedetails/${userId}`}>
                <Button variant="outline" size="sm" className="gap-2">
                  <Pencil className="h-4 w-4" />
                  Edit profile
                </Button>
              </Link>
            </div>
          </div>

          {activeOverduePIP && (
            <div className="mb-4 p-4 rounded-lg border border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-200">
              <p className="font-medium flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                PIP duration has ended – profile is locked
              </p>
              <p className="text-sm mt-1">
                Clear this PIP or raise the next level PIP to unlock the employee profile.
                {activeOverduePIP.pipLevel === "level3" && (
                  <> For Level 3: Clear PIP or Terminate employee.</>
                )}
              </p>
            </div>
          )}

          <Card className="bg-background">
            <div className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center">
              <div className="flex min-w-0 items-center gap-4 lg:pr-6">
                <Avatar className="h-16 w-16 shrink-0">
                  <AvatarImage src={user?.profilePic} alt={user?.name} />
                  <AvatarFallback>{user?.name?.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <h2 className="text-2xl font-bold leading-tight line-clamp-1">
                    {user?.name}
                  </h2>
                  <p className="text-sm text-muted-foreground line-clamp-1">
                    {user?.email}
                  </p>
                  {user?.employeeCode && (
                    <p className="font-mono text-xs text-muted-foreground">
                      {user.employeeCode}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {user?.role && (
                      <Badge variant="secondary" className="text-xs">
                        {user.role}
                      </Badge>
                    )}
                    {user?.isVerified && (
                      <Badge
                        variant="outline"
                        className="gap-1 border-green-500/30 bg-green-500/10 text-xs text-green-600"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Verified
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid flex-1 grid-cols-2 gap-4 border-t pt-4 sm:grid-cols-4 lg:border-t-0 lg:pt-0">
                <HeaderStat
                  icon={Briefcase}
                  label="Experience"
                  value={user?.experience}
                />
                <HeaderStat
                  icon={Calendar}
                  label="Joining Date"
                  value={
                    user?.dateOfJoining
                      ? format(new Date(user.dateOfJoining), "dd/MMMM/yyyy")
                      : ""
                  }
                />
                <HeaderStat
                  icon={User}
                  label="Reporting Manager"
                  value={
                    (user as { reportingManager?: { name?: string } })
                      ?.reportingManager?.name || ""
                  }
                />
                <HeaderStat
                  icon={Layers}
                  label="Rental Type"
                  value={formatEmployeeRentalTypeLabel(user?.rentalType)}
                />
              </div>

              <div className="flex shrink-0 items-center gap-3 border-t pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                <div className="flex flex-col items-center gap-1">
                  <div
                    className="relative flex h-8 w-20 cursor-pointer items-center rounded-3xl border"
                    onClick={() => handleStatusChange(!isActive)}
                  >
                    <motion.div
                      className={`${
                        isActive ? "bg-green-600" : "bg-red-600"
                      } flex h-7 w-7 items-center justify-center rounded-full text-lg font-bold`}
                      variants={statusVariants}
                      initial={isActive ? "active" : "inactive"}
                      animate={isActive ? "active" : "inactive"}
                    >
                      {isActive ? "A" : "I"}
                    </motion.div>
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <div
                    className="relative flex h-8 w-20 cursor-pointer items-center rounded-3xl border"
                    onClick={() => handleFeaturedChange(!isFeatured)}
                  >
                    <motion.div
                      className={`${
                        isFeatured ? "bg-green-600" : "bg-red-600"
                      } flex h-7 w-7 items-center justify-center rounded-full text-base font-bold`}
                      variants={statusVariants}
                      initial={isFeatured ? "active" : "inactive"}
                      animate={isFeatured ? "active" : "inactive"}
                    >
                      {isFeatured ? "F" : "NF"}
                    </motion.div>
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {isFeatured ? "Featured" : "Not featured"}
                  </span>
                </div>
                <FeaturedProfileDialog
                  open={featuredDialogOpen}
                  onOpenChange={setFeaturedDialogOpen}
                  values={toFeaturedProfileValues(user ?? {})}
                  saving={savingFeatured}
                  onSave={(values) => {
                    void handleFeaturedProfileSave(values);
                  }}
                />
              </div>
            </div>
          </Card>

          {canSeeIntroduction && user?.description?.trim() ? (
            <Card className="mt-6 bg-background">
              <CardContent className="p-4">
                <EmployeeIntroduction description={user.description} />
              </CardContent>
            </Card>
          ) : null}

          <Card className="mt-6 bg-background">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <BookUser className="h-5 w-5" />
                Employee Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs value={infoTab} onValueChange={setInfoTab}>
                <TabsList className="h-auto w-full justify-start overflow-x-auto rounded-none border-b bg-transparent p-0">
                  <TabsTrigger
                    value="personal"
                    className="flex-1 gap-2 py-2.5 text-base font-semibold rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:shadow-none sm:flex-none sm:px-6"
                  >
                    <User className="h-5 w-5 text-violet-500" />
                    <span>Personal Information</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="contact"
                    className="flex-1 gap-2 py-2.5 text-base font-semibold rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:shadow-none sm:flex-none sm:px-6"
                  >
                    <Phone className="h-5 w-5 text-sky-500" />
                    <span>Contact Information</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="financial"
                    className="flex-1 gap-2 py-2.5 text-base font-semibold rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:shadow-none sm:flex-none sm:px-6"
                  >
                    <ShieldPlus className="h-5 w-5 text-emerald-500" />
                    <span>Financial &amp; Identity Information</span>
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="personal" className="mt-4">
                  <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-3">
                    <DetailField label="Name" value={user?.name} />
                    <DetailField label="Gender" value={user?.gender} />
                    <DetailField label="Nationality" value={user?.nationality} />
                    <DetailField label="Country" value={user?.country} />
                    <DetailField
                      label="Spoken Language"
                      value={user?.spokenLanguage}
                    />
                  </div>
                </TabsContent>
                <TabsContent value="contact" className="mt-4">
                  <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-3">
                    <DetailField label="Phone" value={user?.phone} />
                    <DetailField label="Address" value={user?.address} />
                    <DetailField label="Alias" value={user?.alias} />
                    {user?.allotedArea != null &&
                      (Array.isArray(user.allotedArea)
                        ? user.allotedArea.length > 0
                        : String(user.allotedArea).trim() !== "") && (
                        <div className="sm:col-span-3 flex flex-col gap-1">
                          <p className="text-xs text-muted-foreground">
                            Alloted areas
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {(Array.isArray(user.allotedArea)
                              ? user.allotedArea
                              : [user.allotedArea]
                            )
                              .filter(Boolean)
                              .map((area: string) => (
                                <Badge
                                  key={area}
                                  variant="secondary"
                                  className="font-normal"
                                >
                                  {area}
                                </Badge>
                              ))}
                          </div>
                        </div>
                      )}
                  </div>
                </TabsContent>
                <TabsContent value="financial" className="mt-4">
                  <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-3">
                    <DetailField
                      label="Account Number"
                      value={user?.accountNo}
                      sensitive
                    />
                    <DetailField label="IFSC Code" value={user?.ifsc} sensitive />
                    <DetailField
                      label="Adhar Number"
                      value={user?.aadhar}
                      sensitive
                    />
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Employee Records (Warnings / PIPs / Appreciations) */}
          <Card className="mt-6 bg-background">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <FileText className="h-5 w-5" />
                Employee Records
              </CardTitle>
              {recordsTab === "warnings" && (
                <Button
                  size="sm"
                  className="gap-2 bg-orange-500 hover:bg-orange-600"
                  onClick={() => handleWarningDialogOpenChange(true)}
                >
                  <Plus className="h-4 w-4" />
                  Send Warning
                </Button>
              )}
              {recordsTab === "pips" && (
                <Button
                  size="sm"
                  className="gap-2 bg-blue-500 hover:bg-blue-600"
                  onClick={() => setPipDialogOpen(true)}
                >
                  <Plus className="h-4 w-4" />
                  Issue PIP
                </Button>
              )}
              {recordsTab === "appreciations" && (
                <Button
                  size="sm"
                  className="gap-2 bg-green-500 hover:bg-green-600"
                  onClick={() => setAppreciationDialogOpen(true)}
                >
                  <Plus className="h-4 w-4" />
                  Send Appreciation
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <Tabs value={recordsTab} onValueChange={setRecordsTab}>
                <TabsList className="h-auto w-full justify-start overflow-x-auto rounded-none border-b bg-transparent p-0">
                  <TabsTrigger
                    value="warnings"
                    className="flex-1 gap-2 py-2.5 text-base font-semibold rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:shadow-none sm:flex-none sm:px-6"
                  >
                    <AlertTriangle className="h-5 w-5 text-amber-500" />
                    <span>Warnings ({warnings?.length ?? 0})</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="pips"
                    className="flex-1 gap-2 py-2.5 text-base font-semibold rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:shadow-none sm:flex-none sm:px-6"
                  >
                    <TrendingUp className="h-5 w-5 text-blue-500" />
                    <span>Performance Improvement Plans ({pips?.length ?? 0})</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="appreciations"
                    className="flex-1 gap-2 py-2.5 text-base font-semibold rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:shadow-none sm:flex-none sm:px-6"
                  >
                    <Trophy className="h-5 w-5 text-green-500" />
                    <span>Appreciations ({appreciations?.length ?? 0})</span>
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="warnings" className="mt-4">
              <AnimatePresence mode="popLayout">
                {warnings?.length === 0 ? (
                  <motion.div
 initial={{ opacity: 0 }}
 animate={{ opacity: 1 }}
 exit={{ opacity: 0 }}
 className="flex items-center gap-2 rounded-md border border-dashed px-3 py-3 text-sm text-muted-foreground"
>
<AlertTriangle className="h-4 w-4 opacity-60" />
No warnings issued
</motion.div>
                ) : (
                  <div className="space-y-3">
                    {warnings.map((warning, index) => (
                      <motion.div
                        key={warning._id || index}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ delay: index * 0.05 }}
                        className={`relative p-4 rounded-lg border ${
                          WARNING_TYPE_CONFIG[warning.warningType]?.color ||
                          "bg-gray-500/10"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                              <Badge
                                variant="outline"
                                className={
                                  WARNING_TYPE_CONFIG[warning.warningType]
                                    ?.color || ""
                                }
                              >
                                <ConfigIcon
                                  icon={
                                    WARNING_TYPE_CONFIG[warning.warningType]
                                      ?.icon ?? AlertTriangle
                                  }
                                />
                                {WARNING_TYPE_CONFIG[warning.warningType]
                                  ?.label || warning.warningType}
                              </Badge>
                              {warning.emailSent ? (
                                <Badge
                                  variant="outline"
                                  className="bg-green-500/10 text-green-600 border-green-500/30"
                                >
                                  <MailCheck className="h-3 w-3 mr-1" />
                                  Email Sent
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                      className="bg-gray-500/10 text-gray-600 dark:text-gray-300 border-gray-500/30"
                                >
                                  <MailX className="h-3 w-3 mr-1" />
                                  No Email
                                </Badge>
                              )}
                            </div>

                            <p className="font-medium text-sm">
                              {warning.reason}
                            </p>

                            <div className="flex flex-wrap gap-4 mt-3 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Building2 className="h-3 w-3" />
                                {warning.department}
                              </span>
                              <span className="flex items-center gap-1">
                                <UserCheck className="h-3 w-3" />
                                {warning.reportingManager}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {warning.issuedAt
                                  ? format(
                                      new Date(warning.issuedAt),
                                      "MMM dd, yyyy"
                                    )
                                  : "N/A"}
                              </span>
                            </div>

                            {warning.notes && (
                              <p className="text-xs text-muted-foreground mt-2 italic">
                                Note: {warning.notes}
                              </p>
                            )}

                            <p className="text-xs text-muted-foreground mt-2">
                              Issued by: {warning.issuedBy}
                            </p>
                          </div>

                          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-red-500 shrink-0"
                                disabled={deletingWarningId === warning._id}
                              >
                                {deletingWarningId === warning._id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>
                                  Delete Warning Record
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete this warning
                                  record? This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() =>
                                    handleDeleteWarning(warning._id || "")
                                  }
                                  className="bg-red-500 hover:bg-red-600"
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent> 
                          </AlertDialog>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </AnimatePresence>
                </TabsContent>
                <TabsContent value="pips" className="mt-4">
              <AnimatePresence mode="popLayout">
                {pips?.length === 0 ? (
                  <motion.div
 initial={{ opacity: 0 }}
 animate={{ opacity: 1 }}
 exit={{ opacity: 0 }}
 className="flex items-center gap-2 rounded-md border border-dashed px-3 py-3 text-sm text-muted-foreground"
>
<TrendingUp className="h-4 w-4 opacity-60" />
No performance improvement plans
</motion.div>
                ) : (
                  <div className="space-y-3">
                    {pips?.map((pip, index) => (
                      <motion.div
                        key={pip._id || index}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ delay: index * 0.05 }}
                        className={`relative p-4 rounded-lg border ${
                          PIP_LEVEL_CONFIG[pip.pipLevel]?.color || "bg-gray-500/10"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                              <Badge
                                variant="outline"
                                className={PIP_LEVEL_CONFIG[pip.pipLevel]?.color || ""}
                              >
                                <ConfigIcon
                                  icon={PIP_LEVEL_CONFIG[pip.pipLevel]?.icon ?? ClipboardList}
                                />
                                {PIP_LEVEL_CONFIG[pip.pipLevel]?.shortLabel || pip.pipLevel}
                              </Badge>
                              <Badge
                                variant="outline"
                                className={PIP_STATUS_CONFIG[pip.status]?.color || ""}
                              >
                                {pip.status === "active" && <Target className="h-3 w-3 mr-1" />}
                                {pip.status === "completed" && <CheckCircle2 className="h-3 w-3 mr-1" />}
                                {pip.status === "failed" && <XCircle className="h-3 w-3 mr-1" />}
                                {PIP_STATUS_CONFIG[pip.status]?.label || pip.status}
                              </Badge>
                              {pip.emailSent ? (
                                <Badge
                                  variant="outline"
                                  className="bg-green-500/10 text-green-600 border-green-500/30"
                                >
                                  <MailCheck className="h-3 w-3 mr-1" />
                                  Email Sent
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                      className="bg-gray-500/10 text-gray-600 dark:text-gray-300 border-gray-500/30"
                                >
                                  <MailX className="h-3 w-3 mr-1" />
                                  No Email
                                </Badge>
                              )}
                            </div>

                            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground mb-3">
                              <span className="flex items-center gap-1">
                                <CalendarRange className="h-3 w-3" />
                                {pip.startDate} to {pip.endDate}
                              </span>
                              <span className="flex items-center gap-1">
                                <Target className="h-3 w-3" />
                                {(() => {
                                  const startDateObj = new Date(pip.startDate);
                                  const endDateObj = new Date(pip.endDate);
                                  const timeDiff = endDateObj.getTime() - startDateObj.getTime();
                                  const daysDiff = Math.ceil(timeDiff / (1000 * 60 * 60 * 24)) + 1;
                                  return `${daysDiff} day${daysDiff !== 1 ? 's' : ''}`;
                                })()}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                Issued: {pip.issuedAt
                                  ? format(new Date(pip.issuedAt), "MMM dd, yyyy")
                                  : "N/A"}
                              </span>
                            </div>

                            <div className="mb-2">
                              <p className="text-xs font-medium text-muted-foreground mb-1">
                                Concerns:
                              </p>
                              <ul className="list-disc list-inside text-sm space-y-1">
                                {pip.concerns?.map((concern, i) => (
                                  <li key={i}>{concern}</li>
                                ))}
                              </ul>
                            </div>

                            {pip.notes && (
                              <p className="text-xs text-muted-foreground mt-2 italic">
                                Note: {pip.notes}
                              </p>
                            )}

                            <p className="text-xs text-muted-foreground mt-2">
                              Issued by: {pip.issuedBy}
                            </p>

                            {/* Status Update Buttons */}
                            {pip.status === "active" && (
                              <div className="flex flex-wrap gap-2 mt-3">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs bg-green-500/10 text-green-600 border-green-500/30 hover:bg-green-500/20"
                                  onClick={() => handleUpdatePIPStatus(pip._id || "", "completed")}
                                >
                                  <CheckCircle2 className="h-3 w-3 mr-1" />
                                  Clear PIP (Completed)
                                </Button>
                                
                                {/* Level 1 or For Trainees: Show "Send PIP Level 2" instead of "Failed" */}
                                {(pip.pipLevel === "level1" || pip.pipLevel === "forTrainees") && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs bg-amber-500/10 text-amber-600 border-amber-500/30 hover:bg-amber-500/20"
                                    onClick={() => handleSendNextLevelPIP(pip)}
                                  >
                                    <TrendingUp className="h-3 w-3 mr-1" />
                                    Send PIP Level 2
                                  </Button>
                                )}

                                {/* Level 2: Show "Send PIP Level 3" instead of "Failed" */}
                                {pip.pipLevel === "level2" && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs bg-orange-500/10 text-orange-600 border-orange-500/30 hover:bg-orange-500/20"
                                    onClick={() => handleSendNextLevelPIP(pip)}
                                  >
                                    <TrendingUp className="h-3 w-3 mr-1" />
                                    Send PIP Level 3
                                  </Button>
                                )}

                                {/* Level 3: Show "Terminate employee" instead of "Failed" */}
                                {pip.pipLevel === "level3" && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs bg-red-700/10 text-red-700 border-red-700/30 hover:bg-red-700/20"
                                    onClick={() => {
                                      setSeparationType("terminated");
                                      setSeparationReason("PIP Level 3 not cleared");
                                      setSeparationDate(new Date().toISOString().split("T")[0]);
                                      setSendSeparationEmail(true);
                                      setSeparationDialogOpen(true);
                                    }}
                                  >
                                    <XCircle className="h-3 w-3 mr-1" />
                                    Terminate employee
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>

                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-red-500 shrink-0"
                                disabled={deletingPIPId === pip._id}
                              >
                                {deletingPIPId === pip._id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete PIP Record</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete this PIP record? This
                                  action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDeletePIP(pip._id || "")}
                                  className="bg-red-500 hover:bg-red-600"
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </AnimatePresence>
                </TabsContent>
                <TabsContent value="appreciations" className="mt-4">
              <AnimatePresence mode="popLayout">
                {appreciations?.length === 0 ? (
                  <motion.div
 initial={{ opacity: 0 }}
 animate={{ opacity: 1 }}
 exit={{ opacity: 0 }}
 className="flex items-center gap-2 rounded-md border border-dashed px-3 py-3 text-sm text-muted-foreground"
>
<Award className="h-4 w-4 opacity-60" />
No appreciations recorded
</motion.div>
                ) : (
                  <div className="space-y-3">
                    {appreciations?.map((appreciation, index) => (
                      <motion.div
                        key={appreciation._id || index}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ delay: index * 0.05 }}
                        className={`relative p-4 rounded-lg border ${
                          APPRECIATION_TYPE_CONFIG[appreciation.appreciationType]
                            ?.color || "bg-gray-500/10"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                              <Badge
                                variant="outline"
                                className={
                                  APPRECIATION_TYPE_CONFIG[
                                    appreciation.appreciationType
                                  ]?.color || ""
                                }
                              >
                                <ConfigIcon
                                  icon={
                                    APPRECIATION_TYPE_CONFIG[
                                      appreciation.appreciationType
                                    ]?.icon ?? Star
                                  }
                                />
                                {
                                  APPRECIATION_TYPE_CONFIG[
                                    appreciation.appreciationType
                                  ]?.label || appreciation.appreciationType
                                }
                              </Badge>
                              {appreciation.emailSent ? (
                                <Badge
                                  variant="outline"
                                  className="bg-green-500/10 text-green-600 border-green-500/30"
                                >
                                  <MailCheck className="h-3 w-3 mr-1" />
                                  Email Sent
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                      className="bg-gray-500/10 text-gray-600 dark:text-gray-300 border-gray-500/30"
                                >
                                  <MailX className="h-3 w-3 mr-1" />
                                  No Email
                                </Badge>
                              )}
                            </div>

                            <p className="font-medium text-sm">
                              {appreciation.reason}
                            </p>

                            <div className="flex flex-wrap gap-4 mt-3 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {appreciation.issuedAt
                                  ? format(
                                      new Date(appreciation.issuedAt),
                                      "MMM dd, yyyy"
                                    )
                                  : "N/A"}
                              </span>
                            </div>

                            {appreciation.notes && (
                              <p className="text-xs text-muted-foreground mt-2 italic">
                                Note: {appreciation.notes}
                              </p>
                            )}

                            <p className="text-xs text-muted-foreground mt-2">
                              Issued by: {appreciation.issuedBy}
                            </p>
                          </div>

                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-red-500 shrink-0"
                                disabled={
                                  deletingAppreciationId === appreciation._id
                                }
                              >
                                {deletingAppreciationId === appreciation._id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>
                                  Delete Appreciation Record
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete this appreciation
                                  record? This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() =>
                                    handleDeleteAppreciation(
                                      appreciation._id || ""
                                    )
                                  }
                                  className="bg-red-500 hover:bg-red-600"
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </AnimatePresence>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Account Access */}
          <Card className="mt-6 bg-background">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <KeyRound className="h-5 w-5" />
                Account Access
              </CardTitle>
              <Button
                size="sm"
                className="gap-2"
                disabled={generatingPassword}
                onClick={() => setOpen(true)}
              >
                {generatingPassword ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" />
                    Generate Password
                  </>
                )}
              </Button>
            </CardHeader>
            {newpassword && (
              <CardContent>
                <div className="flex flex-col gap-1 border-t pt-4">
                  <p className="text-xs text-muted-foreground">New password</p>
                  <div className="flex items-center gap-2">
                    <p className="break-all font-mono text-sm font-semibold text-green-700">
                      {showNewPassword
                        ? newpassword
                        : "•".repeat(Math.min(newpassword.length, 12))}
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground"
                      aria-label={showNewPassword ? "Hide password" : "Show password"}
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={copyToClipboard}
                      className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground"
                      aria-label="Copy password"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </CardContent>
            )}
          </Card>

          <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Confirm Password Generation</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to generate a new password?
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setOpen(false)}>
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirm}>
                  Confirm
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Record dialogs */}
              <Dialog
                open={warningDialogOpen}
                onOpenChange={handleWarningDialogOpenChange}
              >
                <DialogContent className="sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-orange-500" />
                      Send Formal Warning
                    </DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="warningType">Warning Type *</Label>
                      <Select
                        value={newWarning.warningType}
                        onValueChange={(value: WarningType) =>
                          setNewWarning({ ...newWarning, warningType: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select warning type" />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(WARNING_TYPE_CONFIG).map(
                            ([key, config]) => (
                              <SelectItem key={key} value={key}>
                                <span className="flex items-center gap-2">
                                  <ConfigIcon icon={config.icon} />
                                  {config.label}
                                </span>
                              </SelectItem>
                            )
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid gap-2">
                      <Label htmlFor="department">Department *</Label>
                      <Input
                        id="department"
                        placeholder="e.g., Sales, HR, Development"
                        value={newWarning.department}
                        onChange={(e) =>
                          setNewWarning({
                            ...newWarning,
                            department: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="grid gap-2">
                      <Label htmlFor="reportingManager">
                        Reporting Manager *
                      </Label>
                      <Input
                        id="reportingManager"
                        placeholder="Manager name"
                        value={newWarning.reportingManager}
                        onChange={(e) =>
                          setNewWarning({
                            ...newWarning,
                            reportingManager: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="grid gap-2">
                      <Label htmlFor="date">
                        Acknowledgement/Meeting Date *
                      </Label>
                      <Input
                        id="date"
                        type="date"
                        value={newWarning.date}
                        onChange={(e) =>
                          setNewWarning({ ...newWarning, date: e.target.value })
                        }
                      />
                    </div>

                    <div className="grid gap-2">
                      <Label htmlFor="notes">Additional Notes</Label>
                      <Textarea
                        id="notes"
                        placeholder="Any additional notes or context..."
                        value={newWarning.notes}
                        onChange={(e) =>
                          setNewWarning({ ...newWarning, notes: e.target.value })
                        }
                        rows={3}
                      />
                    </div>

                    <div className="flex items-center space-x-2 pt-2">
                      <Checkbox
                        id="sendEmail"
                        checked={newWarning.sendEmail}
                        onCheckedChange={(checked) =>
                          setNewWarning({
                            ...newWarning,
                            sendEmail: checked as boolean,
                          })
                        }
                      />
                      <label
                        htmlFor="sendEmail"
                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 flex items-center gap-2"
                      >
                        <Mail className="h-4 w-4" />
                        Send warning email to {user?.email}
                      </label>
                    </div>
                  </div>
                  <DialogFooter className="gap-2 sm:gap-0">
                    <DialogClose asChild>
                      <Button type="button" variant="outline">
                        Cancel
                      </Button>
                    </DialogClose>
                    <Button
                      onClick={handleSendWarning}
                      disabled={sendingWarning}
                      className="bg-orange-500 hover:bg-orange-600"
                    >
                      {sendingWarning ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <Mail className="h-4 w-4 mr-2" />
                          Send Warning
                        </>
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Dialog open={pipDialogOpen} onOpenChange={setPipDialogOpen}>
                <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-blue-500" />
                      Issue Performance Improvement Plan
                    </DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="pipLevel">PIP Level *</Label>
                      <Select
                        value={newPIP.pipLevel}
                        onValueChange={(value: PIPLevel) =>
                          setNewPIP({ ...newPIP, pipLevel: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select PIP level" />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(PIP_LEVEL_CONFIG).map(([key, config]) => (
                            <SelectItem key={key} value={key}>
                              <span className="flex items-center gap-2">
                                <ConfigIcon icon={config.icon} />
                                {config.label}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="startDate">Start Date *</Label>
                        <Input
                          id="startDate"
                          type="date"
                          value={newPIP.startDate}
                          onChange={(e) =>
                            setNewPIP({ ...newPIP, startDate: e.target.value })
                          }
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="endDate">End Date *</Label>
                        <Input
                          id="endDate"
                          type="date"
                          value={newPIP.endDate}
                          onChange={(e) =>
                            setNewPIP({ ...newPIP, endDate: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid gap-2">
                      <div className="flex items-center justify-between">
                        <Label>Concerns / Issues *</Label>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={addConcern}
                          className="h-7 text-xs"
                        >
                          <Plus className="h-3 w-3 mr-1" />
                          Add
                        </Button>
                      </div>
                      {newPIP.concerns.map((concern, index) => (
                        <div key={index} className="flex gap-2">
                          <Input
                            placeholder={`Concern ${index + 1}`}
                            value={concern}
                            onChange={(e) => updateConcern(index, e.target.value)}
                          />
                          {newPIP.concerns.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeConcern(index)}
                              className="shrink-0 h-10 w-10 text-red-500 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="grid gap-2">
                      <Label htmlFor="pipNotes">Additional Notes</Label>
                      <Textarea
                        id="pipNotes"
                        placeholder="Any additional notes or context..."
                        value={newPIP.notes}
                        onChange={(e) =>
                          setNewPIP({ ...newPIP, notes: e.target.value })
                        }
                        rows={3}
                      />
                    </div>

                    <div className="flex items-center space-x-2 pt-2">
                      <Checkbox
                        id="sendPIPEmail"
                        checked={newPIP.sendEmail}
                        onCheckedChange={(checked) =>
                          setNewPIP({ ...newPIP, sendEmail: checked as boolean })
                        }
                      />
                      <label
                        htmlFor="sendPIPEmail"
                        className="text-sm font-medium leading-none flex items-center gap-2"
                      >
                        <Mail className="h-4 w-4" />
                        Send PIP email to {user?.email}
                      </label>
                    </div>
                  </div>
                  <DialogFooter className="gap-2 sm:gap-0">
                    <DialogClose asChild>
                      <Button type="button" variant="outline">
                        Cancel
                      </Button>
                    </DialogClose>
                    <Button
                      onClick={requestPipIssue}
                      disabled={sendingPIP}
                      className="bg-blue-500 hover:bg-blue-600"
                    >
                      {sendingPIP ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <Mail className="h-4 w-4 mr-2" />
                          Issue PIP
                        </>
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <PipIssueConfirmationDialog
                open={pipIssueConfirmationOpen}
                employeeName={user?.name ?? ""}
                onOpenChange={setPipIssueConfirmationOpen}
                onConfirm={() => {
                  setPipIssueConfirmationOpen(false);
                  void handleSendPIP();
                }}
              />
              <Dialog
                open={appreciationDialogOpen}
                onOpenChange={setAppreciationDialogOpen}
              >
                <DialogContent className="sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Award className="h-5 w-5 text-green-500" />
                      Send Appreciation
                    </DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="appreciationType">Appreciation Type *</Label>
                      <Select
                        value={newAppreciation.appreciationType}
                        onValueChange={(value: AppreciationType) =>
                          setNewAppreciation({
                            ...newAppreciation,
                            appreciationType: value,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select appreciation type" />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(APPRECIATION_TYPE_CONFIG).map(
                            ([key, config]) => (
                              <SelectItem key={key} value={key}>
                                <span className="flex items-center gap-2">
                                  <ConfigIcon icon={config.icon} />
                                  {config.label}
                                </span>
                              </SelectItem>
                            )
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid gap-2">
                      <Label htmlFor="appreciationNotes">Additional Notes</Label>
                      <Textarea
                        id="appreciationNotes"
                        placeholder="Any additional notes or context..."
                        value={newAppreciation.notes}
                        onChange={(e) =>
                          setNewAppreciation({
                            ...newAppreciation,
                            notes: e.target.value,
                          })
                        }
                        rows={3}
                      />
                    </div>

                    <div className="flex items-center space-x-2 pt-2">
                      <Checkbox
                        id="sendAppreciationEmail"
                        checked={newAppreciation.sendEmail}
                        onCheckedChange={(checked) =>
                          setNewAppreciation({
                            ...newAppreciation,
                            sendEmail: checked as boolean,
                          })
                        }
                      />
                      <label
                        htmlFor="sendAppreciationEmail"
                        className="text-sm font-medium leading-none flex items-center gap-2"
                      >
                        <Mail className="h-4 w-4" />
                        Send appreciation email to {user?.email}
                      </label>
                    </div>
                  </div>
                  <DialogFooter className="gap-2 sm:gap-0">
                    <DialogClose asChild>
                      <Button type="button" variant="outline">
                        Cancel
                      </Button>
                    </DialogClose>
                    <Button
                      onClick={handleSendAppreciation}
                      disabled={sendingAppreciation}
                      className="bg-green-500 hover:bg-green-600"
                    >
                      {sendingAppreciation ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <Mail className="h-4 w-4 mr-2" />
                          Send Appreciation
                        </>
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
        </div>
      )}

      {/* Separation Dialog (Termination/Suspension) */}
      <Dialog open={separationDialogOpen} onOpenChange={setSeparationDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Deactivate Employee
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6 py-4">
            <div className="space-y-3">
              <Label className="text-sm font-medium">
                Select Reason for Deactivation <span className="text-red-500">*</span>
              </Label>
              <RadioGroup
                value={separationType}
                onValueChange={(value) => setSeparationType(value as "terminated" | "suspended" | "abscond" | "resigned")}
                className="flex flex-col space-y-3"
              >
                <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-muted/50 cursor-pointer">
                  <RadioGroupItem value="resigned" id="resigned" />
                  <Label htmlFor="resigned" className="flex-1 cursor-pointer">
                    <div className="font-medium text-slate-700">Resigned</div>
                    <div className="text-xs text-muted-foreground">
                      Employee voluntarily left the organization
                    </div>
                  </Label>
                </div>
                <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-muted/50 cursor-pointer">
                  <RadioGroupItem value="terminated" id="terminated" />
                  <Label htmlFor="terminated" className="flex-1 cursor-pointer">
                    <div className="font-medium text-red-600">Terminated</div>
                    <div className="text-xs text-muted-foreground">
                      Permanent separation from employment
                    </div>
                  </Label>
                </div>
                <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-muted/50 cursor-pointer">
                  <RadioGroupItem value="suspended" id="suspended" />
                  <Label htmlFor="suspended" className="flex-1 cursor-pointer">
                    <div className="font-medium text-amber-600">Suspended</div>
                    <div className="text-xs text-muted-foreground">
                      Temporary suspension pending review
                    </div>
                  </Label>
                </div>
                <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-muted/50 cursor-pointer">
                  <RadioGroupItem value="abscond" id="abscond" />
                  <Label htmlFor="abscond" className="flex-1 cursor-pointer">
                    <div className="font-medium text-purple-600">Abscond</div>
                    <div className="text-xs text-muted-foreground">
                      Left without any information or notice period
                    </div>
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label htmlFor="separation-date">Effective Date</Label>
              <Input
                id="separation-date"
                type="date"
                value={separationDate}
                onChange={(e) => setSeparationDate(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="separation-reason">Reason (Optional)</Label>
              <Textarea
                id="separation-reason"
                placeholder="Enter the reason for termination/suspension..."
                value={separationReason}
                onChange={(e) => setSeparationReason(e.target.value)}
                className="min-h-[80px]"
              />
            </div>

            {user?.email && (
              <div className="flex items-center space-x-2 p-3 bg-muted/50 rounded-lg">
                <Checkbox
                  id="send-separation-email"
                  checked={sendSeparationEmail}
                  onCheckedChange={(checked) => setSendSeparationEmail(checked as boolean)}
                />
                <Label htmlFor="send-separation-email" className="text-sm cursor-pointer">
                  Send {separationType || "notification"} email to employee
                </Label>
              </div>
            )}
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="ghost"
              onClick={handleInactiveAnyway}
              disabled={processingSeparation}
              className="text-muted-foreground hover:text-foreground sm:mr-auto"
            >
              Inactive Anyway
            </Button>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setSeparationDialogOpen(false)}
                disabled={processingSeparation}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleSeparationSubmit}
                disabled={!separationType || processingSeparation}
              >
                {processingSeparation ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  `Confirm ${separationType === "terminated" ? "Termination" : separationType === "suspended" ? "Suspension" : separationType === "abscond" ? "Absconding" : separationType === "resigned" ? "Resignation" : "Deactivation"}`
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Separation Email Preview Dialog */}
      <EmailPreviewDialog
        open={separationEmailDialogOpen}
        onOpenChange={setSeparationEmailDialogOpen}
        subject={emailPreviewSubject}
        html={emailPreviewHtml}
        onSend={async (subject: string, html: string) => {
          await processSeparation(subject, html);
        }}
        sending={processingSeparation}
        recipientEmail={user?.email || ""}
      />

      {/* Email Preview Dialog */}
      <EmailPreviewDialog
        open={emailPreviewOpen}
        onOpenChange={setEmailPreviewOpen}
        subject={emailPreviewSubject}
        html={emailPreviewHtml}
        onSend={async (subject: string, html: string) => {
          if (emailPreviewType === "warning") {
            await handleSendWarningWithCustomEmail(subject, html);
          } else if (emailPreviewType === "pip") {
            await handleSendPIPWithCustomEmail(subject, html);
          } else if (emailPreviewType === "appreciation") {
            await handleSendAppreciationWithCustomEmail(subject, html);
          } else if (emailPreviewType === "pipCompletion") {
            await handleSendPIPCompletionWithCustomEmail(subject, html);
          }
        }}
        sending={sendingWarning || sendingPIP || sendingAppreciation}
        recipientEmail={user?.email || ""}
      />
    </>
  );
}

interface InfoItemProps {
  icon: LucideIcon;
  label: string;
  value: string | number | undefined;
}

function HeaderStat({ icon: Icon, label, value }: InfoItemProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1 sm:border-l sm:pl-4 first:sm:border-l-0 first:sm:pl-0">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="truncate text-sm font-semibold">{value || "—"}</p>
    </div>
  );
}

function maskValue(value: string) {
  const visible = 4;
  if (value.length <= visible) return "•".repeat(value.length);
  return "•".repeat(Math.min(value.length - visible, 8)) + value.slice(-visible);
}

function DetailField({
  label,
  value,
  sensitive = false,
}: {
  label: string;
  value: string | number | undefined | null;
  sensitive?: boolean;
}) {
  const [revealed, setRevealed] = React.useState(false);
  const text = value === undefined || value === null ? "" : String(value);
  const hasValue = text.trim() !== "";
  const canMask = sensitive && hasValue;

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="flex items-center gap-1.5">
        <p className="break-words text-sm font-semibold">
          {!hasValue ? "—" : canMask && !revealed ? maskValue(text) : text}
        </p>
        {canMask && (
          <button
            type="button"
            onClick={() => setRevealed((r) => !r)}
            className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground"
            aria-label={revealed ? `Hide ${label}` : `Show ${label}`}
            title={revealed ? "Hide" : "Show"}
          >
            {revealed ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

function InfoItem({ icon: Icon, label, value }: InfoItemProps) {
  return (
    <div className="flex items-center gap-3 rounded-lg border p-4">
      <div className="h-8 w-8 bg-secondary rounded-full flex items-center justify-center flex-shrink-0">
        <Icon className="h-5 w-5 text-muted-foreground" />
      </div>
      <div className="flex flex-col justify-center">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="font-semibold">{value}</p>
      </div>
    </div>
  );
}
