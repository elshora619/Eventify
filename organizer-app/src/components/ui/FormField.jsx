import { useId, cloneElement, isValidElement } from "react";

// Wraps a control with label, helper text and inline error.
export default function FormField({ label, error, helper, required, children, className = "" }) {
  const id = useId();
  const control = isValidElement(children)
    ? cloneElement(children, { id, error: error ? true : undefined })
    : children;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-rose-600">*</span>}
        </label>
      )}
      {control}
      {helper && !error && <p className="mt-1 text-xs text-slate-500">{helper}</p>}
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}
