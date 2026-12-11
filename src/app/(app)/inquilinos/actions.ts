"use server";

import type { TenantRow, TenantStatus } from "@/lib/domain/types";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { normalizeOptionalText, normalizeRequiredText } from "@/lib/format/text";
import { logSupabaseError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

export type TenantFormState = {
  error: string | null;
};

const TENANT_STATUSES: TenantStatus[] = ["active", "inactive"];

function rethrowIfRedirect(error: unknown): void {
  if (
    error &&
    typeof error === "object" &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  ) {
    throw error;
  }
}

function parseTenantStatus(value: FormDataEntryValue | null): TenantStatus {
  return TENANT_STATUSES.includes(value as TenantStatus) ? (value as TenantStatus) : "active";
}

async function requireUser(): Promise<{ id: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login?redirectTo=%2Finquilinos");
  }
  return { id: user.id };
}

export async function listTenants(
  search?: string,
  status?: string,
): Promise<{ data: TenantRow[]; error: string | null }> {
  try {
    await requireUser();
    const supabase = await createClient();
    let query = supabase
      .from("tenants")
      .select("id,user_id,full_name,document,email,phone,notes,document_data,status,created_at,updated_at")
      .order("full_name", { ascending: true });

    const term = (search ?? "").trim();
    if (term) {
      query = query.or(
        `full_name.ilike.%${term}%,email.ilike.%${term}%,document.ilike.%${term}%,phone.ilike.%${term}%`,
      );
    }

    if (status === "active" || status === "inactive") {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) {
      logSupabaseError("listTenants", error);
      return { data: [], error: "Não foi possível carregar os inquilinos." };
    }
    return { data: (data ?? []) as TenantRow[], error: null };
  } catch (error) {
    logSupabaseError("listTenants", error);
    return { data: [], error: "Não foi possível carregar os inquilinos." };
  }
}

export async function getTenant(
  id: string,
): Promise<{ data: TenantRow | null; error: string | null }> {
  try {
    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("tenants")
      .select("id,user_id,full_name,document,email,phone,notes,document_data,status,created_at,updated_at")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      logSupabaseError("getTenant", error);
      return { data: null, error: "Não foi possível carregar o inquilino." };
    }
    return { data: (data as TenantRow | null) ?? null, error: null };
  } catch (error) {
    logSupabaseError("getTenant", error);
    return { data: null, error: "Não foi possível carregar o inquilino." };
  }
}

export async function createTenantAction(
  _previousState: TenantFormState,
  formData: FormData,
): Promise<TenantFormState> {
  const fullName = normalizeRequiredText(formData.get("full_name"));
  if (!fullName) {
    return { error: "Informe o nome do inquilino." };
  }

  let createdId: string | null = null;

  try {
    const user = await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("tenants")
      .insert({
        user_id: user.id,
        full_name: fullName,
        document: normalizeOptionalText(formData.get("document")),
        email: normalizeOptionalText(formData.get("email")),
        phone: normalizeOptionalText(formData.get("phone")),
        notes: normalizeOptionalText(formData.get("notes")),
        document_data: Object.fromEntries(["rg","nationality","marital_status","profession","birth_date","birthplace","address"].map((key) => [key, normalizeOptionalText(formData.get(`document_${key}`)) ?? ""])),
        status: parseTenantStatus(formData.get("status")),
      })
      .select("id")
      .single();

    if (error || !data) {
      if (error) logSupabaseError("createTenantAction", error);
      return { error: "Não foi possível salvar o inquilino. Verifique os dados e tente novamente." };
    }

    createdId = data.id as string;
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("createTenantAction", error);
    return { error: "Não foi possível salvar o inquilino. Tente novamente." };
  }

  revalidatePath("/inquilinos");
  redirect(`/inquilinos/${createdId}`);
}

export async function updateTenantAction(
  tenantId: string,
  _previousState: TenantFormState,
  formData: FormData,
): Promise<TenantFormState> {
  const fullName = normalizeRequiredText(formData.get("full_name"));
  if (!fullName) {
    return { error: "Informe o nome do inquilino." };
  }

  try {
    await requireUser();
    const supabase = await createClient();
    const { error } = await supabase
      .from("tenants")
      .update({
        full_name: fullName,
        document: normalizeOptionalText(formData.get("document")),
        email: normalizeOptionalText(formData.get("email")),
        phone: normalizeOptionalText(formData.get("phone")),
        notes: normalizeOptionalText(formData.get("notes")),
        document_data: Object.fromEntries(["rg","nationality","marital_status","profession","birth_date","birthplace","address"].map((key) => [key, normalizeOptionalText(formData.get(`document_${key}`)) ?? ""])),
        status: parseTenantStatus(formData.get("status")),
      })
      .eq("id", tenantId);

    if (error) {
      logSupabaseError("updateTenantAction", error);
      return { error: "Não foi possível atualizar o inquilino. Verifique os dados e tente novamente." };
    }
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("updateTenantAction", error);
    return { error: "Não foi possível atualizar o inquilino. Tente novamente." };
  }

  revalidatePath("/inquilinos");
  revalidatePath(`/inquilinos/${tenantId}`);
  redirect(`/inquilinos/${tenantId}`);
}

export async function deleteTenantAction(tenantId: string): Promise<void> {
  try {
    await requireUser();
    const supabase = await createClient();
    const { error } = await supabase.from("tenants").delete().eq("id", tenantId);

    if (error) {
      logSupabaseError("deleteTenantAction", error);
      redirect(`/inquilinos/${tenantId}?erro=excluir`);
    }
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("deleteTenantAction", error);
    redirect(`/inquilinos/${tenantId}?erro=excluir`);
  }

  revalidatePath("/inquilinos");
  redirect("/inquilinos?sucesso=excluido");
}
