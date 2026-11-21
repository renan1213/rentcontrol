"use server";

import type { SupabaseClient } from "@supabase/supabase-js";

import { normalizeOptionalText, normalizeRequiredText } from "@/lib/format/text";
import { createClient } from "@/lib/supabase/server";

export type SignupField =
  | "fullName"
  | "phone"
  | "email"
  | "password"
  | "confirmPassword"
  | "terms";

export type SignupFormState = {
  status: "idle" | "success" | "error";
  message: string | null;
  fieldErrors: Partial<Record<SignupField, string>>;
};

function getAppOrigin(): string | null {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!configured) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(configured);
  } catch {
    return null;
  }

  const isLocalhost =
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  if (parsed.protocol !== "https:" && !isLocalhost) {
    return null;
  }

  return parsed.origin;
}

function signupErrorMessage(code?: string): string {
  if (code === "email_address_invalid" || code === "validation_failed") {
    return "Informe um e-mail válido para continuar.";
  }
  if (code === "email_exists") {
    return "Já existe uma conta com este e-mail. Faça login ou recupere sua senha.";
  }
  if (code === "weak_password") {
    return "A senha informada é muito fraca. Escolha uma senha mais segura.";
  }
  return "Não foi possível criar sua conta no momento. Tente novamente.";
}

export async function signupAction(
  _previousState: SignupFormState,
  formData: FormData,
): Promise<SignupFormState> {
  const fullName = normalizeRequiredText(formData.get("fullName"));
  const phone = normalizeOptionalText(formData.get("phone"));
  const email = normalizeRequiredText(formData.get("email"));
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const acceptedTerms = formData.get("terms") === "aceito";

  const fieldErrors: Partial<Record<SignupField, string>> = {};

  if (!fullName) {
    fieldErrors.fullName = "Informe seu nome completo.";
  } else if (fullName.length > 200) {
    fieldErrors.fullName = "O nome deve ter no máximo 200 caracteres.";
  }
  if (phone && phone.length > 30) {
    fieldErrors.phone = "O telefone deve ter no máximo 30 caracteres.";
  }
  if (!email) {
    fieldErrors.email = "Informe seu e-mail.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.email = "Informe um e-mail válido.";
  }
  if (!password) {
    fieldErrors.password = "Informe uma senha.";
  }
  if (!confirmPassword) {
    fieldErrors.confirmPassword = "Confirme sua senha.";
  } else if (password !== confirmPassword) {
    fieldErrors.confirmPassword = "As senhas informadas não coincidem.";
  }
  if (!acceptedTerms) {
    fieldErrors.terms = "Aceite os termos de uso e a política de privacidade para continuar.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Corrija os campos destacados para continuar.",
      fieldErrors,
    };
  }

  let supabase: SupabaseClient;
  try {
    supabase = await createClient();
  } catch {
    return {
      status: "error",
      message: "Não foi possível conectar ao serviço de autenticação.",
      fieldErrors: {},
    };
  }

  const appOrigin = getAppOrigin();
  if (!appOrigin) {
    return {
      status: "error",
      message: "Não foi possível confirmar o endereço do site. Tente novamente mais tarde.",
      fieldErrors: {},
    };
  }

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        phone: phone ?? "",
      },
      emailRedirectTo: `${appOrigin}/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    return {
      status: "error",
      message: signupErrorMessage(error.code),
      fieldErrors: {},
    };
  }

  return {
    status: "success",
    message:
      "Cadastro realizado! Enviamos um link de confirmação para o seu e-mail. Acesse o link para ativar sua conta.",
    fieldErrors: {},
  };
}
