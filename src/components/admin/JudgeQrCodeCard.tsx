"use client";

import React, { useState, useSyncExternalStore } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  QrCode,
  Smartphone,
} from "lucide-react";

function subscribeNoop() {
  return () => {};
}

function getClientOrigin(): string {
  return typeof window !== "undefined"
    ? window.location.origin
    : "https://kaamigo.vercel.app";
}

function getServerOrigin(): string {
  return "https://kaamigo.vercel.app";
}

interface JudgeQrCodeCardProps {
  onCopied?: (url: string) => void;
}

export function JudgeQrCodeCard({ onCopied }: JudgeQrCodeCardProps) {
  const detectedOrigin = useSyncExternalStore(
    subscribeNoop,
    getClientOrigin,
    getServerOrigin
  );

  const [targetRoute, setTargetRoute] = useState<"/customer" | "/partner">(
    "/customer"
  );
  const [customOrigin, setCustomOrigin] = useState<string>("");
  const [isEditingUrl, setIsEditingUrl] = useState(false);
  const [copied, setCopied] = useState(false);

  const effectiveOrigin = (customOrigin.trim() || detectedOrigin).replace(
    /\/+$/,
    ""
  );
  const qrUrl = `${effectiveOrigin}${targetRoute}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopied(true);
      onCopied?.(qrUrl);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <section className="rounded-2xl border border-[#0F1115] bg-[#0F1115] p-5 text-white shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold tracking-widest text-[#FF6B81] uppercase">
            <QrCode className="h-3.5 w-3.5" />
            Judge Quick-Join QR
          </span>
          <h2 className="mt-0.5 font-heading text-base font-black text-white">
            Scan to Play Live on Your Phone
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setIsEditingUrl((prev) => !prev)}
          title="Set custom LAN IP or deployed domain"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 transition hover:border-[#BE1E36] hover:text-white"
        >
          <Edit3 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Role Target Toggle (/customer default for Judges) */}
      <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-white/[0.06] p-1">
        <button
          type="button"
          onClick={() => setTargetRoute("/customer")}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-extrabold transition ${
            targetRoute === "/customer"
              ? "bg-[#BE1E36] text-white shadow-xs"
              : "text-slate-300 hover:text-white"
          }`}
        >
          <Smartphone className="h-3.5 w-3.5" />
          Customer (/customer)
        </button>
        <button
          type="button"
          onClick={() => setTargetRoute("/partner")}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-extrabold transition ${
            targetRoute === "/partner"
              ? "bg-[#059669] text-white shadow-xs"
              : "text-slate-300 hover:text-white"
          }`}
        >
          Partner (/partner)
        </button>
      </div>

      {/* Scannable High-Contrast QR Code Canvas */}
      <div className="mt-4 flex flex-col items-center">
        <div className="rounded-2xl border-4 border-[#BE1E36]/80 bg-white p-3.5 shadow-xl">
          <QRCodeSVG
            value={qrUrl}
            size={172}
            bgColor="#FFFFFF"
            fgColor="#0F1115"
            level="M"
          />
        </div>

        <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-300">
          Any Tech Expo judge can scan this code to open{" "}
          <strong className="text-white">{targetRoute}</strong> directly with
          zero login wall.
        </p>
      </div>

      {/* Optional Booth LAN / Custom Domain Override */}
      {isEditingUrl && (
        <div className="mt-3 rounded-xl border border-white/15 bg-white/[0.06] p-2.5">
          <label
            htmlFor="admin-qr-origin"
            className="block text-[10px] font-bold tracking-wider text-slate-300 uppercase"
          >
            Override Base URL (e.g. LAN IP or Vercel HTTPS)
          </label>
          <input
            id="admin-qr-origin"
            type="url"
            value={customOrigin}
            onChange={(e) => setCustomOrigin(e.target.value)}
            placeholder={detectedOrigin}
            className="mt-1 w-full rounded-lg border border-white/15 bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-white placeholder:text-slate-500 focus:border-[#BE1E36] focus:outline-none"
          />
        </div>
      )}

      {/* Live URL Bar + Copy + Open */}
      <div className="mt-3.5 flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-3 py-2">
        <span className="min-w-0 flex-1 truncate font-mono text-[11px] font-semibold text-slate-200">
          {qrUrl}
        </span>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#BE1E36]"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[#34D399]" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>

        <a
          href={qrUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Open in new tab"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-slate-200 transition hover:bg-white/20 hover:text-white"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </section>
  );
}
