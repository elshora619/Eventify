import { useState } from "react";

// 16:9 image with a gradient + category initial fallback
export default function EventImage({ event, className = "" }) {
  const [failed, setFailed] = useState(false);
  if (event.image && !failed) {
    return (
      <img
        src={event.image}
        alt={event.title}
        onError={() => setFailed(true)}
        className={`aspect-video w-full object-cover ${className}`}
      />
    );
  }
  return (
    <div className={`flex aspect-video w-full items-center justify-center bg-gradient-to-br from-brand-500 to-accent-500 text-5xl font-bold text-white/90 ${className}`}>
      {(event.category || event.title || "?").charAt(0).toUpperCase()}
    </div>
  );
}
