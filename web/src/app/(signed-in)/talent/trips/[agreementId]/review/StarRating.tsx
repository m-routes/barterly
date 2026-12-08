"use client";

import { useId } from "react";

/**
 * One to five stars, as a group of radio buttons: arrow keys move between them, and each
 * reads as "3 out of 5".
 */
export function StarRating({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const name = useId();
  return (
    <fieldset className="stars">
      <legend className="stars__label">{label}</legend>
      <div className="stars__options">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={`stars__star${n <= value ? " stars__star--on" : ""}`}>
            <input
              type="radio"
              className="visually-hidden"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
            />
            <span aria-hidden="true">{n <= value ? "★" : "☆"}</span>
            <span className="visually-hidden">{n} out of 5</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A score shown, not picked: "★★★★☆", read as "4 out of 5 stars". */
export function Stars({ rating }: { rating: number }) {
  const n = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span className="stars-shown" role="img" aria-label={`${n} out of 5 stars`}>
      {"★".repeat(n)}
      {"☆".repeat(5 - n)}
    </span>
  );
}
