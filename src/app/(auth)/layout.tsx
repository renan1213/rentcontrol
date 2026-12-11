import type { JSX, ReactNode } from "react";

import { Building2 } from "lucide-react";

export const instant = false;

export default function AuthLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>): JSX.Element {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 sm:px-6">
      <div className="animate-page w-full max-w-[420px]">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-white">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-base font-semibold tracking-tight text-slate-950">RentControl</p>
          <p className="mt-1 text-sm text-slate-500">Gestão imobiliária e financeira</p>
        </div>
        <div className="card p-6 sm:p-8">{children}</div>
        <p className="mt-5 text-center text-[11px] text-slate-400">Acesso seguro à plataforma RentControl</p>
      </div>
    </div>
  );
}
