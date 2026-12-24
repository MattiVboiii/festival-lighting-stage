import type { Metadata } from "next";
import { PublicPage } from "@/ui/brand/Brand";
import { PRODUCT_NAME } from "@/product/info";

export const metadata: Metadata = {
  title: "Privacy",
};

export default function PrivacyPage() {
  return (
    <PublicPage title="Privacy">
      <p>
        {PRODUCT_NAME} is local-first. There are no accounts, no cloud project
        library, and no upload step for songs or analysis.
      </p>
      <h2 className="text-sm font-semibold text-zinc-200">What stays on this device</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Projects, fixture layouts, and generated shows in IndexedDB</li>
        <li>Imported audio files in IndexedDB</li>
        <li>The safety-notice acknowledgment in local storage</li>
      </ul>
      <h2 className="text-sm font-semibold text-zinc-200">What this beta does not do</h2>
      <p>
        The app does not send your music, analysis, or project files to a
        server for processing. Hosting the website still involves ordinary
        request logs from the host, such as the page URL and browser type.
      </p>
      <h2 className="text-sm font-semibold text-zinc-200">Your control</h2>
      <p>
        Clearing this site&apos;s data in the browser deletes locally stored
        projects and songs. Export is not available in this beta, so keep your
        original audio files if you need them later.
      </p>
    </PublicPage>
  );
}
