"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { PRODUCT_NAME } from "@/product/info";
import {
  acknowledgeSafetyNotice,
  hasAcknowledgedSafetyNotice,
  subscribeSafetyNotice,
} from "@/product/safety";

function getSafetyGateOpen(): boolean {
  return !hasAcknowledgedSafetyNotice();
}

function getServerSafetyGateOpen(): boolean {
  return false;
}

export function SafetyGate() {
  const open = useSyncExternalStore(
    subscribeSafetyNotice,
    getSafetyGateOpen,
    getServerSafetyGateOpen,
  );

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="safety-title"
        className="w-full max-w-lg rounded-sm border border-zinc-700 bg-[#16191f] p-5 shadow-2xl"
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-400">
          Public beta
        </p>
        <h2 id="safety-title" className="mt-1 text-base font-semibold text-zinc-100">
          Before you preview a show
        </h2>
        <div className="mt-3 space-y-3 text-xs leading-5 text-zinc-400">
          <p>
            {PRODUCT_NAME} can flash strobes, blinders, lasers, and high-contrast
            beams. Do not use the preview if you have photosensitive epilepsy or
            are sensitive to flashing lights.
          </p>
          <p>
            This is a visualization tool. It is not a certified laser-safety
            system, lighting desk, or substitute for a qualified operator.
          </p>
          <p>
            Projects, songs, and analysis stay in this browser. Clearing site
            data removes them. Analysis and generated shows can be imperfect
            during the beta.
          </p>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/legal" className="text-xs text-amber-400 hover:text-amber-300">
            Read the legal and safety notes
          </Link>
          <button
            type="button"
            className="h-8 rounded-sm bg-amber-500 px-3 text-xs font-semibold text-black hover:bg-amber-400"
            onClick={() => acknowledgeSafetyNotice()}
          >
            I understand
          </button>
        </div>
      </div>
    </div>
  );
}
