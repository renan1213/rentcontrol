"use server";

import { revalidatePath } from "next/cache";

import { normalizeOptionalText } from "@/lib/format/text";
import { requireUser, rethrowIfRedirect } from "@/lib/server/auth";
import { logSupabaseError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

export type SettingsFormState = { error: string | null; success: string | null };

export type SettingsData = {
  email: string;
  role: string;
  createdAt: string | null;
  fullName: string | null;
  phone: string | null;
  pixKey: string | null;
  pixReceiverName: string | null;
  messageTemplate: string | null;
};

export async function loadSettings(): Promise<{ data: SettingsData | null; error: string | null }> {
  try {
    const user = await requireUser("/configuracoes");
    const supabase = await createClient();
    const [profileRes, settingsRes] = await Promise.all([
      supabase.from("profiles").select("email,full_name,phone,role,created_at").eq("id", user.id).maybeSingle(),
      supabase.from("settings").select("pix_key,pix_receiver_name,whatsapp_message_template").eq("user_id", user.id).maybeSingle(),
    ]);
    if (profileRes.error || settingsRes.error) {
      if (profileRes.error) logSupabaseError("loadSettings", profileRes.error);
      if (settingsRes.error) logSupabaseError("loadSettings", settingsRes.error);
      return { data: null, error: "Não foi possível carregar as configurações." };
    }
    return {
      data: {
        email: (profileRes.data?.email as string | null) ?? user.email ?? "",
        role: (profileRes.data?.role as string | null) ?? "admin",
        createdAt: (profileRes.data?.created_at as string | null) ?? null,
        fullName: (profileRes.data?.full_name as string | null) ?? null,
        phone: (profileRes.data?.phone as string | null) ?? null,
        pixKey: (settingsRes.data?.pix_key as string | null) ?? null,
        pixReceiverName: (settingsRes.data?.pix_receiver_name as string | null) ?? null,
        messageTemplate: (settingsRes.data?.whatsapp_message_template as string | null) ?? null,
      },
      error: null,
    };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("loadSettings", error);
    return { data: null, error: "Não foi possível carregar as configurações." };
  }
}

export async function updateProfileAction(_prev: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  const fullName = normalizeOptionalText(formData.get("full_name"));
  const phone = normalizeOptionalText(formData.get("phone"));
  if (fullName && fullName.length > 200) return { error: "O nome deve ter no máximo 200 caracteres.", success: null };
  if (phone && phone.length > 30) return { error: "O telefone deve ter no máximo 30 caracteres.", success: null };
  try {
    const user = await requireUser("/configuracoes");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("profiles")
      .update({ full_name: fullName, phone })
      .eq("id", user.id)
      .select("id");
    if (error || !data || data.length === 0) {
      if (error) logSupabaseError("updateProfileAction", error);
      return { error: "Não foi possível salvar os dados do usuário. Tente novamente.", success: null };
    }
    revalidatePath("/", "layout");
    return { error: null, success: "Dados do usuário atualizados com sucesso." };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("updateProfileAction", error);
    return { error: "Não foi possível salvar os dados do usuário. Tente novamente.", success: null };
  }
}

async function upsertSettings(
  patch: { pix_key?: string | null; pix_receiver_name?: string | null; whatsapp_message_template?: string | null },
): Promise<boolean> {
  const user = await requireUser("/configuracoes");
  const supabase = await createClient();
  const { error } = await supabase.from("settings").upsert({ user_id: user.id, ...patch }, { onConflict: "user_id" });
  if (error) logSupabaseError("upsertSettings", error);
  return !error;
}

export async function updatePixAction(_prev: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  const pixKey = normalizeOptionalText(formData.get("pix_key"));
  const receiver = normalizeOptionalText(formData.get("pix_receiver_name"));
  if (pixKey && pixKey.length > 140) return { error: "A chave PIX deve ter no máximo 140 caracteres.", success: null };
  if (receiver && receiver.length > 140) return { error: "O nome do recebedor deve ter no máximo 140 caracteres.", success: null };
  try {
    const ok = await upsertSettings({ pix_key: pixKey, pix_receiver_name: receiver });
    if (!ok) return { error: "Não foi possível salvar os dados de PIX. Tente novamente.", success: null };
    revalidatePath("/configuracoes");
    return { error: null, success: "Dados de PIX atualizados com sucesso." };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("updatePixAction", error);
    return { error: "Não foi possível salvar os dados de PIX. Tente novamente.", success: null };
  }
}

export async function updateTemplateAction(_prev: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  const template = normalizeOptionalText(formData.get("whatsapp_message_template"));
  if (template && template.length > 2000) return { error: "O modelo deve ter no máximo 2000 caracteres.", success: null };
  try {
    const ok = await upsertSettings({ whatsapp_message_template: template });
    if (!ok) return { error: "Não foi possível salvar o modelo de mensagem. Tente novamente.", success: null };
    revalidatePath("/configuracoes");
    revalidatePath("/cobrancas", "layout");
    return { error: null, success: "Modelo de mensagem atualizado com sucesso." };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("updateTemplateAction", error);
    return { error: "Não foi possível salvar o modelo de mensagem. Tente novamente.", success: null };
  }
}
