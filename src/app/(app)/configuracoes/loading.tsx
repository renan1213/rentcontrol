import type { JSX } from "react";

export default function ConfiguracoesLoading(): JSX.Element {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="skeleton h-14 w-72 !rounded-xl" />
      <div className="skeleton h-28" />
      <div className="skeleton h-48" />
      <div className="skeleton h-48" />
    </div>
  );
}
