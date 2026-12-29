import type { Metadata } from "next";
import { PublicPage } from "@/ui/brand/Brand";
import { PRODUCT_NAME, PRODUCT_STATUS, PRODUCT_VERSION } from "@/product/info";

export const metadata: Metadata = {
  title: "About",
};

export default function AboutPage() {
  return (
    <PublicPage title="About">
      <p>
        {PRODUCT_NAME} is a local-first browser studio for festival lighting.
        You can load a stage template, inspect fixtures in 3D, analyze a song on
        this device, and preview an automatically generated lightshow.
      </p>
      <p>
        Version {PRODUCT_VERSION} is a {PRODUCT_STATUS.toLowerCase()}. The
        music-to-preview workflow works. Manual cue editing, a full timeline
        editor, video export, and physical DMX output are still ahead.
      </p>
      <h2 className="text-sm font-semibold text-zinc-200">What works now</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Outdoor EDM mainstage, indoor warehouse rave, and Rotterdam dock hall
          templates
        </li>
        <li>Fixture selection, transforms, grouping, and local save/load</li>
        <li>Local MP3, WAV, and FLAC import and analysis</li>
        <li>Automatic show generation and 3D preview synced to playback</li>
      </ul>
      <h2 className="text-sm font-semibold text-zinc-200">Requirements</h2>
      <p>
        Use a current desktop version of Chrome, Edge, or Firefox with WebGL,
        IndexedDB, and WebAssembly. Audio never needs to leave this device.
      </p>
    </PublicPage>
  );
}
