import { Suspense } from "react";
import { EditorShell } from "@/ui/editor/EditorShell";

async function EditorPageContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <EditorShell projectId={projectId} />;
}

export default function EditorPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0d0f13] text-xs text-zinc-500">
          Loading editor…
        </div>
      }
    >
      <EditorPageContent params={params} />
    </Suspense>
  );
}
