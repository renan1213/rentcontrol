"use server";

import type { ContractRow, ContractStatus, PropertyRow, TenantRow } from "@/lib/domain/types";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { parseBRLInput } from "@/lib/format/currency";
import { normalizeOptionalText, normalizeRequiredText } from "@/lib/format/text";
import { logSupabaseError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

export type ContractFormState = {
  error: string | null;
};

const CONTRACT_STATUSES: ContractStatus[] = ["draft", "active", "ended", "cancelled"];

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

function parseContractStatus(value: FormDataEntryValue | null): ContractStatus {
  return CONTRACT_STATUSES.includes(value as ContractStatus)
    ? (value as ContractStatus)
    : "draft";
}

async function requireUser(): Promise<{ id: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login?redirectTo=%2Fcontratos");
  }
  return { id: user.id };
}

export async function listContractOptions(): Promise<{
  properties: Array<Pick<PropertyRow, "id" | "title" | "status">>;
  tenants: Array<Pick<TenantRow, "id" | "full_name" | "status">>;
  error: string | null;
}> {
  try {
    await requireUser();
    const supabase = await createClient();
    const [propertiesResult, tenantsResult] = await Promise.all([
      supabase.from("properties").select("id,title,status").order("title", { ascending: true }),
      supabase.from("tenants").select("id,full_name,status").order("full_name", { ascending: true }),
    ]);

    if (propertiesResult.error || tenantsResult.error) {
      if (propertiesResult.error) {
        logSupabaseError("listContractOptions.properties", propertiesResult.error);
      }
      if (tenantsResult.error) {
        logSupabaseError("listContractOptions.tenants", tenantsResult.error);
      }
      return { properties: [], tenants: [], error: "Não foi possível carregar imóveis e inquilinos." };
    }

    return {
      properties: (propertiesResult.data ?? []) as Array<Pick<PropertyRow, "id" | "title" | "status">>,
      tenants: (tenantsResult.data ?? []) as Array<Pick<TenantRow, "id" | "full_name" | "status">>,
      error: null,
    };
  } catch (error) {
    logSupabaseError("listContractOptions", error);
    return { properties: [], tenants: [], error: "Não foi possível carregar imóveis e inquilinos." };
  }
}

export async function listContracts(
  search?: string,
  status?: string,
): Promise<{
  data: Array<
    ContractRow & {
      property?: { id: string; title: string; city: string | null; state: string | null } | null;
      tenant?: { id: string; full_name: string } | null;
    }
  >;
  error: string | null;
}> {
  try {
    await requireUser();
    const supabase = await createClient();
    let query = supabase
      .from("contracts")
      .select(
        "id,user_id,property_id,tenant_id,rent_amount,due_day,start_date,end_date,status,payment_method_notes,notes,document_data,created_at,updated_at,property:properties(id,title,city,state),tenant:tenants(id,full_name)",
      )
      .order("created_at", { ascending: false });

    if (CONTRACT_STATUSES.includes(status as ContractStatus)) {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) {
      logSupabaseError("listContracts", error);
      return { data: [], error: "Não foi possível carregar os contratos." };
    }

    let rows = (data ?? []) as unknown as Array<
      ContractRow & {
        property?: { id: string; title: string; city: string | null; state: string | null } | null;
        tenant?: { id: string; full_name: string } | null;
      }
    >;

    const term = (search ?? "").trim().toLowerCase();
    if (term) {
      rows = rows.filter((row) => {
        const haystack = `${row.property?.title ?? ""} ${row.tenant?.full_name ?? ""}`.toLowerCase();
        return haystack.includes(term);
      });
    }

    return { data: rows, error: null };
  } catch (error) {
    logSupabaseError("listContracts", error);
    return { data: [], error: "Não foi possível carregar os contratos." };
  }
}

export async function getContract(
  id: string,
): Promise<{
  data:
    | (ContractRow & {
        property?: { id: string; title: string; city: string | null; state: string | null } | null;
        tenant?: { id: string; full_name: string } | null;
      })
    | null;
  error: string | null;
}> {
  try {
    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("contracts")
      .select(
        "id,user_id,property_id,tenant_id,rent_amount,due_day,start_date,end_date,status,payment_method_notes,notes,document_data,created_at,updated_at,property:properties(id,title,city,state),tenant:tenants(id,full_name)",
      )
      .eq("id", id)
      .maybeSingle();

    if (error) {
      logSupabaseError("getContract", error);
      return { data: null, error: "Não foi possível carregar o contrato." };
    }
    return {
      data:
        (data as unknown as
          | (ContractRow & {
              property?: { id: string; title: string; city: string | null; state: string | null } | null;
              tenant?: { id: string; full_name: string } | null;
            })
          | null) ?? null,
      error: null,
    };
  } catch (error) {
    logSupabaseError("getContract", error);
    return { data: null, error: "Não foi possível carregar o contrato." };
  }
}

function validateContractInput(formData: FormData): { error: string | null } {
  const propertyId = normalizeRequiredText(formData.get("property_id"));
  const tenantId = normalizeRequiredText(formData.get("tenant_id"));
  const startDate = normalizeRequiredText(formData.get("start_date"));
  const rentAmount = parseBRLInput(String(formData.get("rent_amount") ?? ""));
  const dueDayRaw = Number(String(formData.get("due_day") ?? ""));
  const dueDay = Number.isInteger(dueDayRaw) ? dueDayRaw : Number.NaN;
  const endDate = normalizeOptionalText(formData.get("end_date"));

  if (!propertyId || !tenantId) {
    return { error: "Selecione o imóvel e o inquilino do contrato." };
  }
  if (!startDate) {
    return { error: "Informe a data de início do contrato." };
  }
  if (rentAmount === null || rentAmount < 0) {
    return { error: "Informe um valor de aluguel válido." };
  }
  if (!Number.isFinite(dueDay) || dueDay < 1 || dueDay > 31) {
    return { error: "Informe um dia de vencimento entre 1 e 31." };
  }
  if (endDate && endDate < startDate) {
    return { error: "A data de término não pode ser anterior à data de início." };
  }
  return { error: null };
}

export async function createContractAction(
  _previousState: ContractFormState,
  formData: FormData,
): Promise<ContractFormState> {
  const validation = validateContractInput(formData);
  if (validation.error) {
    return { error: validation.error };
  }

  const propertyId = normalizeRequiredText(formData.get("property_id"));
  const tenantId = normalizeRequiredText(formData.get("tenant_id"));
  const startDate = normalizeRequiredText(formData.get("start_date"));
  const rentAmount = parseBRLInput(String(formData.get("rent_amount") ?? "")) ?? 0;
  const dueDay = Number(String(formData.get("due_day") ?? ""));
  const endDate = normalizeOptionalText(formData.get("end_date"));
  let createdId: string | null = null;

  try {
    const user = await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("contracts")
      .insert({
        user_id: user.id,
        property_id: propertyId,
        tenant_id: tenantId,
        rent_amount: rentAmount,
        due_day: dueDay,
        start_date: startDate,
        end_date: endDate,
        status: parseContractStatus(formData.get("status")),
        payment_method_notes: normalizeOptionalText(formData.get("payment_method_notes")),
        notes: normalizeOptionalText(formData.get("notes")),
        document_data: Object.fromEntries(["purpose","guarantee_type","guarantee_details","adjustment_index","city"].map((key) => [key, normalizeOptionalText(formData.get(`document_${key}`)) ?? ""])),
      })
      .select("id")
      .single();

    if (error || !data) {
      if (error) logSupabaseError("createContractAction", error);
      return { error: "Não foi possível salvar o contrato. Verifique os vínculos e tente novamente." };
    }

    createdId = data.id as string;
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("createContractAction", error);
    return { error: "Não foi possível salvar o contrato. Tente novamente." };
  }

  revalidatePath("/contratos");
  redirect(`/contratos/${createdId}`);
}

export async function updateContractAction(
  contractId: string,
  _previousState: ContractFormState,
  formData: FormData,
): Promise<ContractFormState> {
  const validation = validateContractInput(formData);
  if (validation.error) {
    return { error: validation.error };
  }

  const propertyId = normalizeRequiredText(formData.get("property_id"));
  const tenantId = normalizeRequiredText(formData.get("tenant_id"));
  const startDate = normalizeRequiredText(formData.get("start_date"));
  const rentAmount = parseBRLInput(String(formData.get("rent_amount") ?? "")) ?? 0;
  const dueDay = Number(String(formData.get("due_day") ?? ""));
  const endDate = normalizeOptionalText(formData.get("end_date"));

  try {
    await requireUser();
    const supabase = await createClient();
    const { error } = await supabase
      .from("contracts")
      .update({
        property_id: propertyId,
        tenant_id: tenantId,
        rent_amount: rentAmount,
        due_day: dueDay,
        start_date: startDate,
        end_date: endDate,
        status: parseContractStatus(formData.get("status")),
        payment_method_notes: normalizeOptionalText(formData.get("payment_method_notes")),
        notes: normalizeOptionalText(formData.get("notes")),
        document_data: Object.fromEntries(["purpose","guarantee_type","guarantee_details","adjustment_index","city"].map((key) => [key, normalizeOptionalText(formData.get(`document_${key}`)) ?? ""])),
      })
      .eq("id", contractId);

    if (error) {
      logSupabaseError("updateContractAction", error);
      return { error: "Não foi possível atualizar o contrato. Verifique os vínculos e tente novamente." };
    }
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("updateContractAction", error);
    return { error: "Não foi possível atualizar o contrato. Tente novamente." };
  }

  revalidatePath("/contratos");
  revalidatePath(`/contratos/${contractId}`);
  redirect(`/contratos/${contractId}`);
}

export async function deleteContractAction(contractId: string): Promise<void> {
  try {
    await requireUser();
    const supabase = await createClient();
    const { error } = await supabase.from("contracts").delete().eq("id", contractId);

    if (error) {
      logSupabaseError("deleteContractAction", error);
      redirect(`/contratos/${contractId}?erro=excluir`);
    }
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("deleteContractAction", error);
    redirect(`/contratos/${contractId}?erro=excluir`);
  }

  revalidatePath("/contratos");
  redirect("/contratos?sucesso=excluido");
}
