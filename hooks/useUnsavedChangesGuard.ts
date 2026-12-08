"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface UseUnsavedChangesGuardOptions {
  isDirty: boolean;
  onSave: () => Promise<boolean>;
}

/**
 * Protects dirty forms against browser unload, internal link clicks,
 * browser back navigation, and explicit navigation helpers.
 */
export function useUnsavedChangesGuard({
  isDirty,
  onSave,
}: UseUnsavedChangesGuardOptions) {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const isDirtyRef = useRef(isDirty);
  const bypassRef = useRef(false);
  const pendingActionRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    isDirtyRef.current = isDirty;
    if (!isDirty) {
      bypassRef.current = false;
    }
  }, [isDirty]);

  // Browser tab close / reload guard
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirtyRef.current || bypassRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

  // Intercept clicks on internal anchor links while dirty
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (!isDirtyRef.current || bypassRef.current) return;
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href") || "";
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:") ||
        rawHref.startsWith("javascript:")
      ) {
        return;
      }

      let resolved: URL;
      try {
        resolved = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (resolved.origin !== window.location.origin) return;

      const targetPath = `${resolved.pathname}${resolved.search}${resolved.hash}`;
      const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (targetPath === currentPath) return;

      e.preventDefault();
      e.stopPropagation();

      setSaveError(null);
      pendingActionRef.current = () => {
        bypassRef.current = true;
        router.push(targetPath);
      };
      setIsModalOpen(true);
    };

    document.addEventListener("click", handleDocumentClick, true);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
    };
  }, [router]);

  // Guard browser Back / Forward button while dirty
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      if (!isDirtyRef.current || bypassRef.current) return;

      e.stopImmediatePropagation();
      window.history.pushState(null, "", window.location.href);

      setSaveError(null);
      pendingActionRef.current = () => {
        bypassRef.current = true;
        window.history.back();
      };
      setIsModalOpen(true);
    };

    window.addEventListener("popstate", handlePopState, true);
    return () => {
      window.removeEventListener("popstate", handlePopState, true);
    };
  }, []);

  const confirmNavigation = useCallback(
    (actionOrUrl: string | (() => void)) => {
      const execute =
        typeof actionOrUrl === "string"
          ? () => {
              bypassRef.current = true;
              router.push(actionOrUrl);
            }
          : () => {
              bypassRef.current = true;
              actionOrUrl();
            };

      if (!isDirtyRef.current || bypassRef.current) {
        execute();
        return;
      }

      setSaveError(null);
      pendingActionRef.current = execute;
      setIsModalOpen(true);
    },
    [router]
  );

  const allowNextNavigation = useCallback(() => {
    bypassRef.current = true;
  }, []);

  const handleSaveAndLeave = useCallback(async () => {
    setIsSaving(true);
    setSaveError(null);

    try {
      const ok = await onSave();
      if (!ok) {
        setSaveError("Could not save changes. Please review any validation errors and try again.");
        setIsSaving(false);
        return;
      }

      const action = pendingActionRef.current;
      pendingActionRef.current = null;
      bypassRef.current = true;
      setIsModalOpen(false);
      setIsSaving(false);

      if (action) {
        action();
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Failed to save changes before leaving."
      );
      setIsSaving(false);
    }
  }, [onSave]);

  const handleDiscardAndLeave = useCallback(() => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    bypassRef.current = true;
    setIsModalOpen(false);
    setSaveError(null);

    if (action) {
      action();
    }
  }, []);

  const handleCancelModal = useCallback(() => {
    if (isSaving) return;
    pendingActionRef.current = null;
    setSaveError(null);
    setIsModalOpen(false);
  }, [isSaving]);

  return {
    isModalOpen,
    isSaving,
    saveError,
    confirmNavigation,
    allowNextNavigation,
    handleSaveAndLeave,
    handleDiscardAndLeave,
    handleCancelModal,
  };
}

