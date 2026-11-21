import type { JSX } from "react";

export default function AuthLoading(): JSX.Element {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="skeleton h-6 w-40 !rounded-lg" />
      <div className="skeleton h-4 w-full !rounded-lg" />
      <div className="skeleton h-11 w-full !rounded-xl" />
      <div className="skeleton h-11 w-full !rounded-xl" />
      <div className="skeleton h-11 w-full !rounded-xl" />
    </div>
  );
}
