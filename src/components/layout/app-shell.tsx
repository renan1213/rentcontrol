import { Header } from "@/components/layout/header";
import { ResponsiveTables } from "@/components/layout/responsive-tables";

type AppShellProps = {
  children: React.ReactNode;
  userName: string;
  userEmail: string;
};

export function AppShell({ children, userName, userEmail }: AppShellProps): React.JSX.Element {
  return (
    <div className="min-h-screen bg-[#f6f8fb] text-slate-900 lg:pl-[232px]">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-slate-950 focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white">
        Pular para o conteúdo
      </a>
      <Header userName={userName} userEmail={userEmail} />
      <ResponsiveTables />
      <main id="conteudo" className="min-w-0 px-4 py-5 sm:px-6 sm:py-7 lg:px-9 lg:py-8">
        <div className="mx-auto w-full max-w-[1400px]">{children}</div>
      </main>
    </div>
  );
}
