"use client";

import type { JSX } from "react";

import { Building2, LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { logoutAction } from "@/app/(app)/actions";
import { NAVIGATION_GROUPS } from "@/lib/navigation";

type HeaderProps = {
  userName: string;
  userEmail: string;
};

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RC";
  return `${parts[0]?.[0] ?? "R"}${parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "C" : parts[0]?.[1] ?? "C"}`.toUpperCase();
}

export function Header({ userName, userEmail }: HeaderProps): JSX.Element {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const isActive = (href: string): boolean => pathname === href || pathname.startsWith(`${href}/`);

  const navigation = (
    <nav aria-label="Navegação principal" className="space-y-6">
      {NAVIGATION_GROUPS.map((group) => (
        <div key={group.title}>
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">{group.title}</p>
          <ul className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`group flex min-h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-colors ${
                      active
                        ? "bg-slate-100 text-slate-950"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                    }`}
                  >
                    <Icon className={`h-[17px] w-[17px] shrink-0 ${active ? "text-slate-700" : "text-slate-400 group-hover:text-slate-700"}`} aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[232px] flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-[68px] items-center gap-3 border-b border-slate-100 px-6">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <Building2 className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-slate-950">RentControl</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">{navigation}</div>
        <div className="border-t border-slate-100 p-4">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">{initialsOf(userName)}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">{userName}</p>
              <p className="truncate text-[11px] text-slate-500">{userEmail}</p>
            </div>
            <form action={logoutAction}>
              <button type="submit" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-900" aria-label="Sair" title="Sair">
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/dashboard" className="flex items-center gap-2.5" aria-label="RentControl — Dashboard">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><Building2 className="h-4 w-4" aria-hidden="true" /></span>
            <span className="text-sm font-semibold tracking-tight text-slate-950">RentControl</span>
          </Link>
          <button type="button" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} aria-expanded={menuOpen} aria-controls="menu-mobile" onClick={() => setMenuOpen((open) => !open)}>
            {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
        {menuOpen ? <div id="menu-mobile" className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-slate-100 bg-white px-4 py-5">
          {navigation}
          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
            <div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-900">{userName}</p><p className="truncate text-[11px] text-slate-500">{userEmail}</p></div>
            <form action={logoutAction}><button type="submit" className="btn btn-secondary btn-sm"><LogOut className="h-4 w-4" /> Sair</button></form>
          </div>
        </div> : null}
      </header>
    </>
  );
}
