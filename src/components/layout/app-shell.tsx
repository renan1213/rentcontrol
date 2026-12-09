"use client";

import { Header } from "@/components/layout/header";
import { ResponsiveTables } from "@/components/layout/responsive-tables";

type AppShellProps = {
  children: React.ReactNode;
  userName: string;
  userEmail: string;
};

export function AppShell({ children, userName, userEmail }: AppShellProps): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Pular para o conteúdo
      </a>
      <Header userName={userName} userEmail={userEmail} />
      <ResponsiveTables />
      <main id="conteudo" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto w-full max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
