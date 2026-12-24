"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0d0f13] px-4 text-zinc-200">
      <div className="text-sm font-semibold">Something went wrong</div>
      <p className="max-w-md text-center text-xs leading-5 text-zinc-500">
        The public beta hit an unexpected error. Your locally saved projects are
        still in this browser unless site data was cleared.
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="h-8 rounded-sm bg-amber-500 px-3 text-xs font-semibold text-black hover:bg-amber-400"
          onClick={() => retry()}
        >
          Try again
        </button>
        <Link href="/" className="text-xs text-amber-400 hover:text-amber-300">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
