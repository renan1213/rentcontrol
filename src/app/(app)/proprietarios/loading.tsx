import type { JSX } from "react";

export default function ProprietariosLoading(): JSX.Element {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="skeleton h-14 w-72 !rounded-xl" />
      <div className="skeleton h-20" />
      <div className="skeleton h-64" />
    </div>
  );
}
