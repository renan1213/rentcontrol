"use client";

import type { JSX } from "react";
import { Building2, LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logoutAction } from "@/app/(app)/actions";
import { NAVIGATION_GROUPS } from "@/lib/navigation";

type HeaderProps = { userName: string; userEmail: string };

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
    <nav aria-label="Navegação principal" className="rc-navigation">
      {NAVIGATION_GROUPS.map((group) => (
        <div key={group.title} className="rc-nav-group">
          <p className="rc-nav-caption">{group.title}</p>
          <ul className="rc-nav-list">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return <li key={item.href}><Link href={item.href} aria-current={active ? "page" : undefined} onClick={() => setMenuOpen(false)} className={`rc-nav-link${active ? " is-active" : ""}`}><Icon className="rc-nav-icon" aria-hidden="true" /><span>{item.label}</span>{active ? <span className="rc-nav-indicator" aria-hidden="true" /> : null}</Link></li>;
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
  return <>
    <aside className="rc-sidebar">
      <div className="rc-brand"><Link href="/dashboard" className="rc-brand-link" aria-label="RentControl — Dashboard"><span className="rc-brand-mark"><Building2 aria-hidden="true" /></span><span className="rc-brand-copy"><span className="rc-brand-name">RentControl</span><span className="rc-brand-caption">GESTÃO IMOBILIÁRIA</span></span></Link></div>
      <div className="rc-sidebar-scroll">{navigation}</div>
      <div className="rc-sidebar-bottom">
        <div className="rc-workspace-note"><span className="rc-workspace-kicker">SEU PATRIMÔNIO</span><span className="rc-workspace-title">Tudo sob controle.</span><span className="rc-workspace-copy">Uma visão clara da sua operação.</span></div>
        <div className="rc-user"><span className="rc-avatar">{initialsOf(userName)}</span><div className="rc-user-copy"><p className="rc-user-name">{userName}</p><p className="rc-user-email">{userEmail}</p></div><form action={logoutAction}><button type="submit" className="rc-logout" aria-label="Sair" title="Sair"><LogOut aria-hidden="true" /></button></form></div>
      </div>
    </aside>
    <header className="rc-mobile-header">
      <Link href="/dashboard" className="rc-brand-link" aria-label="RentControl — Dashboard"><span className="rc-brand-mark"><Building2 aria-hidden="true" /></span><span className="rc-brand-copy"><span className="rc-brand-name">RentControl</span><span className="rc-brand-caption">GESTÃO IMOBILIÁRIA</span></span></Link>
      <button type="button" className="rc-mobile-toggle" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} aria-expanded={menuOpen} aria-controls="rc-mobile-menu" onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</button>
      {menuOpen ? <div id="rc-mobile-menu" className="rc-mobile-menu">{navigation}<div className="rc-mobile-user"><div className="rc-user-copy"><p className="rc-user-name">{userName}</p><p className="rc-user-email">{userEmail}</p></div><form action={logoutAction}><button type="submit" className="btn btn-secondary btn-sm"><LogOut className="h-4 w-4" /> Sair</button></form></div></div> : null}
    </header>
  </>;
}
