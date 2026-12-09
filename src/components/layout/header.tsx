"use client";

import type { JSX } from "react";

import { Building2, LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import { logoutAction } from "@/app/(app)/actions";
import { NAVIGATION_GROUPS } from "@/lib/navigation";
import { getNavCompact, getNavCompactServer, subscribeNavCompact } from "@/lib/ui/nav-preference-store";

type HeaderProps = {
  userName: string;
  userEmail: string;
};

const NAV_ITEMS = NAVIGATION_GROUPS.flatMap((group) => group.items);

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RC";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : (parts[0]?.[1] ?? "");
  return `${first}${last}`.toUpperCase();
}

export function Header({ userName, userEmail }: HeaderProps): JSX.Element {
  const pathname = usePathname();
  const compact = useSyncExternalStore(subscribeNavCompact, getNavCompact, getNavCompactServer);
  const [menuOpen, setMenuOpen] = useState(false);
  const isActiveHref = (href: string): boolean => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-30 bg-navy text-white shadow-[0_1px_0_rgba(255,255,255,0.08)]">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-12 items-center justify-between gap-4 border-b border-white/10">
          <Link href="/dashboard" className="flex items-center gap-2.5" aria-label="RentControl — Dashboard">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Building2 className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-tight">RentControl</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/10 hover:text-white md:hidden"
              aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
              aria-expanded={menuOpen}
              aria-controls="menu-mobile"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full border border-accent/50 bg-white/10 text-[11px] font-semibold"
              title={`${userName} — ${userEmail}`}
            >
              {initialsOf(userName)}
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Sair"
                title="Sair"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>

        <nav aria-label="Navegação principal" className="-mx-1 hidden overflow-x-auto px-1 md:block">
          <ul className="flex w-max items-center gap-1 py-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={item.label}
                    title={compact ? item.label : undefined}
                    className={`flex items-center rounded-lg py-2 text-sm font-medium transition-colors ${
                      compact ? "justify-center px-2.5" : "gap-2 px-3"
                    } ${
                      isActive
                        ? "bg-white/10 text-white shadow-[inset_0_-2px_0_0_var(--accent)]"
                        : "text-white/70 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!compact ? <span className="whitespace-nowrap">{item.label}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {menuOpen ? (
        <nav
          id="menu-mobile"
          aria-label="Menu principal"
          className="max-h-[calc(100dvh-3rem)] overflow-y-auto border-t border-white/10 bg-navy px-4 pb-6 pt-3 md:hidden"
        >
          {NAVIGATION_GROUPS.map((group) => (
            <div key={group.title} className="mb-3">
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/45">{group.title}</p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActiveHref(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium ${
                          active ? "bg-white/10 text-white shadow-[inset_3px_0_0_0_var(--accent)]" : "text-white/75 active:bg-white/10"
                        }`}
                      >
                        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <form action={logoutAction} className="border-t border-white/10 pt-3">
            <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-white/75 active:bg-white/10">
              <LogOut className="h-5 w-5" aria-hidden="true" /> Sair
            </button>
          </form>
        </nav>
      ) : null}
    </header>
  );
}
