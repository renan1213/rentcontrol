"use server";

import { redirect } from "next/navigation";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";

export type ResetPasswordFormState = {
  error: string | null;
};

export async function resetPasswordAction(
  _previousState: ResetPasswordFormState,
  formData: FormData,
): Promise<ResetPasswordFormState> {
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!password || !confirmPassword) {
    return { error: "Informe e confirme a nova senha." };
  }

  if (password.length < 8) {
    return { error: "A nova senha deve ter pelo menos 8 caracteres." };
  }

  if (password !== confirmPassword) {
    return { error: "As senhas informadas não coincidem." };
  }

  let supabase: SupabaseClient;
  try {
    supabase = await createClient();
  } catch {
    return { error: "Não foi possível conectar ao serviço de autenticação." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?mensagem=sessao-invalida");
  }

  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return {
      error: "Não foi possível redefinir sua senha. Solicite um novo link de recuperação.",
    };
  }

  await supabase.auth.signOut();
  redirect("/login?mensagem=senha-atualizada");
}
