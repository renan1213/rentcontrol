import type { JSX } from "react";

export default function AppLoading(): JSX.Element {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="skeleton h-40" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <div className="skeleton h-28" />
        <div className="skeleton h-28" />
        <div className="skeleton h-28 md:col-span-2 xl:col-span-1" />
      </div>
    </div>
  );
}
