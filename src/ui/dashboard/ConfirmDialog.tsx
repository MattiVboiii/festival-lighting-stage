"use client";

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md rounded-sm border border-zinc-700 bg-[#16191f] p-4 shadow-2xl">
        <h2 className="text-sm font-semibold text-zinc-100">{title}</h2>
        <p className="mt-2 text-xs leading-5 text-zinc-400">{message}</p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className="h-7 rounded-sm border border-zinc-600 px-3 text-xs text-zinc-200 hover:bg-zinc-800"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="h-7 rounded-sm bg-red-700 px-3 text-xs font-medium text-white hover:bg-red-600"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
