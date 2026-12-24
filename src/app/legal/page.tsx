import type { Metadata } from "next";
import { PublicPage } from "@/ui/brand/Brand";
import {
  PRODUCT_COPYRIGHT,
  PRODUCT_LICENSE,
  PRODUCT_NAME,
  PRODUCT_STATUS,
} from "@/product/info";

export const metadata: Metadata = {
  title: "Legal",
};

export default function LegalPage() {
  return (
    <PublicPage title="Legal and safety">
      <p>
        {PRODUCT_NAME} is offered as a {PRODUCT_STATUS.toLowerCase()} under the{" "}
        {PRODUCT_LICENSE} license. Copyright © 2026 {PRODUCT_COPYRIGHT}. The
        software is provided without warranty.
      </p>
      <h2 className="text-sm font-semibold text-zinc-200">Photosensitive warning</h2>
      <p>
        Show preview can include strobes, blinders, lasers, and rapidly changing
        high-contrast light. Do not use the preview if you have photosensitive
        epilepsy or discomfort from flashing lights. Stop immediately if you
        feel dizzy, disoriented, or unwell.
      </p>
      <h2 className="text-sm font-semibold text-zinc-200">Not a safety system</h2>
      <p>
        Laser beams, strobes, and fixture motion in the viewport are a
        visualization. This software is not certified for laser safety, crowd
        safety, or live show control. Do not use it as a substitute for a
        qualified lighting or laser operator.
      </p>
      <h2 className="text-sm font-semibold text-zinc-200">Beta limitations</h2>
      <p>
        Analysis, section detection, and generated shows can be wrong. Projects
        live only in this browser. Timeline editing, project export, video
        render, and DMX output are not part of this beta.
      </p>
      <h2 className="text-sm font-semibold text-zinc-200">License and source</h2>
      <p>
        Because this application includes Essentia.js, public distribution is
        under the GNU Affero General Public License. If you use a hosted copy,
        you must be able to obtain the corresponding source code. See the
        LICENSE and THIRD_PARTY_NOTICES files in the source distribution.
      </p>
    </PublicPage>
  );
}
