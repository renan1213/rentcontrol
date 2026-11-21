import type { JSX } from "react";

export default function Loading(): JSX.Element {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="skeleton h-14 w-72 !rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-3"><div className="skeleton h-20" /><div className="skeleton h-20" /><div className="skeleton h-20" /></div>
      <div className="skeleton h-64" />
    </div>
  );
}
