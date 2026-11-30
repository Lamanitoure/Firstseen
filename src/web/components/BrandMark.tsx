import React from "react";

interface BrandMarkProps {
  label: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ label }) => {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <svg
        viewBox="0 0 28 16"
        className="h-4 w-7 shrink-0"
        aria-hidden="true"
      >
        <line
          x1="5"
          y1="8"
          x2="23"
          y2="8"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
        <circle cx="5" cy="8" r="3.5" className="fill-lapis-ink" />
        <circle cx="15" cy="8" r="2.2" fill="currentColor" />
        <circle cx="23" cy="8" r="2.2" fill="currentColor" fillOpacity="0.55" />
      </svg>
      <span>{label}</span>
    </span>
  );
};
