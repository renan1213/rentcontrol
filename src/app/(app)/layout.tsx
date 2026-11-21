import type { ReactNode } from "react";

import { redirect } from "next/navigation";
import { connection } from "next/server";

import { AppShell } from "@/components/layout/app-shell";
import { createClient } from "@/lib/supabase/server";
import { getServerUser } from "@/lib/supabase/session";

export const instant = false;

export default async function AppLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>): Promise<ReactNode> {
  await connection();
  const user = await getServerUser();

  if (!user) {
    redirect("/login?redirectTo=%2Fdashboard");
  }

  let fullName: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
    fullName = (data?.full_name as string | null | undefined) ?? null;
  } catch {
    fullName = null;
  }

  const email = user.email ?? "";
  const displayName = fullName?.trim() || email.split("@")[0] || "Usuário";

  return (
    <AppShell userName={displayName} userEmail={email}>
      {children}
    </AppShell>
  );
}
