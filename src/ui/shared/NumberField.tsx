"use client";

interface NumberFieldProps {
  label: string;
  value: number;
  step?: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

export function NumberField({
  label,
  value,
  step = 0.1,
  min,
  max,
  onChange,
}: NumberFieldProps) {
  return (
    <label className="flex items-center gap-1 text-[11px] text-zinc-400">
      <span className="w-4 shrink-0 font-medium text-zinc-500">{label}</span>
      <input
        type="number"
        className="h-6 w-full rounded-sm border border-zinc-700 bg-[#14171c] px-1.5 font-mono text-[11px] text-zinc-100 outline-none focus:border-amber-500/70"
        value={Number.isFinite(value) ? value : 0}
        step={step}
        min={min}
        max={max}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) {
            onChange(next);
          }
        }}
      />
    </label>
  );
}
