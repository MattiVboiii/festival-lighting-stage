"use client";

import type { Vec3 } from "@/core/math";
import { NumberField } from "@/ui/shared/NumberField";

interface Vec3FieldsProps {
  label: string;
  value: Vec3;
  step?: number;
  onChange: (value: Vec3) => void;
}

export function Vec3Fields({ label, value, step = 0.1, onChange }: Vec3FieldsProps) {
  return (
    <div className="space-y-1">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
        {label}
      </div>
      <div className="grid grid-cols-3 gap-1">
        <NumberField
          label="X"
          value={value.x}
          step={step}
          onChange={(x) => onChange({ ...value, x })}
        />
        <NumberField
          label="Y"
          value={value.y}
          step={step}
          onChange={(y) => onChange({ ...value, y })}
        />
        <NumberField
          label="Z"
          value={value.z}
          step={step}
          onChange={(z) => onChange({ ...value, z })}
        />
      </div>
    </div>
  );
}
