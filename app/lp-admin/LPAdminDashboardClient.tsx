"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  Plus,
  Copy,
  ExternalLink,
  Edit3,
  Trash2,
  CheckCircle,
  Eye,
  EyeOff,
  Layers,
  Search,
  ArrowLeft,
  LogOut,
  Lock,
  Loader2,
  AlertCircle,
  X,
  Share2,
} from "lucide-react";
import { SerializedLandingPage } from "@/lib/landing-page-types";
import {
  createLandingPage,
  duplicateLandingPage,
  bulkDuplicateLandingPages,
  togglePublishLandingPage,
  deleteLandingPage,
} from "./actions/lp-actions";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import UnsavedChangesModal from "@/components/ui/UnsavedChangesModal";
import NotificationBell from "@/components/announcements/NotificationBell";
import { SafeReturnLink, withFromParam } from "@/lib/navigation";

interface LPAdminDashboardClientProps {
  initialPages: SerializedLandingPage[];
  user: {
    name: string;
    email: string;
    role: string;
  };
  backLink?: SafeReturnLink | null;
  fromParam?: string | null;
}

export default function LPAdminDashboardClient({
  initialPages,
  user,
  backLink,
  fromParam,
}: LPAdminDashboardClientProps) {
  const [pages, setPages] = useState<SerializedLandingPage[]>(initialPages);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "DRAFT">("ALL");

  // Modals state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [singleDupModalOpen, setSingleDupModalOpen] = useState(false);
  const [bulkDupModalOpen, setBulkDupModalOpen] = useState(false);

  // Create form state
  const [createTitle, setCreateTitle] = useState("");
  const [createSlug, setCreateSlug] = useState("");
  const [createWhatsapp, setCreateWhatsapp] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Single Duplicate form state
  const [dupSourceId, setDupSourceId] = useState("");
  const [dupTitle, setDupTitle] = useState("");
  const [dupSlug, setDupSlug] = useState("");
  const [dupPlaceholders, setDupPlaceholders] = useState(false);
  const [dupLoading, setDupLoading] = useState(false);
  const [dupError, setDupError] = useState<string | null>(null);

  // Bulk Duplicate form state
  const [bulkSourceId, setBulkSourceId] = useState(pages[0]?.id || "");
  const [bulkPlaceholders, setBulkPlaceholders] = useState(false);
  const [bulkRows, setBulkRows] = useState([
    { title: "Solar Ad Campaign 1", slug: "solar-ad-1" },
    { title: "Solar Ad Campaign 2", slug: "solar-ad-2" },
    { title: "Solar Ad Campaign 3", slug: "solar-ad-3" },
    { title: "Solar Ad Campaign 4", slug: "solar-ad-4" },
    { title: "Solar Ad Campaign 5", slug: "solar-ad-5" },
    { title: "Solar Ad Campaign 6", slug: "solar-ad-6" },
    { title: "Solar Ad Campaign 7", slug: "solar-ad-7" },
  ]);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Delete Confirmation Modal state
  const [deleteTargetPage, setDeleteTargetPage] = useState<SerializedLandingPage | null>(null);
  const [isDeletingPage, setIsDeletingPage] = useState(false);
  const [deletePageError, setDeletePageError] = useState<string | null>(null);

  // Modal Unsaved Changes Prompt state
  const [discardPromptModal, setDiscardPromptModal] = useState<"create" | "duplicate" | "bulk" | null>(null);
  const [dupInitialSnapshot, setDupInitialSnapshot] = useState("");
  const [bulkInitialSnapshot, setBulkInitialSnapshot] = useState("");

  // Action status feedback
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 4000);
  };

  // Helper to live-sanitize slug input
  const cleanInputSlug = (val: string) => {
    return val
      .toLowerCase()
      .replace(/[\s_]+/g, "-")
      .replace(/[^a-z0-9-]/g, "")
      .replace(/-+/g, "-");
  };

  // Filtered pages
  const filteredPages = pages.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.slug.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      statusFilter === "ALL"
        ? true
        : statusFilter === "PUBLISHED"
          ? p.isPublished
          : !p.isPublished;
    return matchesSearch && matchesStatus;
  });

  // Handlers
  const submitCreateLandingPage = async (): Promise<boolean> => {
    setCreateError(null);
    setCreateLoading(true);

    try {
      const res = await createLandingPage({
        title: createTitle,
        slug: createSlug,
        whatsappUrl: createWhatsapp,
      });

      if (res.success) {
        showNotice(`Created new landing page: /lp/${res.slug}`);
        setCreateModalOpen(false);
        setCreateTitle("");
        setCreateSlug("");
        setCreateWhatsapp("");
        setDiscardPromptModal(null);
        // Reload page to refresh RSC state
        window.location.reload();
        return true;
      }
      return false;
    } catch (err: unknown) {
      setCreateError(
        err instanceof Error ? err.message : "Failed to create landing page."
      );
      return false;
    } finally {
      setCreateLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCreateLandingPage();
  };

  const openDuplicateModal = (page: SerializedLandingPage) => {
    const initialTitle = `${page.title} (Copy)`;
    const initialSlug = cleanInputSlug(`${page.slug}-copy`);
    setDupSourceId(page.id);
    setDupTitle(initialTitle);
    setDupSlug(initialSlug);
    setDupPlaceholders(false);
    setDupError(null);
    setDupInitialSnapshot(
      JSON.stringify({ title: initialTitle, slug: initialSlug, placeholders: false })
    );
    setSingleDupModalOpen(true);
  };

  const submitDuplicateLandingPage = async (): Promise<boolean> => {
    setDupError(null);
    setDupLoading(true);

    try {
      const res = await duplicateLandingPage(
        dupSourceId,
        dupSlug,
        dupTitle,
        dupPlaceholders
      );

      if (res.success) {
        showNotice(`Duplicated landing page: /lp/${res.slug}`);
        setSingleDupModalOpen(false);
        setDiscardPromptModal(null);
        window.location.reload();
        return true;
      }
      return false;
    } catch (err: unknown) {
      setDupError(
        err instanceof Error ? err.message : "Failed to duplicate landing page."
      );
      return false;
    } finally {
      setDupLoading(false);
    }
  };

  const handleDuplicate = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitDuplicateLandingPage();
  };

  const submitBulkDuplicateLandingPages = async (): Promise<boolean> => {
    setBulkError(null);
    setBulkLoading(true);

    try {
      const res = await bulkDuplicateLandingPages(
        bulkSourceId || pages[0]?.id,
        bulkRows,
        bulkPlaceholders
      );

      if (res.success) {
        showNotice(`Successfully generated ${res.count} campaign landing pages!`);
        setBulkDupModalOpen(false);
        setDiscardPromptModal(null);
        window.location.reload();
        return true;
      }
      return false;
    } catch (err: unknown) {
      setBulkError(
        err instanceof Error ? err.message : "Failed to create batch duplicates."
      );
      return false;
    } finally {
      setBulkLoading(false);
    }
  };

  const handleBulkDuplicate = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitBulkDuplicateLandingPages();
  };

  const handleTogglePublish = async (id: string, currentTitle: string) => {
    try {
      const res = await togglePublishLandingPage(id);
      setPages((prev) =>
        prev.map((p) => (p.id === id ? { ...p, isPublished: res.isPublished } : p))
      );
      showNotice(
        `'${currentTitle}' is now ${res.isPublished ? "PUBLISHED (Live)" : "DRAFT (Hidden)"}.`
      );
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to toggle status.");
    }
  };

  const openDeletePageModal = (page: SerializedLandingPage) => {
    if (page.slug === "solar") return;
    setDeletePageError(null);
    setDeleteTargetPage(page);
  };

  const handleConfirmDeletePage = async () => {
    if (!deleteTargetPage || deleteTargetPage.slug === "solar") return;
    setIsDeletingPage(true);
    setDeletePageError(null);

    try {
      await deleteLandingPage(deleteTargetPage.id);
      setPages((prev) => prev.filter((p) => p.id !== deleteTargetPage.id));
      showNotice(`Deleted landing page '/lp/${deleteTargetPage.slug}'.`);
      setDeleteTargetPage(null);
    } catch (err: unknown) {
      setDeletePageError(
        err instanceof Error ? err.message : "Failed to delete landing page."
      );
    } finally {
      setIsDeletingPage(false);
    }
  };

  const isCreateDirty = Boolean(
    createTitle.trim() || createSlug.trim() || createWhatsapp.trim()
  );
  const isDuplicateDirty =
    singleDupModalOpen &&
    JSON.stringify({
      title: dupTitle,
      slug: dupSlug,
      placeholders: dupPlaceholders,
    }) !== dupInitialSnapshot;
  const isBulkDirty =
    bulkDupModalOpen &&
    JSON.stringify({
      sourceId: bulkSourceId,
      placeholders: bulkPlaceholders,
      rows: bulkRows,
    }) !== bulkInitialSnapshot;

  const attemptCloseCreateModal = () => {
    if (createLoading) return;
    if (isCreateDirty) {
      setDiscardPromptModal("create");
    } else {
      setCreateModalOpen(false);
    }
  };

  const attemptCloseDuplicateModal = () => {
    if (dupLoading) return;
    if (isDuplicateDirty) {
      setDiscardPromptModal("duplicate");
    } else {
      setSingleDupModalOpen(false);
    }
  };

  const attemptCloseBulkModal = () => {
    if (bulkLoading) return;
    if (isBulkDirty) {
      setDiscardPromptModal("bulk");
    } else {
      setBulkDupModalOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col antialiased">

      {/* ─── Top Studio Navbar ─── */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">

          {/* Brand Left */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white p-1 border border-slate-200 flex items-center justify-center shrink-0 shadow-2xs">
              <Image
                src="/images/subway-logo.png"
                alt="Subway Schools Logo"
                width={36}
                height={36}
                className="object-contain"
                priority
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-900 text-base tracking-wide">
                  Landing Page Studio
                </span>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  {user.role}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                Campaign Funnel CMS &amp; URL Slug Manager
              </p>
            </div>
          </div>

          {/* User & Actions Right */}
          <div className="flex items-center gap-3">
            <NotificationBell currentPortal="/lp-admin" />
            {backLink && (
              <Link
                href={backLink.href}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{backLink.label}</span>
              </Link>
            )}

            <button
              onClick={() => signOut({ callbackUrl: "/lp-admin/login" })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-700 hover:bg-red-100 bg-red-50 border border-red-200 transition cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* ─── Main Content ─── */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">

        {/* Toast Notice */}
        {actionNotice && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center justify-between shadow-sm animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{actionNotice}</span>
            </div>
            <button
              onClick={() => setActionNotice(null)}
              className="text-emerald-600 hover:text-emerald-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ─── Header Hero & Quick Metrics ─── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-200">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Campaign Landing Pages
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Create, duplicate, and customize high-converting webinar funnels with unique URL slugs.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={() => {
                setCreateError(null);
                setCreateModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-amber-500 hover:bg-amber-600 text-white shadow-sm active:scale-95 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Page</span>
            </button>

            <button
              onClick={() => {
                setBulkError(null);
                setBulkInitialSnapshot(
                  JSON.stringify({
                    sourceId: bulkSourceId,
                    placeholders: bulkPlaceholders,
                    rows: bulkRows,
                  })
                );
                setBulkDupModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-[#2B82C9] hover:bg-[#226ba8] text-white shadow-sm active:scale-95 transition cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span>Bulk Duplicate (7 Pages)</span>
            </button>
          </div>
        </div>

        {/* ─── Quick KPI Cards ─── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
              Total Funnel Pages
            </span>
            <span className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 block">
              {pages.length}
            </span>
          </div>
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
              Live &amp; Published
            </span>
            <span className="text-2xl sm:text-3xl font-black text-emerald-700 mt-1 block">
              {pages.filter((p) => p.isPublished).length}
            </span>
          </div>
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
              Draft / Hidden
            </span>
            <span className="text-2xl sm:text-3xl font-black text-slate-700 mt-1 block">
              {pages.filter((p) => !p.isPublished).length}
            </span>
          </div>
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
              Auto-Reflow Engine
            </span>
            <span className="text-2xl sm:text-3xl font-black text-emerald-700 mt-1 block">
              Active
            </span>
          </div>
        </div>

        {/* ─── Search & Filters Bar ─── */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title or /lp/ slug..."
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {(["ALL", "PUBLISHED", "DRAFT"] as const).map((filter) => (
              <button
                key={filter}
                onClick={() => setStatusFilter(filter)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${statusFilter === filter
                    ? "bg-amber-50 text-amber-800 border-amber-300"
                    : "text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border-slate-200"
                  }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        {/* ─── Landing Pages Inventory Table ─── */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-mono text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-4">Page Title &amp; Live Slug</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Media Mode</th>
                  <th className="px-6 py-4">Funnel WhatsApp</th>
                  <th className="px-6 py-4">Last Updated</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white text-xs sm:text-sm">
                {filteredPages.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                      No landing pages match your search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredPages.map((page) => (
                    <tr
                      key={page.id}
                      className="hover:bg-slate-50 transition-colors group"
                    >
                      {/* Title & Slug */}
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              {page.title}
                            </span>
                            {page.slug === "solar" && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                <Lock className="w-3 h-3" /> Master
                              </span>
                            )}
                          </div>
                          <Link
                            href={`/lp/${page.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-mono text-[#2B82C9] hover:text-blue-700 transition"
                          >
                            <span>/lp/{page.slug}</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4">
                        <button
                          onClick={() => handleTogglePublish(page.id, page.title)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${page.isPublished
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                              : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                            }`}
                          title="Click to toggle status"
                        >
                          {page.isPublished ? (
                            <>
                              <Eye className="w-3 h-3" />
                              <span>Published</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" />
                              <span>Draft</span>
                            </>
                          )}
                        </button>
                      </td>

                      {/* Media Mode */}
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Auto-Reflow
                        </span>
                      </td>

                      {/* WhatsApp Indicator */}
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-mono">
                          <Share2 className="w-3 h-3" />
                          <span>Connected</span>
                        </span>
                      </td>

                      {/* Date */}
                      <td className="px-6 py-4 text-xs text-slate-500 font-mono">
                        {new Date(page.updatedAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {/* Live Preview */}
                          <Link
                            href={`/lp/${page.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-xl text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 transition"
                            title="Open Live Landing Page"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>

                          {/* Edit Full Page */}
                          <Link
                            href={withFromParam(`/lp-admin/${page.id}/edit`, fromParam)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-amber-800 hover:bg-amber-100 bg-amber-50 border border-amber-200 transition"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </Link>

                          {/* Duplicate */}
                          <button
                            onClick={() => openDuplicateModal(page)}
                            className="p-2 rounded-xl text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
                            title="Duplicate as new campaign URL"
                          >
                            <Copy className="w-4 h-4" />
                          </button>

                          {/* Delete */}
                          <button
                            disabled={page.slug === "solar"}
                            onClick={() => openDeletePageModal(page)}
                            className={`p-2 rounded-xl transition border ${page.slug === "solar"
                                ? "text-slate-400 bg-slate-100 border-slate-200 cursor-not-allowed"
                                : "text-red-700 hover:bg-red-100 bg-red-50 border-red-200 cursor-pointer"
                              }`}
                            title={
                              page.slug === "solar"
                                ? "Master page is protected"
                                : "Delete Landing Page"
                            }
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* ═════════════════════════════════════════════════════════════════════
          MODAL 1: CREATE NEW LANDING PAGE
         ═════════════════════════════════════════════ */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in"
          onClick={attemptCloseCreateModal}
        >
          <div
            className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xl text-slate-900 space-y-6 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-slate-900">Create New Landing Page</h3>
                <p className="text-xs text-slate-500">
                  Initializes a new funnel cloning the master solar template structure.
                </p>
              </div>
              <button
                type="button"
                onClick={attemptCloseCreateModal}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Internal Page Title
                </label>
                <input
                  type="text"
                  required
                  value={createTitle}
                  onChange={(e) => {
                    setCreateTitle(e.target.value);
                    if (!createSlug) {
                      setCreateSlug(cleanInputSlug(e.target.value));
                    }
                  }}
                  placeholder="e.g. Lagos Facebook Ad Campaign"
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              {/* Locked Prefix URL Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Locked Target URL Slug
                </label>
                <div className="flex items-center rounded-xl bg-white border border-slate-300 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 overflow-hidden">
                  <span className="px-3.5 py-2.5 text-xs font-mono font-bold text-amber-800 bg-amber-50 border-r border-slate-300 shrink-0 select-none">
                    subwayschools.com/lp/
                  </span>
                  <input
                    type="text"
                    required
                    value={createSlug}
                    onChange={(e) => setCreateSlug(cleanInputSlug(e.target.value))}
                    placeholder="solar-lagos-ads"
                    className="w-full px-3 py-2.5 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 font-mono focus:outline-none"
                  />
                </div>
                <p className="text-[11px] text-slate-500 font-mono">
                  Live URL will be: /lp/{createSlug || "[slug]"}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  WhatsApp Group Invite Link (Optional override)
                </label>
                <input
                  type="url"
                  value={createWhatsapp}
                  onChange={(e) => setCreateWhatsapp(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={attemptCloseCreateModal}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createLoading}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white flex items-center gap-2 transition disabled:opacity-50 cursor-pointer"
                >
                  {createLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>Create Page</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════
          MODAL 2: SINGLE DUPLICATE
         ═════════════════════════════════════════════ */}
      {singleDupModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in"
          onClick={attemptCloseDuplicateModal}
        >
          <div
            className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xl text-slate-900 space-y-6 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-slate-900">Duplicate Landing Page</h3>
                <p className="text-xs text-slate-500">
                  Clones content into a dedicated new campaign URL slug.
                </p>
              </div>
              <button
                type="button"
                onClick={attemptCloseDuplicateModal}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {dupError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{dupError}</span>
              </div>
            )}

            <form onSubmit={handleDuplicate} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  New Internal Title
                </label>
                <input
                  type="text"
                  required
                  value={dupTitle}
                  onChange={(e) => setDupTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              {/* Locked Prefix URL Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  New Unique URL Slug
                </label>
                <div className="flex items-center rounded-xl bg-white border border-slate-300 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 overflow-hidden">
                  <span className="px-3.5 py-2.5 text-xs font-mono font-bold text-amber-800 bg-amber-50 border-r border-slate-300 shrink-0 select-none">
                    subwayschools.com/lp/
                  </span>
                  <input
                    type="text"
                    required
                    value={dupSlug}
                    onChange={(e) => setDupSlug(cleanInputSlug(e.target.value))}
                    className="w-full px-3 py-2.5 bg-transparent text-sm text-slate-900 font-mono focus:outline-none"
                  />
                </div>
                <p className="text-[11px] text-slate-500 font-mono">
                  Live URL will be: /lp/{dupSlug || "[slug]"}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    Clear Media URLs on Duplicate
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    Start with empty media slots (the live page reflows cleanly without placeholders).
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={dupPlaceholders}
                  onChange={(e) => setDupPlaceholders(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={attemptCloseDuplicateModal}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={dupLoading}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white flex items-center gap-2 transition disabled:opacity-50 cursor-pointer"
                >
                  {dupLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Copy className="w-4 h-4" />}
                  <span>Duplicate Page</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════
          MODAL 3: BULK DUPLICATE (7 PAGES)
         ═════════════════════════════════════════════ */}
      {bulkDupModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in overflow-y-auto"
          onClick={attemptCloseBulkModal}
        >
          <div
            className="w-full max-w-3xl my-8 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xl text-slate-900 space-y-6 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#2B82C9]" />
                  <span>Bulk Duplicate — Create 7 Campaign Funnels</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Generate multiple campaign landing pages simultaneously with customized locked URL paths.
                </p>
              </div>
              <button
                type="button"
                onClick={attemptCloseBulkModal}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {bulkError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{bulkError}</span>
              </div>
            )}

            <form onSubmit={handleBulkDuplicate} className="space-y-6">
              {/* Source Page Selection & Option */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Source Template Page
                  </label>
                  <select
                    value={bulkSourceId}
                    onChange={(e) => setBulkSourceId(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  >
                    {pages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} (/lp/{p.slug})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 self-end">
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      Clear Media URLs
                    </span>
                    <span className="text-[11px] text-slate-500 block">
                      Start fresh with clean empty slots (auto-reflows cleanly)
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={bulkPlaceholders}
                    onChange={(e) => setBulkPlaceholders(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* 7 Rows */}
              <div className="space-y-3">
                <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider block">
                  Target 7 Pages Configuration:
                </label>
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {bulkRows.map((row, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row items-center gap-3"
                    >
                      <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 font-mono text-xs font-bold flex items-center justify-center shrink-0 border border-blue-200">
                        {String(idx + 1).padStart(2, "0")}
                      </span>

                      {/* Title */}
                      <input
                        type="text"
                        required
                        value={row.title}
                        onChange={(e) => {
                          const updated = [...bulkRows];
                          updated[idx].title = e.target.value;
                          setBulkRows(updated);
                        }}
                        placeholder={`Page ${idx + 1} Title`}
                        className="w-full sm:w-1/2 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />

                      {/* Locked Prefix Slug */}
                      <div className="w-full sm:w-1/2 flex items-center rounded-xl bg-white border border-slate-300 overflow-hidden">
                        <span className="px-2 py-2 text-[10px] font-mono text-blue-700 bg-blue-50 border-r border-slate-300 shrink-0 select-none">
                          /lp/
                        </span>
                        <input
                          type="text"
                          required
                          value={row.slug}
                          onChange={(e) => {
                            const updated = [...bulkRows];
                            updated[idx].slug = cleanInputSlug(e.target.value);
                            setBulkRows(updated);
                          }}
                          placeholder={`slug-${idx + 1}`}
                          className="w-full px-2.5 py-2 bg-transparent text-xs text-slate-900 font-mono focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={attemptCloseBulkModal}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bulkLoading}
                  className="px-6 py-2.5 rounded-xl text-xs font-bold bg-[#2B82C9] hover:bg-[#226ba8] text-white flex items-center gap-2 transition disabled:opacity-50 shadow-sm cursor-pointer"
                >
                  {bulkLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                  <span>Generate All 7 Pages</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTargetPage)}
        itemName={deleteTargetPage ? `${deleteTargetPage.title} (/lp/${deleteTargetPage.slug})` : "landing page"}
        errorMessage={deletePageError}
        isDeleting={isDeletingPage}
        onConfirm={handleConfirmDeletePage}
        onCancel={() => {
          if (!isDeletingPage) {
            setDeleteTargetPage(null);
            setDeletePageError(null);
          }
        }}
      />

      <UnsavedChangesModal
        isOpen={Boolean(discardPromptModal)}
        isSaving={createLoading || dupLoading || bulkLoading}
        saveError={
          discardPromptModal === "create"
            ? createError
            : discardPromptModal === "duplicate"
            ? dupError
            : bulkError
        }
        canSave={
          discardPromptModal === "create"
            ? Boolean(createTitle.trim() && createSlug.trim())
            : discardPromptModal === "duplicate"
            ? Boolean(dupTitle.trim() && dupSlug.trim())
            : bulkRows.every((r) => Boolean(r.title.trim() && r.slug.trim()))
        }
        onSaveAndLeave={async () => {
          if (discardPromptModal === "create") {
            await submitCreateLandingPage();
          } else if (discardPromptModal === "duplicate") {
            await submitDuplicateLandingPage();
          } else if (discardPromptModal === "bulk") {
            await submitBulkDuplicateLandingPages();
          }
        }}
        onDiscardAndLeave={() => {
          if (discardPromptModal === "create") {
            setCreateModalOpen(false);
            setCreateTitle("");
            setCreateSlug("");
            setCreateWhatsapp("");
            setCreateError(null);
          } else if (discardPromptModal === "duplicate") {
            setSingleDupModalOpen(false);
            setDupError(null);
          } else if (discardPromptModal === "bulk") {
            setBulkDupModalOpen(false);
            setBulkError(null);
          }
          setDiscardPromptModal(null);
        }}
        onCancel={() => setDiscardPromptModal(null)}
      />
    </div>
  );
}

