export function DashboardIntro() {
  return (
    <section className="rounded-sm border border-zinc-800 bg-[#14171c] p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-400">
        Public beta
      </p>
      <h1 className="mt-1 text-lg font-semibold text-zinc-100">
        Design a festival rig, analyze a song, and preview a generated lightshow.
      </h1>
      <p className="mt-2 max-w-3xl text-xs leading-5 text-zinc-400">
        Create a project from the outdoor mainstage, warehouse rave hall, or
        Rotterdam dock hall. Upload MP3, WAV, or FLAC audio, analyze it on this
        device, then generate
        and preview a synchronized show in 3D. Manual timeline editing, video
        export, and DMX output are not in this beta.
      </p>
      <ol className="mt-3 grid gap-2 text-[11px] leading-5 text-zinc-400 sm:grid-cols-2 lg:grid-cols-4">
        <li className="rounded-sm border border-zinc-800 bg-[#101318] px-2 py-2">
          1. Create a project
        </li>
        <li className="rounded-sm border border-zinc-800 bg-[#101318] px-2 py-2">
          2. Load a song locally
        </li>
        <li className="rounded-sm border border-zinc-800 bg-[#101318] px-2 py-2">
          3. Analyze and generate
        </li>
        <li className="rounded-sm border border-zinc-800 bg-[#101318] px-2 py-2">
          4. Preview in the viewport
        </li>
      </ol>
    </section>
  );
}
