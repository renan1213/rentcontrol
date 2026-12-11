"use server";

import type { PropertyOwnerRow, PropertyRow, PropertyStatus } from "@/lib/domain/types";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { normalizeOptionalText, normalizeRequiredText } from "@/lib/format/text";
import { logSupabaseError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

export type PropertyFormState = {
  error: string | null;
};

const PROPERTY_STATUSES: PropertyStatus[] = ["vacant", "occupied", "inactive", "maintenance"];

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

function parsePropertyStatus(value: FormDataEntryValue | null): PropertyStatus {
  return PROPERTY_STATUSES.includes(value as PropertyStatus)
    ? (value as PropertyStatus)
    : "vacant";
}

async function requireUser(): Promise<{ id: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login?redirectTo=%2Fimoveis");
  }
  return { id: user.id };
}

export async function listPropertyOwners(): Promise<{ data: PropertyOwnerRow[]; error: string | null }> {
  try {
    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("property_owners")
      .select("id,user_id,full_name,document,email,phone,notes,is_active,created_at,updated_at")
      .order("full_name", { ascending: true });

    if (error) {
      logSupabaseError("listPropertyOwners", error);
      return { data: [], error: "Não foi possível carregar os proprietários." };
    }
    return { data: (data ?? []) as PropertyOwnerRow[], error: null };
  } catch (error) {
    logSupabaseError("listPropertyOwners", error);
    return { data: [], error: "Não foi possível carregar os proprietários." };
  }
}

async function createPropertyOwnerInline(
  userId: string,
  fullName: string,
): Promise<{ id: string | null; error: string | null }> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("property_owners")
      .insert({ user_id: userId, full_name: fullName, is_active: true })
      .select("id")
      .single();

    if (error || !data) {
      if (error) logSupabaseError("createPropertyOwnerInline", error);
      return { id: null, error: "Não foi possível cadastrar o proprietário informado." };
    }

    return { id: data.id as string, error: null };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("createPropertyOwnerInline", error);
    return { id: null, error: "Não foi possível cadastrar o proprietário informado." };
  }
}

export async function listProperties(
  search?: string,
  status?: string,
): Promise<{
  data: Array<PropertyRow & { property_owner?: { id: string; full_name: string } | null }>;
  error: string | null;
}> {
  try {
    await requireUser();
    const supabase = await createClient();
    let query = supabase
      .from("properties")
      .select(
        "id,user_id,property_owner_id,title,description,address_line,neighborhood,city,state,postal_code,status,created_at,updated_at,property_owner:property_owners(id,full_name)",
      )
      .order("created_at", { ascending: false });

    const term = (search ?? "").trim();
    if (term) {
      query = query.or(
        `title.ilike.%${term}%,address_line.ilike.%${term}%,city.ilike.%${term}%,neighborhood.ilike.%${term}%`,
      );
    }

    if (PROPERTY_STATUSES.includes(status as PropertyStatus)) {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) {
      logSupabaseError("listProperties", error);
      return { data: [], error: "Não foi possível carregar os imóveis." };
    }
    return {
      data: (data ?? []) as unknown as Array<PropertyRow & { property_owner?: { id: string; full_name: string } | null }>,
      error: null,
    };
  } catch (error) {
    logSupabaseError("listProperties", error);
    return { data: [], error: "Não foi possível carregar os imóveis." };
  }
}

export async function getProperty(
  id: string,
): Promise<{
  data: (PropertyRow & { property_owner?: { id: string; full_name: string } | null }) | null;
  error: string | null;
}> {
  try {
    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("properties")
      .select(
        "id,user_id,property_owner_id,title,description,address_line,neighborhood,city,state,postal_code,status,created_at,updated_at,property_owner:property_owners(id,full_name)",
      )
      .eq("id", id)
      .maybeSingle();

    if (error) {
      logSupabaseError("getProperty", error);
      return { data: null, error: "Não foi possível carregar o imóvel." };
    }
    return {
      data: (data as unknown as (PropertyRow & { property_owner?: { id: string; full_name: string } | null }) | null) ?? null,
      error: null,
    };
  } catch (error) {
    logSupabaseError("getProperty", error);
    return { data: null, error: "Não foi possível carregar o imóvel." };
  }
}

async function resolvePropertyOwnerId(
  userId: string,
  formData: FormData,
): Promise<{ id: string | null; error: string | null }> {
  let propertyOwnerId = normalizeOptionalText(formData.get("property_owner_id"));
  const newOwnerName = normalizeRequiredText(formData.get("new_owner_name"));

  if (propertyOwnerId === "__new__") {
    if (!newOwnerName) {
      return { id: null, error: "Informe o nome do novo proprietário ou selecione um existente." };
    }
    const created = await createPropertyOwnerInline(userId, newOwnerName);
    if (created.error || !created.id) {
      return { id: null, error: created.error ?? "Não foi possível cadastrar o proprietário." };
    }
    return { id: created.id, error: null };
  }

  if (propertyOwnerId === "" || propertyOwnerId === "none") {
    propertyOwnerId = null;
  }

  return { id: propertyOwnerId, error: null };
}

export async function createPropertyAction(
  _previousState: PropertyFormState,
  formData: FormData,
): Promise<PropertyFormState> {
  const title = normalizeRequiredText(formData.get("title"));
  if (!title) {
    return { error: "Informe o título do imóvel." };
  }

  let createdId: string | null = null;

  try {
    const user = await requireUser();
    const owner = await resolvePropertyOwnerId(user.id, formData);
    if (owner.error) {
      return { error: owner.error };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("properties")
      .insert({
        user_id: user.id,
        property_owner_id: owner.id,
        title,
        description: normalizeOptionalText(formData.get("description")),
        address_line: normalizeOptionalText(formData.get("address_line")),
        neighborhood: normalizeOptionalText(formData.get("neighborhood")),
        city: normalizeOptionalText(formData.get("city")),
        state: normalizeOptionalText(formData.get("state")),
        postal_code: normalizeOptionalText(formData.get("postal_code")),
        status: parsePropertyStatus(formData.get("status")),
      })
      .select("id")
      .single();

    if (error || !data) {
      if (error) logSupabaseError("createPropertyAction", error);
      return { error: "Não foi possível salvar o imóvel. Verifique os dados e tente novamente." };
    }

    createdId = data.id as string;
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("createPropertyAction", error);
    return { error: "Não foi possível salvar o imóvel. Tente novamente." };
  }

  revalidatePath("/imoveis");
  redirect(`/imoveis/${createdId}`);
}

export async function updatePropertyAction(
  propertyId: string,
  _previousState: PropertyFormState,
  formData: FormData,
): Promise<PropertyFormState> {
  const title = normalizeRequiredText(formData.get("title"));
  if (!title) {
    return { error: "Informe o título do imóvel." };
  }

  try {
    const user = await requireUser();
    const owner = await resolvePropertyOwnerId(user.id, formData);
    if (owner.error) {
      return { error: owner.error };
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from("properties")
      .update({
        property_owner_id: owner.id,
        title,
        description: normalizeOptionalText(formData.get("description")),
        address_line: normalizeOptionalText(formData.get("address_line")),
        neighborhood: normalizeOptionalText(formData.get("neighborhood")),
        city: normalizeOptionalText(formData.get("city")),
        state: normalizeOptionalText(formData.get("state")),
        postal_code: normalizeOptionalText(formData.get("postal_code")),
        status: parsePropertyStatus(formData.get("status")),
      })
      .eq("id", propertyId);

    if (error) {
      logSupabaseError("updatePropertyAction", error);
      return { error: "Não foi possível atualizar o imóvel. Verifique os dados e tente novamente." };
    }
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("updatePropertyAction", error);
    return { error: "Não foi possível atualizar o imóvel. Tente novamente." };
  }

  revalidatePath("/imoveis");
  revalidatePath(`/imoveis/${propertyId}`);
  revalidatePath("/contratos");
  redirect(`/imoveis/${propertyId}`);
}

export async function deletePropertyAction(propertyId: string): Promise<void> {
  try {
    await requireUser();
    const supabase = await createClient();
    const { error } = await supabase.from("properties").delete().eq("id", propertyId);

    if (error) {
      logSupabaseError("deletePropertyAction", error);
      redirect(`/imoveis/${propertyId}?erro=excluir`);
    }
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("deletePropertyAction", error);
    redirect(`/imoveis/${propertyId}?erro=excluir`);
  }

  revalidatePath("/imoveis");
  redirect("/imoveis?sucesso=excluido");
}
