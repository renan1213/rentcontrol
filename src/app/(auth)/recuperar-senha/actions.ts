"use server";

import { headers } from "next/headers";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";

export type RecoverFormState = {
  status: "idle" | "success" | "error";
  message: string | null;
};

async function getOrigin(): Promise<string> {
  const hdrs = await headers();
  const origin = hdrs.get("origin");
  if (origin) {
    return origin;
  }

  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host");
  const protocol = hdrs.get("x-forwarded-proto") ?? "https";

  if (host) {
    return `${protocol}://${host}`;
  }

  return "http://localhost:3000";
}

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

  const origin = await getOrigin();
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
