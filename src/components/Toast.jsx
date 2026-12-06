import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 items-start gap-3 rounded-2xl border px-5 py-4 shadow-xl ${
        isError
          ? 'border-red-200 bg-red-50 text-red-900'
          : 'border-emerald-200 bg-emerald-50 text-emerald-950'
      }`}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
      )}
      <div className="flex-1 text-base font-medium leading-snug">{toast.message}</div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Close message"
        className="rounded-lg p-1.5 text-slate-500 hover:bg-black/5 hover:text-slate-800"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}
