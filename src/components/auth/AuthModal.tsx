"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { AuthCard } from "@/components/auth/AuthCard";

export function AuthModal() {
  const {
    isAuthModalOpen,
    authModalMode,
    setAuthModalMode,
    closeAuthModal,
  } = useAuth();

  useEffect(() => {
    if (!isAuthModalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeAuthModal();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeAuthModal, isAuthModalOpen]);

  return (
    <AnimatePresence>
      {isAuthModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sign in or create a Kaamigo account"
          className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-4"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closeAuthModal}
            className="fixed inset-0 bg-[#121011]/55 backdrop-blur-sm"
          />

          {/* Mobile Bottom Sheet / Desktop Centered Modal Card */}
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            className="relative z-10 max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-t-[30px] border border-black/[0.08] bg-white px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_32px_80px_-20px_rgba(18,16,17,0.45)] sm:rounded-[30px] sm:p-6"
          >
            {/* Mobile Sheet Grabber */}
            <div className="mb-3 flex justify-center sm:hidden">
              <span className="h-1 w-10 rounded-full bg-black/15" />
            </div>

            <button
              type="button"
              onClick={closeAuthModal}
              aria-label="Close sign-in modal"
              className="absolute top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#F2EFEA] text-[#64606A] transition hover:bg-[#E8E4DF] hover:text-[#121011] sm:h-8 sm:w-8"
            >
              <X className="h-4 w-4" />
            </button>

            <AuthCard
              mode={authModalMode}
              onChangeMode={setAuthModalMode}
              onContinueAsGuest={closeAuthModal}
              layoutIdPrefix="kaamigo-modal-auth-tab"
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
