"use server";

import type { PropertyOwnerRow } from "@/lib/domain/types";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { normalizeOptionalText, normalizeRequiredText } from "@/lib/format/text";
import { isValidEmail, requireUser, rethrowIfRedirect } from "@/lib/server/auth";
import { logSupabaseError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

export type OwnerFormState = { error: string | null };

export type OwnerListRow = PropertyOwnerRow & { properties_count: number };

const OWNER_COLUMNS = "id,user_id,full_name,document,email,phone,notes,document_data,is_active,created_at,updated_at";

function validate(formData: FormData):
  | { ok: true; values: { full_name: string; document: string | null; email: string | null; phone: string | null; notes: string | null; is_active: boolean; person_type: "individual" | "company" } }
  | { ok: false; error: string } {
  const fullName = normalizeRequiredText(formData.get("full_name"));
  const personType = formData.get("person_type") === "company" ? "company" : "individual";
  const document = normalizeOptionalText(formData.get("document"));
  const email = normalizeOptionalText(formData.get("email"));
  const phone = normalizeOptionalText(formData.get("phone"));
  const notes = normalizeOptionalText(formData.get("notes"));
  if (!fullName) return { ok: false, error: "Informe o nome do proprietário." };
  if (fullName.length > 200) return { ok: false, error: "O nome deve ter no máximo 200 caracteres." };
  if (document && document.length > 30) return { ok: false, error: "O documento deve ter no máximo 30 caracteres." };
  if (personType === "company" && (!document || document.replace(/[^0-9a-z]/gi, "").length !== 14)) {
    return { ok: false, error: "Informe um CNPJ válido com 14 dígitos para a empresa." };
  }
  if (email && !isValidEmail(email)) return { ok: false, error: "Informe um e-mail válido." };
  if (phone && phone.length > 30) return { ok: false, error: "O telefone deve ter no máximo 30 caracteres." };
  if (notes && notes.length > 2000) return { ok: false, error: "As observações devem ter no máximo 2000 caracteres." };
  const is_active = formData.get("is_active") !== "inactive";
  return { ok: true, values: { full_name: fullName, document, email, phone, notes, is_active, person_type: personType } };
}

export async function listOwners(
  search?: string,
  status?: string,
): Promise<{ data: OwnerListRow[]; error: string | null }> {
  try {
    await requireUser("/proprietarios");
    const supabase = await createClient();
    let query = supabase.from("property_owners").select(OWNER_COLUMNS).order("full_name", { ascending: true }).limit(2000);
    const term = (search ?? "").trim().replace(/[,()%]/g, " ");
    if (term) {
      query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,document.ilike.%${term}%,phone.ilike.%${term}%`);
    }
    if (status === "active") query = query.eq("is_active", true);
    if (status === "inactive") query = query.eq("is_active", false);

    const { data, error } = await query;
    if (error) {
      logSupabaseError("listOwners", error);
      return { data: [], error: "Não foi possível carregar os proprietários." };
    }

    const { data: props } = await supabase.from("properties").select("property_owner_id").not("property_owner_id", "is", null).limit(5000);
    const counts = new Map<string, number>();
    for (const row of (props ?? []) as Array<{ property_owner_id: string }>) {
      counts.set(row.property_owner_id, (counts.get(row.property_owner_id) ?? 0) + 1);
    }
    const rows = ((data ?? []) as PropertyOwnerRow[]).map((o) => ({ ...o, properties_count: counts.get(o.id) ?? 0 }));
    return { data: rows, error: null };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("listOwners", error);
    return { data: [], error: "Não foi possível carregar os proprietários." };
  }
}

export async function getOwner(id: string): Promise<{ data: PropertyOwnerRow | null; error: string | null }> {
  try {
    await requireUser("/proprietarios");
    const supabase = await createClient();
    const { data, error } = await supabase.from("property_owners").select(OWNER_COLUMNS).eq("id", id).maybeSingle();
    if (error) {
      logSupabaseError("getOwner", error);
      return { data: null, error: "Não foi possível carregar o proprietário." };
    }
    return { data: (data as PropertyOwnerRow | null) ?? null, error: null };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("getOwner", error);
    return { data: null, error: "Não foi possível carregar o proprietário." };
  }
}

export async function listOwnerProperties(
  ownerId: string,
): Promise<Array<{ id: string; title: string; city: string | null; state: string | null; status: "vacant" | "occupied" | "inactive" | "maintenance" }>> {
  try {
    await requireUser("/proprietarios");
    const supabase = await createClient();
    const { data } = await supabase
      .from("properties")
      .select("id,title,city,state,status")
      .eq("property_owner_id", ownerId)
      .order("title", { ascending: true })
      .limit(200);
    return (data ?? []) as Array<{ id: string; title: string; city: string | null; state: string | null; status: "vacant" | "occupied" | "inactive" | "maintenance" }>;
  } catch (error) {
    logSupabaseError("listOwnerProperties", error);
    return [];
  }
}

export async function createOwnerAction(_prev: OwnerFormState, formData: FormData): Promise<OwnerFormState> {
  const parsed = validate(formData);
  if (!parsed.ok) return { error: parsed.error };

  let createdId: string | null = null;
  try {
    const user = await requireUser("/proprietarios");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("property_owners")
      .insert({
        user_id: user.id,
        full_name: parsed.values.full_name,
        document: parsed.values.document,
        email: parsed.values.email,
        phone: parsed.values.phone,
        notes: parsed.values.notes,
        is_active: parsed.values.is_active,
        document_data: {
          person_type: parsed.values.person_type,
          rg: normalizeOptionalText(formData.get("document_rg")) ?? "",
          nationality: normalizeOptionalText(formData.get("document_nationality")) ?? "",
          marital_status: normalizeOptionalText(formData.get("document_marital_status")) ?? "",
          profession: normalizeOptionalText(formData.get("document_profession")) ?? "",
          address: normalizeOptionalText(formData.get("document_address")) ?? "",
        },
      })
      .select("id")
      .single();
    if (error || !data) {
      if (error) logSupabaseError("createOwnerAction", error);
      return { error: "Não foi possível salvar o proprietário. Verifique os dados e tente novamente." };
    }
    createdId = data.id as string;
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("createOwnerAction", error);
    return { error: "Não foi possível salvar o proprietário. Tente novamente." };
  }
  revalidatePath("/proprietarios");
  redirect(`/proprietarios/${createdId}?sucesso=criado`);
}

export async function updateOwnerAction(ownerId: string, _prev: OwnerFormState, formData: FormData): Promise<OwnerFormState> {
  const parsed = validate(formData);
  if (!parsed.ok) return { error: parsed.error };
  try {
    await requireUser("/proprietarios");
    const supabase = await createClient();
    const { error } = await supabase.from("property_owners").update({
        full_name: parsed.values.full_name,
        document: parsed.values.document,
        email: parsed.values.email,
        phone: parsed.values.phone,
        notes: parsed.values.notes,
        is_active: parsed.values.is_active,
        document_data: {
          person_type: parsed.values.person_type,
          rg: normalizeOptionalText(formData.get("document_rg")) ?? "",
          nationality: normalizeOptionalText(formData.get("document_nationality")) ?? "",
          marital_status: normalizeOptionalText(formData.get("document_marital_status")) ?? "",
          profession: normalizeOptionalText(formData.get("document_profession")) ?? "",
          address: normalizeOptionalText(formData.get("document_address")) ?? "",
        },
      }).eq("id", ownerId);
    if (error) {
      logSupabaseError("updateOwnerAction", error);
      return { error: "Não foi possível atualizar o proprietário. Verifique os dados e tente novamente." };
    }
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("updateOwnerAction", error);
    return { error: "Não foi possível atualizar o proprietário. Tente novamente." };
  }
  revalidatePath("/proprietarios");
  revalidatePath(`/proprietarios/${ownerId}`);
  redirect(`/proprietarios/${ownerId}?sucesso=atualizado`);
}

export async function deleteOwnerAction(ownerId: string): Promise<void> {
  try {
    await requireUser("/proprietarios");
    const supabase = await createClient();
    const { error } = await supabase.from("property_owners").delete().eq("id", ownerId);
    if (error) {
      logSupabaseError("deleteOwnerAction", error);
      redirect(`/proprietarios/${ownerId}?erro=excluir`);
    }
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("deleteOwnerAction", error);
    redirect(`/proprietarios/${ownerId}?erro=excluir`);
  }
  revalidatePath("/proprietarios");
  redirect("/proprietarios?sucesso=excluido");
}
