import Link from "next/link";
import { BrandLockup } from "@/ui/brand/Brand";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0d0f13] px-4 text-zinc-200">
      <BrandLockup subtitle="Page not found" />
      <p className="max-w-md text-center text-sm text-zinc-500">
        That page is not part of this public beta. Return to the dashboard to
        open or create a project.
      </p>
      <Link href="/" className="text-xs text-amber-400 hover:text-amber-300">
        Back to dashboard
      </Link>
    </div>
  );
}
