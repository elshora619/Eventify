import { forwardRef } from "react";
import { fieldClass } from "./fieldStyles";

const Input = forwardRef(function Input({ error, className = "", ...props }, ref) {
  return (
    <input
      ref={ref}
      aria-invalid={error ? "true" : undefined}
      className={`${fieldClass(!!error)} ${className}`}
      {...props}
    />
  );
});

export default Input;
