import type { JSX, ReactNode } from "react";

import { Building2 } from "lucide-react";

export const instant = false;

export default function AuthLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>): JSX.Element {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(var(--border-subtle) 1px, transparent 1px), linear-gradient(90deg, var(--border-subtle) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          maskImage: "radial-gradient(ellipse at center, black 20%, transparent 70%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, black 20%, transparent 70%)",
        }}
      />
      <div className="animate-page relative w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-[#0a0d18] shadow-[0_10px_30px_-10px_var(--accent)]">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-lg font-semibold tracking-tight text-foreground">RentControl</p>
          <p className="mt-1 text-sm text-muted-foreground">Gestão imobiliária e financeira</p>
        </div>
        <div className="card p-6 shadow-2xl sm:p-8">{children}</div>
      </div>
    </div>
  );
}
