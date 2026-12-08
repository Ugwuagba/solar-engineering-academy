"use client";

import { useState, useId, useRef, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { compressImageToDataUrl } from "@/lib/image-compression";
import UnsavedChangesModal from "@/components/ui/UnsavedChangesModal";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Globe,
  Eye,
  BookOpen,
  Video,
  FileText,
  HelpCircle,
  Award,
  Clock,
  Layers,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Sparkles,
  ShieldCheck,
  Check,
  Upload,
  RefreshCw,
  Loader2,
  GripVertical,
  Users,
  CheckSquare,
  Send
} from "lucide-react";

interface QuestionForm {
  id: string;
  question: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
}

interface QuizForm {
  title: string;
  passingScore: number;
  questions: QuestionForm[];
}

interface LessonForm {
  id: string;
  title: string;
  durationText: string;
  videoUrl: string;
  isPreview: boolean;
  technicalSheetUrl: string;
}

interface ModuleForm {
  id: string;
  title: string;
  description: string;
  lessons: LessonForm[];
  hasQuiz: boolean;
  quiz: QuizForm;
}

const PRESET_THUMBNAILS = [
  { label: "Solar Array Sunset", url: "/images/hero/hero-commercial.jpg" },
  { label: "Urban Rooftop Solar", url: "/images/hero/hero-urban.jpg" },
  { label: "Technician Field Training", url: "/images/hero/hero-academy.jpg" },
  { label: "Commercial Inverter Room", url: "/images/solutions/solutions-inverters.jpg" },
  { label: "Power Auditing Equipment", url: "/images/solutions/solutions-audit.jpg" },
  { label: "Solar Foundations Master", url: "/images/courses/course-1-solar-intro.jpg" },
];

const PRESET_OUTCOMES = [
  "Scientific solar PV design according to international IEC/IEEE & Nigerian NEC standards",
  "Sizing battery energy storage systems (BESS) for zero-flicker commercial microgrids",
  "Comprehensive single-line diagrams (SLD) and protective earthing calculations",
  "Hands-on equipment commissioning, hybrid inverter programming, and fault diagnostics",
  "Commercial load profile logging, peak demand shaving, and investment financial modeling",
];

const PRESET_INCLUDES = [
  "40 Contact Hours of Accredited Technical Training",
  "Official Verifiable Certificate of Completion",
  "Downloadable Technical Calculation Sheets & Sizing Spreadsheets",
  "Full Lifetime Access to Video Curriculum & Master Lectures",
  "Official Subway Schools Accredited Solar Engineering Certificate",
];

const PRESET_AUDIENCE = [
  "Electrical engineers, technicians, and installers aiming for commercial EPC mastery",
  "Facility directors and solar business entrepreneurs building high-reliability mini-grids",
  "Technical diploma holders transitioning into solar photovoltaic engineering",
];

const PRESET_REQUIREMENTS = [
  "Basic understanding of electrical principles (Voltage, Current, Resistance)",
  "A laptop or smartphone for technical calculation simulations and spreadsheets",
  "Commitment to complete technical assessments and coursework",
];

interface InstructorCourseArchitectProps {
  initialCourse?: any;
  mode?: "create" | "edit";
  basePath?: string;
}

export default function InstructorCourseArchitect({
  initialCourse,
  mode = "create",
  basePath = "/instructor",
}: InstructorCourseArchitectProps) {
  const router = useRouter();
  const [currentCourseId, setCurrentCourseId] = useState<string | null>(initialCourse?.id || null);
  const [activeTab, setActiveTab] = useState<"metadata" | "curriculum" | "review">("metadata");

  // Helper to parse JSON arrays safely
  const parseJsonArray = (val: any): string[] => {
    if (Array.isArray(val)) return val;
    if (typeof val === "string") {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed;
      } catch { }
    }
    return [];
  };

  // TAB 1: Metadata State
  const [title, setTitle] = useState(initialCourse?.title || "");
  const [slug, setSlug] = useState(initialCourse?.slug || "");
  const [code, setCode] = useState(initialCourse?.code || "");
  const [subtitle, setSubtitle] = useState(initialCourse?.subtitle || "");
  const [description, setDescription] = useState(initialCourse?.description || "");
  const [level, setLevel] = useState<"INTRODUCTORY" | "INTERMEDIATE" | "ADVANCED" | "COMPREHENSIVE_MASTERCLASS">(
    initialCourse?.level || "INTRODUCTORY"
  );
  const [deliveryType, setDeliveryType] = useState<"SELF_PACED" | "COHORT">(
    initialCourse?.deliveryType || "SELF_PACED"
  );
  const [contactHours, setContactHours] = useState(initialCourse?.contactHours ?? 40);
  const [price, setPrice] = useState(initialCourse?.price ?? 75000);
  const [originalPrice, setOriginalPrice] = useState<number | "">(initialCourse?.originalPrice ?? 120000);
  const [thumbnailUrl, setThumbnailUrl] = useState(initialCourse?.thumbnailUrl || "/images/hero/hero-commercial.jpg");
  const [thumbnailSourceTab, setThumbnailSourceTab] = useState<"upload" | "presets">("upload");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // TAB 1: Outcomes & Inclusions State
  const [whatYoullLearn, setWhatYoullLearn] = useState<string[]>(
    initialCourse?.whatYoullLearn ? parseJsonArray(initialCourse.whatYoullLearn) : PRESET_OUTCOMES
  );
  const [newOutcome, setNewOutcome] = useState("");

  const [includesList, setIncludesList] = useState<string[]>(
    initialCourse?.includesList ? parseJsonArray(initialCourse.includesList) : PRESET_INCLUDES
  );
  const [newInclusion, setNewInclusion] = useState("");

  // TAB 1: Target Audience & Requirements State
  const [targetAudience, setTargetAudience] = useState<string[]>(
    initialCourse?.targetAudience ? parseJsonArray(initialCourse.targetAudience) : (mode === "create" ? PRESET_AUDIENCE : [])
  );
  const [newAudience, setNewAudience] = useState("");

  const [requirements, setRequirements] = useState<string[]>(
    initialCourse?.requirements ? parseJsonArray(initialCourse.requirements) : (mode === "create" ? PRESET_REQUIREMENTS : [])
  );
  const [newRequirement, setNewRequirement] = useState("");

  // Additional Metadata
  const [promoVideoUrl, setPromoVideoUrl] = useState(initialCourse?.promoVideoUrl || "");
  const [badge, setBadge] = useState(initialCourse?.badge || (mode === "create" ? "Industry Accredited" : ""));
  const [instructorName, setInstructorName] = useState(initialCourse?.instructorName || "Engr. Asanga");

  // Initializing modules from initialCourse
  const initModules = (): ModuleForm[] => {
    if (initialCourse?.modules && Array.isArray(initialCourse.modules) && initialCourse.modules.length > 0) {
      return initialCourse.modules.map((m: any, mIdx: number) => ({
        id: m.id || `mod-${mIdx + 1}`,
        title: m.title || `Module ${mIdx + 1}`,
        description: m.description || "",
        lessons: Array.isArray(m.lessons)
          ? m.lessons.map((l: any, lIdx: number) => ({
            id: l.id || `les-${mIdx + 1}-${lIdx + 1}`,
            title: l.title || `Lesson ${lIdx + 1}`,
            durationText: l.durationText || "30m",
            videoUrl: l.videoUrl || "",
            isPreview: Boolean(l.isFreePreview ?? l.isPreview),
            technicalSheetUrl: l.technicalSheetUrl || "",
          }))
          : [],
        hasQuiz: Boolean(m.quiz),
        quiz: {
          title: m.quiz?.title || `${m.title || "Module"} Knowledge Assessment`,
          passingScore: m.quiz?.passingScore || 70,
          questions: Array.isArray(m.quiz?.questions)
            ? m.quiz.questions.map((q: any, qIdx: number) => ({
              id: q.id || `q-${mIdx + 1}-${qIdx + 1}`,
              question: q.text || q.question || "",
              options: Array.isArray(q.options)
                ? q.options
                : (typeof q.optionsJson === "string" ? JSON.parse(q.optionsJson) : ["Option A", "Option B", "Option C", "Option D"]),
              correctOptionIndex: q.correctOptionIndex ?? 0,
              explanation: q.explanation || "",
            }))
            : [],
        },
      }));
    }

    // Default template module for new course
    return [
      {
        id: "mod-1",
        title: "Module 1: Electrical & Mechanical Engineering Foundations",
        description: "Master baseline electrical physics, solar irradiance geometry, and standard safety measures.",
        lessons: [
          {
            id: "les-1",
            title: "Lesson 1.1: System Architecture, Inverter Topologies & Grid Tie Standards",
            durationText: "45m",
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
            isPreview: true,
            technicalSheetUrl: "https://example.com/spec-sheet-101.pdf",
          },
          {
            id: "les-2",
            title: "Lesson 1.2: String Voltage Calculations, Temperature Coefficients & Wire Sizing",
            durationText: "50m",
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
            isPreview: false,
            technicalSheetUrl: "",
          },
        ],
        hasQuiz: true,
        quiz: {
          title: "Module 1 Assessment: Engineering Sizing & Compliance",
          passingScore: 70,
          questions: [
            {
              id: "q-1",
              question: "What effect does extreme ambient cold have on the open circuit voltage (Voc) of a PV string?",
              options: [
                "Voc decreases proportionally with temperature drop",
                "Voc increases according to the negative temperature coefficient (mV/°C)",
                "Voc remains unchanged; only short circuit current (Isc) shifts",
                "Voc drops to zero due to bypass diode activation",
              ],
              correctOptionIndex: 1,
              explanation: "Silicon solar cells feature a negative temperature coefficient for voltage. Cold climates significantly elevate Voc.",
            },
          ],
        },
      },
    ];
  };

  // TAB 2: Curriculum State
  const [modules, setModules] = useState<ModuleForm[]>(initModules);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({
    "mod-1": true,
  });

  // UI / State Status
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [toast, setToast] = useState<{ show: boolean; message: string; type: "success" | "error" } | null>(null);

  type PendingItemDelete =
    | { kind: "module"; mIdx: number; label: string }
    | { kind: "lesson"; mIdx: number; lIdx: number; label: string }
    | { kind: "question"; mIdx: number; qIdx: number; label: string }
    | { kind: "outcome"; idx: number; label: string }
    | { kind: "inclusion"; idx: number; label: string }
    | { kind: "audience"; idx: number; label: string }
    | { kind: "requirement"; idx: number; label: string }
    | null;
  const [deleteTarget, setDeleteTarget] = useState<PendingItemDelete>(null);

  // Accurate snapshot-based dirty state
  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        title,
        slug,
        code,
        subtitle,
        description,
        level,
        deliveryType,
        contactHours,
        price,
        originalPrice,
        thumbnailUrl,
        promoVideoUrl,
        badge,
        instructorName,
        whatYoullLearn,
        includesList,
        targetAudience,
        requirements,
        modules,
      }),
    [
      title,
      slug,
      code,
      subtitle,
      description,
      level,
      deliveryType,
      contactHours,
      price,
      originalPrice,
      thumbnailUrl,
      promoVideoUrl,
      badge,
      instructorName,
      whatYoullLearn,
      includesList,
      targetAudience,
      requirements,
      modules,
    ]
  );

  const currentSnapshotRef = useRef(currentSnapshot);
  useEffect(() => {
    currentSnapshotRef.current = currentSnapshot;
  }, [currentSnapshot]);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() => currentSnapshot);
  const isDirty = currentSnapshot !== savedSnapshot;
  const setIsDirty = useCallback((dirty: boolean) => {
    if (!dirty) {
      setSavedSnapshot(currentSnapshotRef.current);
    }
  }, []);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  // Auto-slug generator on title change
  const handleTitleChange = (val: string) => {
    setTitle(val);
    setIsDirty(true);
    if (mode === "create" && (!slug || slug.startsWith("draft-") || slug === "untitled-course")) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      setSlug(generated);
    }
  };

  // File Upload Handler (Client-side HTML Canvas Compression to Base64 WebP/JPEG)
  const handleFileSelect = async (file: File) => {
    setUploadError(null);
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
    if (!allowedTypes.includes(file.type.toLowerCase())) {
      setUploadError("Invalid file type. Please upload a JPEG, PNG, or WebP image.");
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setUploadError("File size exceeds 20MB limit. Please choose a smaller image.");
      return;
    }

    setIsUploading(true);

    try {
      const { dataUrl, sizeKb, width, height } = await compressImageToDataUrl(file, 1280, 0.78);
      setLocalPreview(dataUrl);
      setThumbnailUrl(dataUrl);
      setIsDirty(true);
      showToast(`Thumbnail compressed to ${sizeKb}KB (${width}×${height})!`);
    } catch (err: any) {
      console.error("Image compression error:", err);
      setUploadError("Failed to compress image file. Please try another image.");
    } finally {
      setIsUploading(false);
    }
  };

  // Outcomes Handlers
  const addOutcome = () => {
    if (newOutcome.trim()) {
      setWhatYoullLearn([...whatYoullLearn, newOutcome.trim()]);
      setNewOutcome("");
      setIsDirty(true);
    }
  };

  const removeOutcome = (index: number) => {
    setDeleteTarget({
      kind: "outcome",
      idx: index,
      label: whatYoullLearn[index] || `Learning Outcome #${index + 1}`,
    });
  };

  // Inclusions Handlers
  const addInclusion = () => {
    if (newInclusion.trim()) {
      setIncludesList([...includesList, newInclusion.trim()]);
      setNewInclusion("");
      setIsDirty(true);
    }
  };

  const removeInclusion = (index: number) => {
    setDeleteTarget({
      kind: "inclusion",
      idx: index,
      label: includesList[index] || `Course Inclusion #${index + 1}`,
    });
  };

  // Target Audience Handlers
  const addAudience = () => {
    if (newAudience.trim()) {
      setTargetAudience([...targetAudience, newAudience.trim()]);
      setNewAudience("");
      setIsDirty(true);
    }
  };

  const removeAudience = (index: number) => {
    setDeleteTarget({
      kind: "audience",
      idx: index,
      label: targetAudience[index] || `Target Audience #${index + 1}`,
    });
  };

  // Requirements Handlers
  const addRequirement = () => {
    if (newRequirement.trim()) {
      setRequirements([...requirements, newRequirement.trim()]);
      setNewRequirement("");
      setIsDirty(true);
    }
  };

  const removeRequirement = (index: number) => {
    setDeleteTarget({
      kind: "requirement",
      idx: index,
      label: requirements[index] || `Requirement #${index + 1}`,
    });
  };

  // Drag-and-Drop & Reordering State and Handlers
  type ListType = "outcomes" | "inclusions" | "targetAudience" | "requirements";

  const [draggingItem, setDraggingItem] = useState<{ listType: ListType; index: number } | null>(null);
  const [dragOverItem, setDragOverItem] = useState<{ listType: ListType; index: number } | null>(null);

  const handleReorder = (
    listType: ListType,
    draggedIndex: number,
    targetIndex: number
  ) => {
    if (draggedIndex === targetIndex || draggedIndex < 0 || targetIndex < 0) return;
    if (listType === "outcomes") {
      setWhatYoullLearn((prev) => {
        if (draggedIndex >= prev.length || targetIndex >= prev.length) return prev;
        const updated = [...prev];
        const [movedItem] = updated.splice(draggedIndex, 1);
        updated.splice(targetIndex, 0, movedItem);
        return updated;
      });
    } else if (listType === "inclusions") {
      setIncludesList((prev) => {
        if (draggedIndex >= prev.length || targetIndex >= prev.length) return prev;
        const updated = [...prev];
        const [movedItem] = updated.splice(draggedIndex, 1);
        updated.splice(targetIndex, 0, movedItem);
        return updated;
      });
    } else if (listType === "targetAudience") {
      setTargetAudience((prev) => {
        if (draggedIndex >= prev.length || targetIndex >= prev.length) return prev;
        const updated = [...prev];
        const [movedItem] = updated.splice(draggedIndex, 1);
        updated.splice(targetIndex, 0, movedItem);
        return updated;
      });
    } else if (listType === "requirements") {
      setRequirements((prev) => {
        if (draggedIndex >= prev.length || targetIndex >= prev.length) return prev;
        const updated = [...prev];
        const [movedItem] = updated.splice(draggedIndex, 1);
        updated.splice(targetIndex, 0, movedItem);
        return updated;
      });
    }
    setIsDirty(true);
  };

  const moveItem = (listType: ListType, index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    let list: string[] = [];
    if (listType === "outcomes") list = whatYoullLearn;
    else if (listType === "inclusions") list = includesList;
    else if (listType === "targetAudience") list = targetAudience;
    else if (listType === "requirements") list = requirements;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    handleReorder(listType, index, targetIndex);
  };

  // Module Accordion Toggle
  const toggleModuleAccordion = (id: string) => {
    setExpandedModules((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Curriculum Management Handlers
  const addModule = () => {
    const newId = `mod-${Date.now()}`;
    const newMod: ModuleForm = {
      id: newId,
      title: `Module ${modules.length + 1}: Practical Application`,
      description: "Hands-on engineering methodology and industry best practices.",
      lessons: [
        {
          id: `les-${Date.now()}-1`,
          title: "Lesson 1: Introduction to Implementation",
          durationText: "30m",
          videoUrl: "",
          isPreview: false,
          technicalSheetUrl: "",
        },
      ],
      hasQuiz: false,
      quiz: {
        title: "Module Knowledge Assessment",
        passingScore: 70,
        questions: [],
      },
    };
    setModules([...modules, newMod]);
    setExpandedModules((prev) => ({ ...prev, [newId]: true }));
    setIsDirty(true);
  };

  const removeModule = (mIdx: number) => {
    if (modules.length === 1) {
      alert("A course must have at least 1 module.");
      return;
    }
    setDeleteTarget({
      kind: "module",
      mIdx,
      label: modules[mIdx]?.title || `Module ${mIdx + 1}`,
    });
  };

  const updateModuleTitle = (mIdx: number, val: string) => {
    const copy = [...modules];
    copy[mIdx].title = val;
    setModules(copy);
    setIsDirty(true);
  };

  const updateModuleDesc = (mIdx: number, val: string) => {
    const copy = [...modules];
    copy[mIdx].description = val;
    setModules(copy);
    setIsDirty(true);
  };

  // Lesson Handlers
  const addLesson = (mIdx: number) => {
    const copy = [...modules];
    const newLes: LessonForm = {
      id: `les-${Date.now()}-${copy[mIdx].lessons.length + 1}`,
      title: `Lesson ${copy[mIdx].lessons.length + 1}: Technical Lecture`,
      durationText: "35m",
      videoUrl: "",
      isPreview: false,
      technicalSheetUrl: "",
    };
    copy[mIdx].lessons.push(newLes);
    setModules(copy);
    setIsDirty(true);
  };

  const removeLesson = (mIdx: number, lIdx: number) => {
    if (modules[mIdx].lessons.length === 1) {
      alert("A module must contain at least 1 lesson.");
      return;
    }
    setDeleteTarget({
      kind: "lesson",
      mIdx,
      lIdx,
      label: modules[mIdx]?.lessons[lIdx]?.title || `Lesson ${lIdx + 1}`,
    });
  };

  const updateLesson = (mIdx: number, lIdx: number, field: keyof LessonForm, val: any) => {
    const copy = [...modules];
    copy[mIdx].lessons[lIdx] = { ...copy[mIdx].lessons[lIdx], [field]: val };
    setModules(copy);
    setIsDirty(true);
  };

  // Quiz Handlers
  const toggleQuiz = (mIdx: number) => {
    const copy = [...modules];
    copy[mIdx].hasQuiz = !copy[mIdx].hasQuiz;
    if (copy[mIdx].hasQuiz && !copy[mIdx].quiz.title) {
      copy[mIdx].quiz.title = `${copy[mIdx].title} Certification Assessment`;
    }
    setModules(copy);
    setIsDirty(true);
  };

  const updateQuizPassingScore = (mIdx: number, score: number) => {
    const copy = [...modules];
    copy[mIdx].quiz.passingScore = score;
    setModules(copy);
    setIsDirty(true);
  };

  const addQuestion = (mIdx: number) => {
    const copy = [...modules];
    const newQ: QuestionForm = {
      id: `q-${Date.now()}`,
      question: "Sample assessment inquiry: Verify conductor ampacity and derating factors.",
      options: [
        "Apply 0.82 ambient temperature correction factor",
        "Maintain baseline ampacity with zero derating",
        "Double the circuit breaker rating directly",
        "Bypass all junction box terminal blocks",
      ],
      correctOptionIndex: 0,
      explanation: "Conductor ampacity must be derated for elevated ambient temperatures per standards.",
    };
    copy[mIdx].quiz.questions.push(newQ);
    setModules(copy);
    setIsDirty(true);
  };

  const updateQuestion = (mIdx: number, qIdx: number, field: keyof QuestionForm, val: any) => {
    const copy = [...modules];
    copy[mIdx].quiz.questions[qIdx] = { ...copy[mIdx].quiz.questions[qIdx], [field]: val };
    setModules(copy);
    setIsDirty(true);
  };

  const updateOption = (mIdx: number, qIdx: number, optIdx: number, val: string) => {
    const copy = [...modules];
    copy[mIdx].quiz.questions[qIdx].options[optIdx] = val;
    setModules(copy);
    setIsDirty(true);
  };

  const removeQuestion = (mIdx: number, qIdx: number) => {
    setDeleteTarget({
      kind: "question",
      mIdx,
      qIdx,
      label: modules[mIdx]?.quiz.questions[qIdx]?.question || `Question ${qIdx + 1}`,
    });
  };

  const confirmItemDeletion = () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === "module") {
      setModules((prev) => prev.filter((_, i) => i !== deleteTarget.mIdx));
    } else if (deleteTarget.kind === "lesson") {
      setModules((prev) =>
        prev.map((m, mIdx) =>
          mIdx === deleteTarget.mIdx
            ? { ...m, lessons: m.lessons.filter((_, i) => i !== deleteTarget.lIdx) }
            : m
        )
      );
    } else if (deleteTarget.kind === "question") {
      setModules((prev) =>
        prev.map((m, mIdx) =>
          mIdx === deleteTarget.mIdx
            ? {
                ...m,
                quiz: {
                  ...m.quiz,
                  questions: m.quiz.questions.filter((_, i) => i !== deleteTarget.qIdx),
                },
              }
            : m
        )
      );
    } else if (deleteTarget.kind === "outcome") {
      setWhatYoullLearn((prev) => prev.filter((_, i) => i !== deleteTarget.idx));
    } else if (deleteTarget.kind === "inclusion") {
      setIncludesList((prev) => prev.filter((_, i) => i !== deleteTarget.idx));
    } else if (deleteTarget.kind === "audience") {
      setTargetAudience((prev) => prev.filter((_, i) => i !== deleteTarget.idx));
    } else if (deleteTarget.kind === "requirement") {
      setRequirements((prev) => prev.filter((_, i) => i !== deleteTarget.idx));
    }
    setDeleteTarget(null);
  };

  // Draft Save Handler
  const handleSaveDraft = useCallback(async (isAutoSave = false): Promise<boolean> => {
    if (isSavingDraft || isPublishing) return false;
    const snapshotAtSave = currentSnapshotRef.current;
    setIsSavingDraft(true);
    setSubmissionError(null);

    try {
      const payload = {
        courseId: currentCourseId,
        title: title.trim(),
        slug: slug.trim(),
        code: code.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        level,
        deliveryType,
        contactHours: Number(contactHours) || 40,
        price: Number(price) || 0,
        originalPrice: originalPrice !== "" ? Number(originalPrice) : null,
        thumbnailUrl: thumbnailUrl || null,
        imageUrl: thumbnailUrl || null,
        promoVideoUrl: promoVideoUrl.trim() || null,
        badge: badge.trim() || null,
        instructorName: instructorName.trim() || "Engr. Asanga",
        whatYoullLearn: whatYoullLearn.filter((item) => item.trim().length > 0),
        includesList: includesList.filter((item) => item.trim().length > 0),
        targetAudience: targetAudience.filter((item) => item.trim().length > 0),
        requirements: requirements.filter((item) => item.trim().length > 0),
        publish: false,
        modules: modules.map((m, mIdx) => ({
          title: m.title.trim(),
          order: mIdx + 1,
          description: m.description.trim(),
          lessons: m.lessons.map((l, lIdx) => ({
            title: l.title.trim(),
            order: lIdx + 1,
            durationText: l.durationText.trim() || "30m",
            videoUrl: l.videoUrl.trim(),
            isPreview: l.isPreview,
            technicalSheetUrl: l.technicalSheetUrl.trim() || null,
          })),
          hasQuiz: m.hasQuiz,
          quiz: m.hasQuiz && m.quiz.title.trim()
            ? {
              title: m.quiz.title.trim(),
              passingScore: m.quiz.passingScore || 70,
              questions: m.quiz.questions
                .filter((q) => q.question.trim().length > 0)
                .map((q) => ({
                  question: q.question.trim(),
                  options: q.options.map((opt) => opt.trim()).filter(Boolean),
                  correctOptionIndex: q.correctOptionIndex,
                  explanation: q.explanation.trim() || "Assessment note.",
                })),
            }
            : null,
        })),
      };

      const response = await fetch("/api/instructor/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          action: "draft",
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to save draft");
      }

      // Update courseId and silently update URL if saving new course for first time
      if (data.courseId) {
        if (!currentCourseId) {
          setCurrentCourseId(data.courseId);
          if (typeof window !== "undefined") {
            window.history.replaceState(null, "", `${basePath}/courses/${data.courseId}/edit`);
          }
        }
      }

      const nowStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setLastSaved(`Draft saved at ${nowStr}`);
      setSavedSnapshot(snapshotAtSave);
      showToast(isAutoSave ? `Draft auto-saved (${nowStr})` : "Draft saved successfully", "success");
      return true;
    } catch (err: any) {
      console.error("Save draft error:", err);
      const errMsg = err.message || "Failed to save draft";
      if (!isAutoSave) {
        setSubmissionError(errMsg);
        showToast(errMsg, "error");
      }
      return false;
    } finally {
      setIsSavingDraft(false);
    }
  }, [
    basePath,
    currentCourseId,
    title,
    slug,
    code,
    subtitle,
    description,
    level,
    deliveryType,
    contactHours,
    price,
    originalPrice,
    thumbnailUrl,
    promoVideoUrl,
    badge,
    instructorName,
    whatYoullLearn,
    includesList,
    targetAudience,
    requirements,
    modules,
    isSavingDraft,
    isPublishing
  ]);

  const {
    isModalOpen: isUnsavedModalOpen,
    isSaving: isSavingBeforeLeave,
    saveError: unsavedSaveError,
    allowNextNavigation,
    handleSaveAndLeave,
    handleDiscardAndLeave,
    handleCancelModal,
  } = useUnsavedChangesGuard({
    isDirty,
    onSave: () => handleSaveDraft(false),
  });

  // Auto-Save 30-second interval
  useEffect(() => {
    const interval = setInterval(() => {
      if (isDirty && (title.trim().length > 0 || modules.length > 0)) {
        handleSaveDraft(true);
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [isDirty, title, modules, handleSaveDraft]);

  // Submit for Approval Handler
  const handleSubmitForApproval = async () => {
    setSubmissionError(null);

    // Validation
    if (!title.trim()) {
      setSubmissionError("Please enter a Course Title in Tab 1.");
      setActiveTab("metadata");
      return;
    }
    if (!slug.trim()) {
      setSubmissionError("Please enter a valid unique Course Slug in Tab 1.");
      setActiveTab("metadata");
      return;
    }
    if (!code.trim()) {
      setSubmissionError("Please enter a Course Code (e.g. PVOL101) in Tab 1.");
      setActiveTab("metadata");
      return;
    }
    if (modules.length === 0) {
      setSubmissionError("Please configure at least 1 Module in Tab 2.");
      setActiveTab("curriculum");
      return;
    }

    setIsPublishing(true);

    try {
      const payload = {
        courseId: currentCourseId,
        action: "submit",
        submitForApproval: true,
        title: title.trim(),
        slug: slug.trim().toLowerCase(),
        code: code.trim().toUpperCase(),
        subtitle: subtitle.trim(),
        description: description.trim() || `Professional accredited program in ${title}.`,
        level,
        deliveryType,
        contactHours: Number(contactHours) || 40,
        price: Number(price) || 0,
        originalPrice: originalPrice !== "" ? Number(originalPrice) : null,
        publish: false,
        whatYoullLearn: whatYoullLearn.filter((item) => item.trim().length > 0),
        includesList: includesList.filter((item) => item.trim().length > 0),
        targetAudience: targetAudience.filter((item) => item.trim().length > 0),
        requirements: requirements.filter((item) => item.trim().length > 0),
        thumbnailUrl: thumbnailUrl || null,
        imageUrl: thumbnailUrl || null,
        promoVideoUrl: promoVideoUrl.trim() || null,
        badge: badge.trim() || null,
        instructorName: instructorName.trim() || "Engr. Asanga",
        modules: modules.map((m, mIdx) => ({
          title: m.title.trim(),
          order: mIdx + 1,
          description: m.description.trim(),
          lessons: m.lessons.map((l, lIdx) => ({
            title: l.title.trim(),
            order: lIdx + 1,
            durationText: l.durationText.trim() || "30m",
            videoUrl: l.videoUrl.trim(),
            isPreview: l.isPreview,
            technicalSheetUrl: l.technicalSheetUrl.trim() || null,
          })),
          hasQuiz: m.hasQuiz,
          quiz: m.hasQuiz && m.quiz.title.trim()
            ? {
              title: m.quiz.title.trim(),
              passingScore: m.quiz.passingScore || 70,
              questions: m.quiz.questions
                .filter((q) => q.question.trim().length > 0)
                .map((q) => ({
                  question: q.question.trim(),
                  options: q.options.map((opt) => opt.trim()).filter(Boolean),
                  correctOptionIndex: q.correctOptionIndex,
                  explanation: q.explanation.trim() || "Verified by Subway Schools curriculum board.",
                })),
            }
            : null,
        })),
      };

      const response = await fetch("/api/instructor/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to submit course for approval");
      }

      setSavedSnapshot(currentSnapshotRef.current);
      allowNextNavigation();
      showToast("Course submitted for Program Admin approval!", "success");
      router.push(basePath);
    } catch (err: any) {
      setSubmissionError(err.message || "An unexpected error occurred while submitting the course for approval.");
    } finally {
      setIsPublishing(false);
    }
  };

  // Calculation for discount preview
  const calculatedDiscount = originalPrice && Number(originalPrice) > Number(price)
    ? Math.round(((Number(originalPrice) - Number(price)) / Number(originalPrice)) * 100)
    : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-24 selection:bg-[#2B82C9] selection:text-white">
      {/* Studio Header Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5 shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href={basePath}
              prefetch={false}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 border border-slate-200 transition-colors cursor-pointer"
              title="Return to Instructor Studio"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                  INSTRUCTOR STUDIO
                </span>
                <span className="text-xs text-slate-400">/</span>
                <span className="text-xs text-slate-500 font-mono uppercase">
                  {mode === "edit"
                    ? initialCourse?.status === "PUBLISHED"
                      ? "PUBLISHED PROGRAM (LOCKED)"
                      : initialCourse?.status === "PENDING_APPROVAL"
                        ? "PENDING REVIEW"
                        : initialCourse?.status === "REVISION_REQUESTED"
                          ? "REVISION REQUESTED"
                          : "DRAFT CURRICULUM"
                    : "NEW PROGRAM ARCHITECT"}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate max-w-md sm:max-w-xl">
                {title || "Untitled Solar Engineering Course"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Auto-save timestamp indicator */}
            {lastSaved && (
              <span className="hidden lg:flex items-center gap-1.5 text-xs font-mono text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{lastSaved}</span>
              </span>
            )}

            {/* Save Draft Button */}
            <button
              onClick={() => handleSaveDraft(false)}
              disabled={isSavingDraft || isPublishing}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer disabled:opacity-50"
              title="Save changes as a draft without submitting"
            >
              {isSavingDraft ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2B82C9]" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{isSavingDraft ? "Saving..." : "Save Draft"}</span>
            </button>

            {/* Submit for Approval Button */}
            <button
              onClick={handleSubmitForApproval}
              disabled={isSavingDraft || isPublishing}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
              title="Submit completed syllabus to Program Administration for review"
            >
              {isPublishing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{isPublishing ? "Submitting..." : "Submit for Approval"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Studio Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        {/* Validation Alert */}
        {submissionError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-rose-900">Curriculum Verification Error</p>
              <p>{submissionError}</p>
            </div>
          </div>
        )}

        {/* Tab Navigation Controls */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2 sm:gap-3 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs">
            <button
              onClick={() => setActiveTab("metadata")}
              className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${activeTab === "metadata"
                  ? "bg-[#2B82C9] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>1. Core Course Metadata</span>
            </button>

            <button
              onClick={() => setActiveTab("curriculum")}
              className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${activeTab === "curriculum"
                  ? "bg-[#2B82C9] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
            >
              <Layers className="w-4 h-4" />
              <span>2. Modular Curriculum &amp; Videos ({modules.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("review")}
              className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${activeTab === "review"
                  ? "bg-[#2B82C9] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
            >
              <Eye className="w-4 h-4" />
              <span>3. Live Preview &amp; Submit</span>
            </button>
          </div>

          <span className="hidden md:inline-flex text-xs font-mono text-slate-500">
            Total Modules: <strong className="text-slate-900 ml-1">{modules.length}</strong> • Lessons:{" "}
            <strong className="text-slate-900 ml-1">
              {modules.reduce((sum, m) => sum + m.lessons.length, 0)}
            </strong>
          </span>
        </div>

        {/* TAB 1: CORE COURSE METADATA */}
        {activeTab === "metadata" && (
          <div className="space-y-8 animate-in fade-in duration-200">
            {/* Essential Identifiers */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-bold text-slate-900">1.1 Course Identifiers &amp; Positioning</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Define the primary course headline, unique course slug, and accredited code.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2 space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Course Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. Commercial &amp; Industrial Solar PV Sizing Masterclass"
                    className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2B82C9] text-sm sm:text-base font-semibold"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Course Slug (URL Route) *
                  </label>
                  <div className="flex items-center rounded-xl bg-white border border-slate-300 focus-within:border-[#2B82C9] overflow-hidden">
                    <span className="px-3 text-xs text-slate-500 font-mono bg-slate-100 border-r border-slate-200 select-none py-3">
                      /courses/
                    </span>
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => {
                        setSlug(e.target.value.toLowerCase().trim());
                        setIsDirty(true);
                      }}
                      placeholder="commercial-industrial-solar"
                      className="w-full px-3 py-3 bg-transparent text-slate-900 placeholder-slate-400 font-mono text-xs focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Course Code (e.g. PVOL101) *
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value.toUpperCase().trim());
                      setIsDirty(true);
                    }}
                    placeholder="PVOL202"
                    className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 font-mono text-xs focus:outline-none focus:border-[#2B82C9]"
                  />
                </div>

                <div className="md:col-span-2 space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Subtitle / Target Hook
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => {
                      setSubtitle(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="Comprehensive practical commissioning of multi-megawatt string inverters and energy storage systems"
                    className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2B82C9] text-xs sm:text-sm"
                  />
                </div>

                <div className="md:col-span-2 space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Course Description
                  </label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="Detailed syllabus overview and practical engineering capabilities acquired upon graduation..."
                    className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2B82C9] text-xs sm:text-sm leading-relaxed"
                  />
                </div>
              </div>
            </div>

            {/* Delivery, Pricing & Accreditation */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-bold text-slate-900">1.2 Delivery Parameters, Hours &amp; Tuition (NGN)</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Configure pacing, contact hours, and accredited tuition fees.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Curriculum Level
                  </label>
                  <select
                    value={level}
                    onChange={(e: any) => {
                      setLevel(e.target.value);
                      setIsDirty(true);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs focus:outline-none focus:border-[#2B82C9]"
                  >
                    <option value="INTRODUCTORY">INTRODUCTORY</option>
                    <option value="INTERMEDIATE">INTERMEDIATE</option>
                    <option value="ADVANCED">ADVANCED</option>
                    <option value="COMPREHENSIVE_MASTERCLASS">COMPREHENSIVE MASTERCLASS</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Delivery Mode
                  </label>
                  <select
                    value={deliveryType}
                    onChange={(e: any) => {
                      setDeliveryType(e.target.value);
                      setIsDirty(true);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs focus:outline-none focus:border-[#2B82C9]"
                  >
                    <option value="SELF_PACED">Self-Paced (On-Demand)</option>
                    <option value="COHORT">Scheduled Live Cohort</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Contact Hours
                  </label>
                  <input
                    type="number"
                    value={contactHours}
                    onChange={(e) => {
                      setContactHours(Number(e.target.value));
                      setIsDirty(true);
                    }}
                    min={1}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs font-mono focus:outline-none focus:border-[#2B82C9]"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Badge Callout
                  </label>
                  <input
                    type="text"
                    value={badge}
                    onChange={(e) => {
                      setBadge(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="e.g. Industry Accredited"
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-xs focus:outline-none focus:border-[#2B82C9]"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Tuition Fee (NGN ₦) *
                  </label>
                  <input
                    type="number"
                    value={price}
                    onChange={(e) => {
                      setPrice(Number(e.target.value));
                      setIsDirty(true);
                    }}
                    min={0}
                    step={1000}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300 font-mono text-sm font-bold text-[#2B82C9] focus:outline-none focus:border-[#2B82C9]"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Original Strike Price (NGN ₦)
                  </label>
                  <input
                    type="number"
                    value={originalPrice}
                    onChange={(e) => {
                      setOriginalPrice(e.target.value === "" ? "" : Number(e.target.value));
                      setIsDirty(true);
                    }}
                    min={0}
                    step={1000}
                    placeholder="Optional discount anchor"
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 font-mono text-xs focus:outline-none focus:border-[#2B82C9]"
                  />
                  {calculatedDiscount !== null && (
                    <span className="text-[10px] text-emerald-600 font-mono font-bold block">
                      Save {calculatedDiscount}%
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Lead Faculty / Mentor
                  </label>
                  <input
                    type="text"
                    value={instructorName}
                    onChange={(e) => {
                      setInstructorName(e.target.value);
                      setIsDirty(true);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs focus:outline-none focus:border-[#2B82C9]"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                    Promo Video URL (HLS / MP4)
                  </label>
                  <input
                    type="text"
                    value={promoVideoUrl}
                    onChange={(e) => {
                      setPromoVideoUrl(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="https://.../preview.mp4"
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-xs font-mono focus:outline-none focus:border-[#2B82C9]"
                  />
                </div>
              </div>
            </div>

            {/* Thumbnail Selection & Upload */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">1.3 Course Media &amp; Thumbnail Art</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Upload an authentic high-resolution field photography asset or choose an official preset.
                  </p>
                </div>

                <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 max-w-fit">
                  <button
                    type="button"
                    onClick={() => setThumbnailSourceTab("upload")}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${thumbnailSourceTab === "upload"
                        ? "bg-[#2B82C9] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Image</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setThumbnailSourceTab("presets")}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${thumbnailSourceTab === "presets"
                        ? "bg-[#2B82C9] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Stock Presets</span>
                  </button>
                </div>
              </div>

              {thumbnailSourceTab === "upload" ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(false);
                      if (e.dataTransfer.files?.[0]) {
                        handleFileSelect(e.dataTransfer.files[0]);
                      }
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`md:col-span-2 border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center transition-all cursor-pointer ${dragOver
                        ? "border-[#2B82C9] bg-sky-50"
                        : "border-slate-300 bg-slate-50 hover:border-slate-400 hover:bg-slate-100/70"
                      }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          handleFileSelect(e.target.files[0]);
                        }
                      }}
                      className="hidden"
                    />

                    <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-[#2B82C9] mb-3 shadow-xs">
                      {isUploading ? (
                        <RefreshCw className="w-6 h-6 animate-spin text-[#2B82C9]" />
                      ) : (
                        <Upload className="w-6 h-6" />
                      )}
                    </div>

                    <p className="text-sm font-bold text-slate-900 mb-1">
                      {isUploading ? "Compressing & Optimizing Thumbnail..." : "Click or drag & drop high-res thumbnail"}
                    </p>
                    <p className="text-xs text-slate-500 mb-3 font-mono">
                      PNG, JPG, or WEBP (Auto-compressed to &lt;150KB, 1280px max)
                    </p>

                    {uploadError && (
                      <p className="text-xs text-rose-600 font-semibold mt-2">{uploadError}</p>
                    )}
                  </div>

                  {/* Live Preview Card */}
                  <div className="space-y-2">
                    <span className="text-xs font-mono font-bold text-slate-500 uppercase">Live Image Preview</span>
                    <div className="relative aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={localPreview || thumbnailUrl}
                        alt="Course Thumbnail"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-transparent to-transparent flex items-end p-3">
                        <span className="text-[10px] font-mono text-white/95 bg-slate-900/60 px-2 py-0.5 rounded backdrop-blur-xs truncate max-w-[240px]">
                          {thumbnailUrl ? (thumbnailUrl.startsWith("data:") ? "Embedded Data URL (Canvas Optimized)" : thumbnailUrl) : "No thumbnail set"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  {PRESET_THUMBNAILS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        setThumbnailUrl(preset.url);
                        setLocalPreview(null);
                        setIsDirty(true);
                      }}
                      className={`relative aspect-video rounded-xl overflow-hidden border-2 text-left group transition-all cursor-pointer ${thumbnailUrl === preset.url
                          ? "border-[#2B82C9] ring-2 ring-sky-200"
                          : "border-slate-200 hover:border-slate-300"
                        }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-slate-900/50 p-2 flex items-end">
                        <span className="text-[10px] font-bold text-white leading-tight">
                          {preset.label}
                        </span>
                      </div>
                      {thumbnailUrl === preset.url && (
                        <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#2B82C9] text-white flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Learning Outcomes */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-bold text-slate-900">1.4 LEARNING OUTCOMES</h2>
                <p className="text-xs text-slate-500 mt-1">
                  After completing the course, the learner should be able to:
                </p>
              </div>

              <div className="space-y-3">
                {whatYoullLearn.map((outcome, idx) => {
                  const isDragging = draggingItem?.listType === "outcomes" && draggingItem?.index === idx;
                  const isDragOver = dragOverItem?.listType === "outcomes" && dragOverItem?.index === idx && draggingItem?.index !== idx;

                  return (
                    <div
                      key={idx}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", `outcomes:${idx}`);
                        setDraggingItem({ listType: "outcomes", index: idx });
                      }}
                      onDragEnd={() => {
                        setDraggingItem(null);
                        setDragOverItem(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverItem?.index !== idx || dragOverItem?.listType !== "outcomes") {
                          setDragOverItem({ listType: "outcomes", index: idx });
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDraggingItem(null);
                        setDragOverItem(null);
                        const data = e.dataTransfer.getData("text/plain");
                        if (!data) return;
                        const [sourceType, fromIndexStr] = data.split(":");
                        if (sourceType === "outcomes") {
                          const fromIndex = Number(fromIndexStr);
                          if (!isNaN(fromIndex)) {
                            handleReorder("outcomes", fromIndex, idx);
                          }
                        }
                      }}
                      className={`flex items-center gap-3 p-3 rounded-xl border text-xs sm:text-sm text-slate-800 transition-all group select-none ${isDragging
                          ? "opacity-50 scale-[0.99] border-[#2B82C9] bg-sky-50"
                          : isDragOver
                            ? "border-[#2B82C9] bg-sky-50 shadow-sm ring-1 ring-sky-200"
                            : "bg-slate-50 border-slate-200 hover:border-slate-300"
                        }`}
                    >
                      <GripVertical className="w-4 h-4 cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 mr-1 shrink-0 transition-colors" />
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="flex-1 select-text">{outcome}</span>
                      <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem("outcomes", idx, "up")}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 disabled:hover:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed"
                          title="Move up"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === whatYoullLearn.length - 1}
                          onClick={() => moveItem("outcomes", idx, "down")}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 disabled:hover:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed"
                          title="Move down"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeOutcome(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer ml-1"
                          title="Delete outcome"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="text"
                    value={newOutcome}
                    onChange={(e) => setNewOutcome(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addOutcome();
                      }
                    }}
                    placeholder="Add an actionable skill outcome and press Enter..."
                    className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-xs focus:outline-none focus:border-[#2B82C9]"
                  />
                  <button
                    type="button"
                    onClick={addOutcome}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Outcome</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Course Includes Package */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-bold text-slate-900">1.5 This Course Includes</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Deliverables, calculation spreadsheets, and certification deliverables.
                </p>
              </div>

              <div className="space-y-3">
                {includesList.map((inc, idx) => {
                  const isDragging = draggingItem?.listType === "inclusions" && draggingItem?.index === idx;
                  const isDragOver = dragOverItem?.listType === "inclusions" && dragOverItem?.index === idx && draggingItem?.index !== idx;

                  return (
                    <div
                      key={idx}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", `inclusions:${idx}`);
                        setDraggingItem({ listType: "inclusions", index: idx });
                      }}
                      onDragEnd={() => {
                        setDraggingItem(null);
                        setDragOverItem(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverItem?.index !== idx || dragOverItem?.listType !== "inclusions") {
                          setDragOverItem({ listType: "inclusions", index: idx });
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDraggingItem(null);
                        setDragOverItem(null);
                        const data = e.dataTransfer.getData("text/plain");
                        if (!data) return;
                        const [sourceType, fromIndexStr] = data.split(":");
                        if (sourceType === "inclusions") {
                          const fromIndex = Number(fromIndexStr);
                          if (!isNaN(fromIndex)) {
                            handleReorder("inclusions", fromIndex, idx);
                          }
                        }
                      }}
                      className={`flex items-center gap-3 p-3 rounded-xl border text-xs sm:text-sm text-slate-800 transition-all group select-none ${isDragging
                          ? "opacity-50 scale-[0.99] border-[#2B82C9] bg-sky-50"
                          : isDragOver
                            ? "border-[#2B82C9] bg-sky-50 shadow-sm ring-1 ring-sky-200"
                            : "bg-slate-50 border-slate-200 hover:border-slate-300"
                        }`}
                    >
                      <GripVertical className="w-4 h-4 cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 mr-1 shrink-0 transition-colors" />
                      <Award className="w-4 h-4 text-[#2B82C9] shrink-0" />
                      <span className="flex-1 select-text">{inc}</span>
                      <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem("inclusions", idx, "up")}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 disabled:hover:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed"
                          title="Move up"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === includesList.length - 1}
                          onClick={() => moveItem("inclusions", idx, "down")}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 disabled:hover:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed"
                          title="Move down"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeInclusion(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer ml-1"
                          title="Delete inclusion"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="text"
                    value={newInclusion}
                    onChange={(e) => setNewInclusion(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addInclusion();
                      }
                    }}
                    placeholder="Add an included resource deliverable..."
                    className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-xs focus:outline-none focus:border-[#2B82C9]"
                  />
                  <button
                    type="button"
                    onClick={addInclusion}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 1.6 Target Audience */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-bold text-slate-900 uppercase tracking-wide">1.6 Target Audience</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Define who should take this course (displayed under &apos;Who this course is for&apos; on the course page).
                </p>
              </div>

              <div className="space-y-3">
                {targetAudience.map((audience, idx) => {
                  const isDragging = draggingItem?.listType === "targetAudience" && draggingItem?.index === idx;
                  const isDragOver = dragOverItem?.listType === "targetAudience" && dragOverItem?.index === idx && draggingItem?.index !== idx;

                  return (
                    <div
                      key={idx}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", `targetAudience:${idx}`);
                        setDraggingItem({ listType: "targetAudience", index: idx });
                      }}
                      onDragEnd={() => {
                        setDraggingItem(null);
                        setDragOverItem(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverItem?.index !== idx || dragOverItem?.listType !== "targetAudience") {
                          setDragOverItem({ listType: "targetAudience", index: idx });
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDraggingItem(null);
                        setDragOverItem(null);
                        const data = e.dataTransfer.getData("text/plain");
                        if (!data) return;
                        const [sourceType, fromIndexStr] = data.split(":");
                        if (sourceType === "targetAudience") {
                          const fromIndex = Number(fromIndexStr);
                          if (!isNaN(fromIndex)) {
                            handleReorder("targetAudience", fromIndex, idx);
                          }
                        }
                      }}
                      className={`flex items-center gap-3 p-3 rounded-xl border text-xs sm:text-sm text-slate-800 transition-all group select-none ${isDragging
                          ? "opacity-50 scale-[0.99] border-[#2B82C9] bg-sky-50"
                          : isDragOver
                            ? "border-[#2B82C9] bg-sky-50 shadow-sm ring-1 ring-sky-200"
                            : "bg-slate-50 border-slate-200 hover:border-slate-300"
                        }`}
                    >
                      <GripVertical className="w-4 h-4 cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 mr-1 shrink-0 transition-colors" />
                      <Users className="w-4 h-4 text-purple-600 shrink-0" />
                      <span className="flex-1 select-text">{audience}</span>
                      <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem("targetAudience", idx, "up")}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 disabled:hover:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed"
                          title="Move up"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === targetAudience.length - 1}
                          onClick={() => moveItem("targetAudience", idx, "down")}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 disabled:hover:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed"
                          title="Move down"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeAudience(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer ml-1"
                          title="Delete audience item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="text"
                    value={newAudience}
                    onChange={(e) => setNewAudience(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addAudience();
                      }
                    }}
                    placeholder="e.g. Electrical engineers, technicians, and installers aiming for commercial EPC mastery"
                    className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-xs focus:outline-none focus:border-[#2B82C9]"
                  />
                  <button
                    type="button"
                    onClick={addAudience}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Audience</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 1.7 Course Prerequisites & Requirements */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-bold text-slate-900 uppercase tracking-wide">1.7 Course Prerequisites &amp; Requirements</h2>
                <p className="text-xs text-slate-500 mt-1">
                  List tools, background knowledge, or equipment students need before enrolling.
                </p>
              </div>

              <div className="space-y-3">
                {requirements.map((req, idx) => {
                  const isDragging = draggingItem?.listType === "requirements" && draggingItem?.index === idx;
                  const isDragOver = dragOverItem?.listType === "requirements" && dragOverItem?.index === idx && draggingItem?.index !== idx;

                  return (
                    <div
                      key={idx}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", `requirements:${idx}`);
                        setDraggingItem({ listType: "requirements", index: idx });
                      }}
                      onDragEnd={() => {
                        setDraggingItem(null);
                        setDragOverItem(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverItem?.index !== idx || dragOverItem?.listType !== "requirements") {
                          setDragOverItem({ listType: "requirements", index: idx });
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDraggingItem(null);
                        setDragOverItem(null);
                        const data = e.dataTransfer.getData("text/plain");
                        if (!data) return;
                        const [sourceType, fromIndexStr] = data.split(":");
                        if (sourceType === "requirements") {
                          const fromIndex = Number(fromIndexStr);
                          if (!isNaN(fromIndex)) {
                            handleReorder("requirements", fromIndex, idx);
                          }
                        }
                      }}
                      className={`flex items-center gap-3 p-3 rounded-xl border text-xs sm:text-sm text-slate-800 transition-all group select-none ${isDragging
                          ? "opacity-50 scale-[0.99] border-[#2B82C9] bg-sky-50"
                          : isDragOver
                            ? "border-[#2B82C9] bg-sky-50 shadow-sm ring-1 ring-sky-200"
                            : "bg-slate-50 border-slate-200 hover:border-slate-300"
                        }`}
                    >
                      <GripVertical className="w-4 h-4 cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 mr-1 shrink-0 transition-colors" />
                      <CheckSquare className="w-4 h-4 text-amber-600 shrink-0" />
                      <span className="flex-1 select-text">{req}</span>
                      <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem("requirements", idx, "up")}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 disabled:hover:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed"
                          title="Move up"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === requirements.length - 1}
                          onClick={() => moveItem("requirements", idx, "down")}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 disabled:hover:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed"
                          title="Move down"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeRequirement(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer ml-1"
                          title="Delete requirement"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="text"
                    value={newRequirement}
                    onChange={(e) => setNewRequirement(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addRequirement();
                      }
                    }}
                    placeholder="e.g. Basic understanding of electrical principles (Voltage, Current, Resistance)"
                    className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-xs focus:outline-none focus:border-[#2B82C9]"
                  />
                  <button
                    type="button"
                    onClick={addRequirement}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Requirement</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4">
              <button
                type="button"
                onClick={() => setActiveTab("curriculum")}
                className="px-6 py-3 rounded-xl bg-[#2B82C9] hover:bg-[#1e68a6] text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <span>Proceed to Tab 2: Curriculum &amp; Videos</span>
                <ChevronDown className="w-4 h-4 -rotate-90" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: MODULAR CURRICULUM & VIDEOS */}
        {activeTab === "curriculum" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-slate-900">2. Modular Syllabus &amp; Technical Lessons</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Organize chapters into progressive modules with video lectures and quizzes.
                </p>
              </div>

              <button
                type="button"
                onClick={addModule}
                className="px-4 py-2.5 rounded-xl bg-[#2B82C9] hover:bg-[#1e68a6] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer max-w-fit"
              >
                <Plus className="w-4 h-4" />
                <span>Add Module Chapter</span>
              </button>
            </div>

            {/* Modules List */}
            <div className="space-y-5">
              {modules.map((mod, mIdx) => {
                const isExpanded = expandedModules[mod.id] ?? false;

                return (
                  <div
                    key={mod.id}
                    className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden transition-all"
                  >
                    {/* Module Accordion Header */}
                    <div className="p-4 sm:p-5 flex items-center justify-between gap-3 bg-slate-50 border-b border-slate-200">
                      <button
                        type="button"
                        onClick={() => toggleModuleAccordion(mod.id)}
                        className="flex items-center gap-3 text-left flex-1 cursor-pointer"
                      >
                        <div className="w-7 h-7 rounded-lg bg-sky-50 text-[#2B82C9] border border-sky-200 flex items-center justify-center text-xs font-mono font-bold shrink-0">
                          {mIdx + 1}
                        </div>
                        <div>
                          <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                            {mod.title || `Module ${mIdx + 1}`}
                          </h3>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {mod.lessons.length} Lessons • {mod.hasQuiz ? "Includes Quiz Assessment" : "No Quiz"}
                          </span>
                        </div>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => removeModule(mIdx)}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Delete module"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleModuleAccordion(mod.id)}
                          className="p-2 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Module Accordion Body */}
                    {isExpanded && (
                      <div className="p-6 sm:p-8 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-mono font-bold uppercase text-slate-600">
                              Module Title
                            </label>
                            <input
                              type="text"
                              value={mod.title}
                              onChange={(e) => updateModuleTitle(mIdx, e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs font-semibold focus:outline-none focus:border-[#2B82C9]"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-mono font-bold uppercase text-slate-600">
                              Module Overview Description
                            </label>
                            <input
                              type="text"
                              value={mod.description}
                              onChange={(e) => updateModuleDesc(mIdx, e.target.value)}
                              placeholder="Key engineering methodologies acquired..."
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-xs focus:outline-none focus:border-[#2B82C9]"
                            />
                          </div>
                        </div>

                        {/* Lessons List within Module */}
                        <div className="space-y-3 pt-2">
                          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                            <span className="text-xs font-mono font-bold text-slate-600 uppercase tracking-wider">
                              Lessons ({mod.lessons.length})
                            </span>
                            <button
                              type="button"
                              onClick={() => addLesson(mIdx)}
                              className="px-3 py-1 text-xs font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add Lesson</span>
                            </button>
                          </div>

                          <div className="space-y-3">
                            {mod.lessons.map((les, lIdx) => (
                              <div
                                key={les.id}
                                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-2 flex-1">
                                    <Video className="w-4 h-4 text-[#2B82C9] shrink-0" />
                                    <input
                                      type="text"
                                      value={les.title}
                                      onChange={(e) => updateLesson(mIdx, lIdx, "title", e.target.value)}
                                      placeholder="Lesson title..."
                                      className="w-full bg-transparent text-xs font-bold text-slate-900 focus:outline-none border-b border-transparent focus:border-[#2B82C9] pb-0.5"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => removeLesson(mIdx, lIdx)}
                                    className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                  <div>
                                    <label className="block text-[10px] font-mono text-slate-500 mb-1">
                                      Duration (e.g. 45m)
                                    </label>
                                    <input
                                      type="text"
                                      value={les.durationText}
                                      onChange={(e) => updateLesson(mIdx, lIdx, "durationText", e.target.value)}
                                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono text-xs focus:outline-none focus:border-[#2B82C9]"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-[10px] font-mono text-slate-500 mb-1">
                                      Video Stream URL (HLS / MP4)
                                    </label>
                                    <input
                                      type="text"
                                      value={les.videoUrl}
                                      onChange={(e) => updateLesson(mIdx, lIdx, "videoUrl", e.target.value)}
                                      placeholder="https://.../stream.mp4"
                                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 placeholder-slate-400 font-mono text-xs focus:outline-none focus:border-[#2B82C9]"
                                    />
                                  </div>

                                  <div className="flex items-center gap-2 pt-4">
                                    <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-slate-700">
                                      <input
                                        type="checkbox"
                                        checked={les.isPreview}
                                        onChange={(e) => updateLesson(mIdx, lIdx, "isPreview", e.target.checked)}
                                        className="rounded border-slate-300 bg-white text-[#2B82C9] focus:ring-[#2B82C9]"
                                      />
                                      <span>Free Preview Lesson</span>
                                    </label>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Quiz Section within Module */}
                        <div className="pt-4 border-t border-slate-200 space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <HelpCircle className="w-4 h-4 text-emerald-600" />
                              <span className="text-xs font-mono font-bold text-slate-700 uppercase">
                                Module Quiz Assessment
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => toggleQuiz(mIdx)}
                              className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${mod.hasQuiz
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-slate-100 text-slate-700 border border-slate-300 hover:bg-slate-200"
                                }`}
                            >
                              {mod.hasQuiz ? "Quiz Enabled" : "+ Enable Assessment"}
                            </button>
                          </div>

                          {mod.hasQuiz && (
                            <div className="p-5 rounded-xl bg-emerald-50/40 border border-emerald-200 space-y-4">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div className="sm:col-span-2">
                                  <label className="block text-[10px] font-mono text-slate-600 mb-1">
                                    Quiz Assessment Title
                                  </label>
                                  <input
                                    type="text"
                                    value={mod.quiz.title}
                                    onChange={(e) => {
                                      const copy = [...modules];
                                      copy[mIdx].quiz.title = e.target.value;
                                      setModules(copy);
                                      setIsDirty(true);
                                    }}
                                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs font-semibold focus:outline-none focus:border-emerald-500"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[10px] font-mono text-slate-600 mb-1">
                                    Passing Score Threshold (%)
                                  </label>
                                  <input
                                    type="number"
                                    value={mod.quiz.passingScore}
                                    onChange={(e) => updateQuizPassingScore(mIdx, Number(e.target.value))}
                                    min={50}
                                    max={100}
                                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono text-xs focus:outline-none focus:border-emerald-500"
                                  />
                                </div>
                              </div>

                              {/* Questions List */}
                              <div className="space-y-4 pt-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-mono text-slate-600">
                                    Questions ({mod.quiz.questions.length})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => addQuestion(mIdx)}
                                    className="px-2.5 py-1 text-[11px] font-bold rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
                                  >
                                    + Add Question
                                  </button>
                                </div>

                                {mod.quiz.questions.map((q, qIdx) => (
                                  <div
                                    key={q.id}
                                    className="p-4 rounded-xl bg-white border border-slate-200 space-y-3"
                                  >
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="flex items-center gap-2 flex-1">
                                        <span className="text-xs font-mono font-bold text-emerald-600">
                                          Q{qIdx + 1}.
                                        </span>
                                        <input
                                          type="text"
                                          value={q.question}
                                          onChange={(e) => updateQuestion(mIdx, qIdx, "question", e.target.value)}
                                          className="w-full bg-transparent text-xs font-bold text-slate-900 focus:outline-none border-b border-slate-200 focus:border-emerald-500 pb-1"
                                        />
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => removeQuestion(mIdx, qIdx)}
                                        className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>

                                    {/* Options */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                      {q.options.map((opt, optIdx) => (
                                        <div
                                          key={optIdx}
                                          className={`flex items-center gap-2 p-2 rounded-lg border text-xs ${q.correctOptionIndex === optIdx
                                              ? "border-emerald-300 bg-emerald-50"
                                              : "border-slate-200 bg-slate-50"
                                            }`}
                                        >
                                          <input
                                            type="radio"
                                            name={`correct-${mod.id}-${q.id}`}
                                            checked={q.correctOptionIndex === optIdx}
                                            onChange={() => updateQuestion(mIdx, qIdx, "correctOptionIndex", optIdx)}
                                            className="text-emerald-600 focus:ring-emerald-500"
                                          />
                                          <input
                                            type="text"
                                            value={opt}
                                            onChange={(e) => updateOption(mIdx, qIdx, optIdx, e.target.value)}
                                            className="w-full bg-transparent text-xs text-slate-800 focus:outline-none"
                                          />
                                        </div>
                                      ))}
                                    </div>

                                    <div>
                                      <input
                                        type="text"
                                        value={q.explanation}
                                        onChange={(e) => updateQuestion(mIdx, qIdx, "explanation", e.target.value)}
                                        placeholder="Explanation / technical rationale shown after answering..."
                                        className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 placeholder-slate-400 text-[11px] focus:outline-none focus:border-emerald-500"
                                      />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-6 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab("metadata")}
                className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Back to Tab 1: Metadata
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("review")}
                className="px-6 py-2.5 rounded-xl bg-[#2B82C9] hover:bg-[#1e68a6] text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <span>Proceed to Tab 3: Live Preview</span>
                <ChevronDown className="w-4 h-4 -rotate-90" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: LIVE PREVIEW & FINAL PUBLICATION */}
        {activeTab === "review" && (
          <div className="space-y-8 animate-in fade-in duration-200">
            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">3. Public Student Catalog Preview</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Inspect how this accredited program will appear to prospective candidates before submitting to Program Administration for approval.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleSaveDraft(false)}
                  disabled={isSavingDraft || isPublishing}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSavingDraft ? "Saving..." : "Save Draft"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSubmitForApproval}
                  disabled={isSavingDraft || isPublishing}
                  className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  {isPublishing ? (
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>{isPublishing ? "Submitting..." : "Submit for Approval"}</span>
                </button>
              </div>
            </div>

            {/* Mock Course Detail View */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              {/* Mock Banner */}
              <div className="p-6 sm:p-10 bg-gradient-to-r from-sky-50 via-white to-slate-50 border-b border-slate-200">
                <div className="max-w-4xl space-y-4">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded bg-sky-50 text-[#2B82C9] border border-sky-200 text-xs font-mono font-bold">
                      {code || "COURSE CODE"}
                    </span>
                    <span className="px-2.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-xs font-mono uppercase">
                      {level}
                    </span>
                    {badge && (
                      <span className="px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                        {badge}
                      </span>
                    )}
                  </div>

                  <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                    {title || "Untitled Solar Engineering Course"}
                  </h1>

                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
                    {subtitle || description || "Comprehensive accredited technical training syllabus."}
                  </p>

                  <div className="flex items-center flex-wrap gap-6 text-xs text-slate-500 pt-2 font-mono">
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#2B82C9]" />
                      <span>{contactHours} Contact Hours</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-emerald-600" />
                      <span>{modules.length} Modules ({modules.reduce((s, m) => s + m.lessons.length, 0)} Lessons)</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-500" />
                      <span>Official Certificate of Completion</span>
                    </span>
                  </div>

                  <div className="pt-4 flex items-center gap-4">
                    <span className="text-3xl font-black text-slate-900 font-mono">
                      ₦{Number(price).toLocaleString()}
                    </span>
                    {originalPrice && Number(originalPrice) > Number(price) && (
                      <span className="text-lg text-slate-400 line-through font-mono">
                        ₦{Number(originalPrice).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Mock Body */}
              <div className="p-6 sm:p-10 space-y-8 bg-white">
                {/* Learning Outcomes */}
                <div className="space-y-4">
                  <h3 className="text-base font-bold text-slate-900 uppercase tracking-wider font-mono">
                    What You&apos;ll Learn
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {whatYoullLearn.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-700">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Who This Course Is For */}
                {targetAudience.length > 0 && (
                  <div className="space-y-4 pt-4 border-t border-slate-200">
                    <h3 className="text-base font-bold text-slate-900 uppercase tracking-wider font-mono">
                      Who This Course Is For
                    </h3>
                    <div className="space-y-2">
                      {targetAudience.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-700">
                          <Users className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Requirements */}
                {requirements.length > 0 && (
                  <div className="space-y-4 pt-4 border-t border-slate-200">
                    <h3 className="text-base font-bold text-slate-900 uppercase tracking-wider font-mono">
                      Requirements &amp; Prerequisites
                    </h3>
                    <div className="space-y-2">
                      {requirements.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-700">
                          <CheckSquare className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Course Content Breakdown */}
                <div className="space-y-4 pt-4 border-t border-slate-200">
                  <h3 className="text-base font-bold text-slate-900 uppercase tracking-wider font-mono">
                    Course Content ({modules.length} Modules)
                  </h3>
                  <div className="space-y-2">
                    {modules.map((m, idx) => (
                      <div
                        key={m.id}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded bg-sky-50 text-[#2B82C9] border border-sky-200 font-mono font-bold flex items-center justify-center text-[11px]">
                            {idx + 1}
                          </span>
                          <span className="font-bold text-slate-900">{m.title}</span>
                        </div>
                        <span className="text-slate-500 font-mono text-[11px]">
                          {m.lessons.length} lessons {m.hasQuiz ? "• Quiz" : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Floating Alert Toast */}
      {toast?.show && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-lg border flex items-center gap-3 text-xs font-semibold animate-in slide-in-from-bottom-5 duration-200 ${toast.type === "success"
              ? "bg-white text-emerald-700 border-emerald-200"
              : "bg-white text-rose-700 border-rose-200"
            }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <UnsavedChangesModal
        isOpen={isUnsavedModalOpen}
        isSaving={isSavingBeforeLeave}
        saveError={unsavedSaveError || submissionError}
        onSaveAndLeave={handleSaveAndLeave}
        onDiscardAndLeave={handleDiscardAndLeave}
        onCancel={handleCancelModal}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        itemName={deleteTarget?.label || "item"}
        onConfirm={confirmItemDeletion}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
