"use server";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import { getCanonicalAppOrigin } from "@/lib/auth/origin";

export type RecoverFormState = {
  status: "idle" | "success" | "error";
  message: string | null;
};

export async function requestPasswordResetAction(
  _previousState: RecoverFormState,
  formData: FormData,
): Promise<RecoverFormState> {
  const email = String(formData.get("email") ?? "").trim();

  if (!email) {
    return { status: "error", message: "Informe um e-mail válido para continuar." };
  }

  let supabase: SupabaseClient;
  try {
    supabase = await createClient();
  } catch {
    return {
      status: "error",
      message: "Não foi possível processar sua solicitação no momento. Tente novamente.",
    };
  }

  const origin = getCanonicalAppOrigin();
  if (!origin) {
    return { status: "error", message: "A recuperação de senha está temporariamente indisponível. Tente novamente mais tarde." };
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/redefinir-senha`,
  });

  if (error) {
    return {
      status: "error",
      message: "Não foi possível enviar a solicitação de recuperação. Tente novamente.",
    };
  }

  return {
    status: "success",
    message:
      "Se existir uma conta para este e-mail, você receberá instruções para redefinir sua senha.",
  };
}
