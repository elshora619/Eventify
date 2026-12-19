import { forwardRef } from "react";
import { fieldClass } from "./fieldStyles";

const Textarea = forwardRef(function Textarea({ error, className = "", rows = 4, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={error ? "true" : undefined}
      className={`${fieldClass(!!error)} ${className}`}
      {...props}
    />
  );
});

export default Textarea;
