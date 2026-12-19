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
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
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

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="relative z-10 max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-[30px] border border-black/[0.08] bg-white p-6 shadow-[0_32px_80px_-20px_rgba(18,16,17,0.45)]"
          >
            <button
              type="button"
              onClick={closeAuthModal}
              aria-label="Close sign-in modal"
              className="absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#F2EFEA] text-[#64606A] transition hover:bg-[#E8E4DF] hover:text-[#121011]"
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
