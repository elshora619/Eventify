import { forwardRef } from "react";
import { fieldClass } from "./fieldStyles";

const Select = forwardRef(function Select({ error, className = "", children, ...props }, ref) {
  return (
    <select
      ref={ref}
      aria-invalid={error ? "true" : undefined}
      className={`${fieldClass(!!error)} ${className}`}
      {...props}
    >
      {children}
    </select>
  );
});

export default Select;
