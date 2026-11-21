import type { JSX } from "react";

export default function DashboardLoading(): JSX.Element {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando dashboard">
      <div className="skeleton h-16 !rounded-xl" />
      <div className="skeleton h-9 w-2/3 !rounded-lg" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-28" />)}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-28" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="skeleton h-80 lg:col-span-3" />
        <div className="skeleton h-80 lg:col-span-2" />
      </div>
    </div>
  );
}
