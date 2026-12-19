"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { Camera, ImagePlus, Upload } from "lucide-react";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import { cn } from "@/lib/utils";

interface FileUploadDropzoneProps {
  onSelectFile: (file: File) => void;
  onTriggerCamera: () => void;
  onTriggerUpload: () => void;
  className?: string;
}

/**
 * 21st.dev / Aceternity Animated FileUpload Dropzone — tactile isometric grid
 * backdrop with a floating frosted camera tile that elevates on hover/drag-over,
 * revealing a glowing dashed drop frame underneath.
 */
export function FileUploadDropzone({
  onSelectFile,
  onTriggerCamera,
  onTriggerUpload,
  className,
}: FileUploadDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      onSelectFile(file);
    }
  };

  return (
    <motion.div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      whileHover="animate"
      animate={isDragging ? "animate" : "initial"}
      className={cn(
        "group/file relative overflow-hidden rounded-2xl border bg-[#FAF8F5] p-5 text-center transition-colors",
        isDragging
          ? "border-[#BE1E36] bg-[#FDF2F4]/60"
          : "border-black/[0.08] hover:border-black/20",
        className
      )}
    >
      {/* Subtle 21st.dev Architectural Micro-Grid Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,white,transparent_78%)]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(18,16,17,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(18,16,17,0.045) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      />

      {/* Tactile Elevated Floating Tile + Dashed Ghost Frame */}
      <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
        <motion.div
          variants={{
            initial: { opacity: 0 },
            animate: { opacity: 1 },
          }}
          transition={{ duration: 0.25 }}
          className="pointer-events-none absolute inset-2 rounded-2xl border border-dashed border-[#BE1E36]/60 bg-[#BE1E36]/[0.04]"
        />

        <motion.button
          type="button"
          onClick={onTriggerUpload}
          aria-label="Drop or select problem photo"
          variants={{
            initial: { x: 0, y: 0 },
            animate: { x: 10, y: -10 },
          }}
          transition={{ type: "spring", stiffness: 320, damping: 22 }}
          className="relative z-10 flex h-16 w-16 cursor-pointer items-center justify-center rounded-2xl border border-black/[0.07] bg-white text-[#121011] shadow-[0_14px_30px_-10px_rgba(18,16,17,0.22)]"
        >
          {isDragging ? (
            <Upload className="h-6 w-6 text-[#BE1E36]" />
          ) : (
            <Camera className="h-6 w-6 text-[#121011]" />
          )}
        </motion.button>
      </div>

      <p className="relative z-10 mt-1 text-xs font-bold text-[#121011]">
        {isDragging
          ? "Drop photo here to inspect"
          : "Snap, drag & drop, or upload a photo"}
      </p>
      <p className="relative z-10 mt-0.5 text-[11px] text-[#64606A]">
        Helps your technician carry the exact tools &amp; spares
      </p>

      <div className="relative z-10 mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
        <LiquidButton
          size="sm"
          onClick={onTriggerCamera}
          className="h-10 bg-white/80 px-4 text-xs font-bold text-[#121011]"
        >
          <Camera className="h-3.5 w-3.5 text-[#BE1E36]" />
          <span>Take Photo</span>
        </LiquidButton>
        <LiquidButton
          size="sm"
          onClick={onTriggerUpload}
          className="h-10 bg-white/60 px-4 text-xs font-semibold text-[#121011]"
        >
          <ImagePlus className="h-3.5 w-3.5" />
          <span>Upload Photo</span>
        </LiquidButton>
      </div>
    </motion.div>
  );
}
