"use server";

import type { CategoryOption, EntryFormState, EntryKind, EntryRow, EntryStatus, PropertyOption } from "@/app/(app)/lancamentos/config";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { ENTRY_CONFIG } from "@/app/(app)/lancamentos/config";
import { normalizeOptionalText, normalizeRequiredText } from "@/lib/format/text";
import { centsToDecimalString, parseMoneyToCents } from "@/lib/format/money";
import { isValidDateOnly } from "@/lib/period";
import { requireUser, rethrowIfRedirect } from "@/lib/server/auth";
import { logSupabaseError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RawEntry = {
  id: string;
  description: string;
  amount: string | number;
  status: EntryStatus;
  notes: string | null;
  category_id: string | null;
  property_id: string | null;
  contract_id: string | null;
  revenue_date?: string;
  expense_date?: string;
  category?: { name: string } | Array<{ name: string }> | null;
  property?: { title: string } | Array<{ title: string }> | null;
};

function firstOf<T>(v: T | T[] | null | undefined): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
}

function selectFor(kind: EntryKind): string {
  const c = ENTRY_CONFIG[kind];
  return `id,description,amount,status,notes,category_id,property_id,contract_id,${c.dateColumn},category:financial_categories(name),property:properties(title)`;
}

function toRow(kind: EntryKind, raw: RawEntry): EntryRow {
  const c = ENTRY_CONFIG[kind];
  return {
    id: raw.id,
    description: raw.description,
    amount: raw.amount,
    date: (raw[c.dateColumn] as string) ?? "",
    status: raw.status,
    notes: raw.notes,
    category_id: raw.category_id,
    property_id: raw.property_id,
    contract_id: raw.contract_id,
    category_name: firstOf(raw.category)?.name ?? null,
    property_title: firstOf(raw.property)?.title ?? null,
  };
}

export async function listEntries(
  kind: EntryKind,
  filters: { q?: string; status?: string; categoria?: string; de?: string; ate?: string },
): Promise<{ data: EntryRow[]; error: string | null }> {
  const c = ENTRY_CONFIG[kind];
  try {
    await requireUser(c.basePath);
    const supabase = await createClient();
    let query = supabase.from(c.table).select(selectFor(kind)).order(c.dateColumn, { ascending: false }).order("created_at", { ascending: false }).limit(5000);

    const term = (filters.q ?? "").trim().replace(/[,()%]/g, " ");
    if (term) query = query.ilike("description", `%${term}%`);
    if (filters.status && c.statuses.some((s) => s.value === filters.status)) query = query.eq("status", filters.status);
    if (filters.categoria && UUID_RE.test(filters.categoria)) query = query.eq("category_id", filters.categoria);
    if (filters.de && isValidDateOnly(filters.de)) query = query.gte(c.dateColumn, filters.de);
    if (filters.ate && isValidDateOnly(filters.ate)) query = query.lte(c.dateColumn, filters.ate);

    const { data, error } = await query;
    if (error) {
      logSupabaseError("listEntries", error);
      return { data: [], error: `Não foi possível carregar as ${c.plural.toLowerCase()}.` };
    }
    return { data: ((data ?? []) as unknown as RawEntry[]).map((r) => toRow(kind, r)), error: null };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("listEntries", error);
    return { data: [], error: `Não foi possível carregar as ${c.plural.toLowerCase()}.` };
  }
}

export async function getEntry(kind: EntryKind, id: string): Promise<{ data: EntryRow | null; error: string | null }> {
  const c = ENTRY_CONFIG[kind];
  if (!UUID_RE.test(id)) return { data: null, error: null };
  try {
    await requireUser(c.basePath);
    const supabase = await createClient();
    const { data, error } = await supabase.from(c.table).select(selectFor(kind)).eq("id", id).maybeSingle();
    if (error) {
      logSupabaseError("getEntry", error);
      return { data: null, error: `Não foi possível carregar a ${c.singular}.` };
    }
    return { data: data ? toRow(kind, data as unknown as RawEntry) : null, error: null };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("getEntry", error);
    return { data: null, error: `Não foi possível carregar a ${c.singular}.` };
  }
}

export async function listCategories(kind: EntryKind): Promise<CategoryOption[]> {
  if (kind !== "revenue" && kind !== "expense") return [];
  try {
    await requireUser(kind === "revenue" ? "/receitas" : "/despesas");
    const supabase = await createClient();
    const { data } = await supabase
      .from("financial_categories")
      .select("id,name")
      .eq("kind", kind)
      .eq("is_active", true)
      .order("name", { ascending: true })
      .limit(500);
    return (data ?? []) as CategoryOption[];
  } catch (error) {
    logSupabaseError("listCategories", error);
    return [];
  }
}

export async function listPropertyOptions(): Promise<PropertyOption[]> {
  try {
    await requireUser("/imoveis");
    const supabase = await createClient();
    const { data } = await supabase.from("properties").select("id,title").order("title", { ascending: true }).limit(1000);
    return (data ?? []) as PropertyOption[];
  } catch (error) {
    logSupabaseError("listPropertyOptions", error);
    return [];
  }
}

async function resolveCategoryId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  kind: EntryKind,
  selected: string,
  newName: string | null,
): Promise<{ id: string | null; error: string | null }> {
  if (newName) {
    if (newName.length > 80) return { id: null, error: "O nome da categoria deve ter no máximo 80 caracteres." };
    const { data: existing } = await supabase
      .from("financial_categories")
      .select("id")
      .eq("kind", kind)
      .ilike("name", newName.replace(/[%_]/g, "\\$&"))
      .maybeSingle();
    if (existing?.id) return { id: existing.id as string, error: null };
    const { data, error } = await supabase
      .from("financial_categories")
      .insert({ user_id: userId, kind, name: newName })
      .select("id")
      .single();
    if (error || !data) {
      if (error) logSupabaseError("resolveCategoryId", error);
      return { id: null, error: "Não foi possível criar a categoria informada." };
    }
    return { id: data.id as string, error: null };
  }
  if (!selected) return { id: null, error: null };
  if (!UUID_RE.test(selected)) return { id: null, error: "Categoria inválida." };
  return { id: selected, error: null };
}

export async function saveEntryAction(
  kind: EntryKind,
  entryId: string | null,
  _prev: EntryFormState,
  formData: FormData,
): Promise<EntryFormState> {
  if (kind !== "revenue" && kind !== "expense") return { error: "Tipo de lançamento inválido." };
  const c = ENTRY_CONFIG[kind];
  const description = normalizeRequiredText(formData.get("description"));
  const amountCents = parseMoneyToCents(String(formData.get("amount") ?? ""));
  const date = String(formData.get("date") ?? "").trim();
  const status = String(formData.get("status") ?? "");
  const notes = normalizeOptionalText(formData.get("notes"));
  const categorySelected = String(formData.get("category_id") ?? "").trim();
  const newCategory = normalizeOptionalText(formData.get("new_category"));
  const propertyId = String(formData.get("property_id") ?? "").trim();

  if (!description) return { error: "Informe uma descrição." };
  if (description.length > 200) return { error: "A descrição deve ter no máximo 200 caracteres." };
  if (amountCents === null || amountCents <= 0) return { error: "Informe um valor válido maior que zero." };
  if (amountCents > 99_999_999_999) return { error: "O valor informado é grande demais." };
  if (!isValidDateOnly(date)) return { error: "Informe uma data válida." };
  if (!c.statuses.some((s) => s.value === status)) return { error: "Selecione uma situação válida." };
  if (notes && notes.length > 2000) return { error: "As observações devem ter no máximo 2000 caracteres." };
  if (propertyId && !UUID_RE.test(propertyId)) return { error: "Imóvel inválido." };

  let savedOk = false;
  try {
    const user = await requireUser(c.basePath);
    const supabase = await createClient();
    const category = await resolveCategoryId(supabase, user.id, kind, categorySelected, newCategory);
    if (category.error) return { error: category.error };

    const values = {
      description,
      amount: centsToDecimalString(amountCents),
      [c.dateColumn]: date,
      status,
      notes,
      category_id: category.id,
      property_id: propertyId || null,
    };

    if (entryId) {
      if (!UUID_RE.test(entryId)) return { error: "Registro inválido." };
      const { error } = await supabase.from(c.table).update(values).eq("id", entryId);
      if (error) {
        logSupabaseError("saveEntryAction", error);
        return { error: `Não foi possível atualizar a ${c.singular}. Verifique os dados e tente novamente.` };
      }
    } else {
      const { error } = await supabase.from(c.table).insert({ user_id: user.id, ...values });
      if (error) {
        logSupabaseError("saveEntryAction", error);
        return { error: `Não foi possível salvar a ${c.singular}. Verifique os dados e tente novamente.` };
      }
    }
    savedOk = true;
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("saveEntryAction", error);
    return { error: `Não foi possível salvar a ${c.singular}. Tente novamente.` };
  }

  if (savedOk) {
    revalidatePath(c.basePath);
    revalidatePath("/dashboard");
    redirect(`${c.basePath}?sucesso=${entryId ? "atualizado" : "criado"}`);
  }
  return { error: null };
}

export async function deleteEntryAction(kind: EntryKind, entryId: string): Promise<void> {
  if (kind !== "revenue" && kind !== "expense") redirect("/dashboard?erro=operacao-invalida");
  const c = ENTRY_CONFIG[kind];
  try {
    await requireUser(c.basePath);
    if (!UUID_RE.test(entryId)) redirect(`${c.basePath}?erro=excluir`);
    const supabase = await createClient();
    const { error } = await supabase.from(c.table).delete().eq("id", entryId);
    if (error) {
      logSupabaseError("deleteEntryAction", error);
      redirect(`${c.basePath}/${entryId}/editar?erro=excluir`);
    }
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("deleteEntryAction", error);
    redirect(`${c.basePath}/${entryId}/editar?erro=excluir`);
  }
  revalidatePath(c.basePath);
  revalidatePath("/dashboard");
  redirect(`${c.basePath}?sucesso=excluido`);
}
