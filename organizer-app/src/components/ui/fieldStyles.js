export const fieldClass = (hasError) =>
  `block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-offset-0 disabled:bg-slate-100 ${
    hasError
      ? "border-rose-400 focus:outline-rose-500"
      : "border-slate-300 focus:outline-brand-600"
  }`;
