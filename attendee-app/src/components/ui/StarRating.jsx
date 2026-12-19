import { useState } from "react";
import { Star } from "lucide-react";

// Display mode: <StarRating value={4.2} />. Input mode: pass onChange.
export default function StarRating({ value = 0, onChange, size = "h-5 w-5", disabled = false }) {
  const [hover, setHover] = useState(0);
  const interactive = !!onChange && !disabled;
  const shown = interactive && hover ? hover : value;

  return (
    <div className="inline-flex items-center gap-0.5" role={interactive ? "radiogroup" : "img"} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = shown >= n - 0.25 ? "fill-amber-400 text-amber-400" : shown >= n - 0.75 ? "fill-amber-200 text-amber-400" : "text-slate-300";
        const star = <Star className={`${size} ${fill}`} />;
        return interactive ? (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onMouseEnter={() => setHover(n)}
            onMouseLeave={() => setHover(0)}
            onClick={() => onChange(n)}
          >
            {star}
          </button>
        ) : (
          <span key={n}>{star}</span>
        );
      })}
    </div>
  );
}
