import type { JSX } from "react";

export default function CobrancasLoading(): JSX.Element {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="skeleton h-14 w-72 !rounded-xl" />
      <div className="skeleton h-40" />
      <div className="skeleton h-32" />
      <div className="skeleton h-32" />
    </div>
  );
}
