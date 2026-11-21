"use server";

import { redirect } from "next/navigation";

import type { SupabaseClient } from "@supabase/supabase-js";

import { sanitizeRedirectPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

export type LoginFormState = {
  error: string | null;
};

export async function loginAction(
  _previousState: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const redirectTo = sanitizeRedirectPath(String(formData.get("redirectTo") ?? ""), "/dashboard");

  if (!email || !password) {
    return { error: "Informe seu e-mail e senha para continuar." };
  }

  let supabase: SupabaseClient;
  try {
    supabase = await createClient();
  } catch {
    return { error: "Não foi possível conectar ao serviço de autenticação." };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: "E-mail ou senha inválidos. Verifique os dados e tente novamente." };
  }

  redirect(redirectTo);
}
