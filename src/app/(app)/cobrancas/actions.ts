"use server";

import type { RentChargeWithRelations } from "@/lib/domain/types";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { logSupabaseError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

export type GenerateChargesState = {
  error: string | null;
  success: string | null;
};

export type RegisterPaymentState = {
  error: string | null;
  success: string | null;
};

export type PaymentRow = {
  id: string;
  user_id: string;
  rent_charge_id: string;
  amount: string | number;
  paid_at: string;
  method: string | null;
  notes: string | null;
  created_at: string;
};

const COMPETENCE_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_PAYMENT_METHODS = ["pix", "dinheiro", "transferencia", "outras"] as const;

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

function isCompetence(value: string): boolean {
  return COMPETENCE_RE.test(value);
}

function getMonthBounds(competence: string): { firstDay: string; lastDay: string; lastDayNumber: number } {
  const [yearStr, monthStr] = competence.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const lastDayNumber = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lastDay = `${competence}-${String(lastDayNumber).padStart(2, "0")}`;
  return { firstDay: `${competence}-01`, lastDay, lastDayNumber };
}

function getCurrentCompetence(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function normalizeOptionalText(value: FormDataEntryValue | null): string | null {
  const text = String(value ?? "").trim();
  return text ? text : null;
}

function parseMoneyToCents(value: string): number | null {
  const cleaned = value.replace(/\s/g, "").replace("R$", "").trim();
  if (!cleaned) return null;
  let normalized = cleaned;
  if (cleaned.includes(",")) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const [intPart, decPart = ""] = normalized.split(".");
  const cents = Number(intPart) * 100 + Number(decPart.padEnd(2, "0").slice(0, 2));
  if (!Number.isFinite(cents)) return null;
  return cents;
}

function moneyValueToCents(value: string | number): number | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    return Math.round(value * 100);
  }
  const text = String(value).trim();
  if (!text) return null;
  const normalized = text.replace(",", ".");
  if (!/^-?\d+(\.\d{1,})?$/.test(normalized)) return null;
  const negative = normalized.startsWith("-");
  const abs = negative ? normalized.slice(1) : normalized;
  const [intPart, decPart = ""] = abs.split(".");
  const cents = Number(intPart) * 100 + Number(decPart.padEnd(2, "0").slice(0, 2));
  if (!Number.isFinite(cents)) return null;
  return negative ? -cents : cents;
}

function centsToDecimalString(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const intPart = Math.floor(abs / 100);
  const decPart = String(abs % 100).padStart(2, "0");
  return `${sign}${intPart}.${decPart}`;
}

function isValidDateOnly(value: string): boolean {
  if (!DATE_ONLY_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

async function requireUser(): Promise<{ id: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login?redirectTo=%2Fcobrancas");
  }
  return { id: user.id };
}

export async function listRentCharges(
  search?: string,
  statusFilter?: string,
  competenceFilter?: string,
): Promise<{ data: RentChargeWithRelations[]; error: string | null }> {
  try {
    await requireUser();
    const supabase = await createClient();
    let query = supabase
      .from("rent_charges_with_status")
      .select(
        "id,user_id,contract_id,competence,due_date,amount,notes,created_at,updated_at,total_paid,balance,is_paid,is_partial,is_overdue,computed_status,contract:contracts(id,rent_amount,due_day,start_date,end_date,status,property:properties(id,title,city,state),tenant:tenants(id,full_name))",
      )
      .order("due_date", { ascending: false })
      .order("competence", { ascending: false });

    if (statusFilter === "open") {
      query = query.eq("computed_status", "open");
    } else if (statusFilter === "partial") {
      query = query.eq("computed_status", "partial");
    } else if (statusFilter === "overdue") {
      query = query.in("computed_status", ["overdue", "partial_overdue"]);
    } else if (statusFilter === "paid") {
      query = query.eq("computed_status", "paid");
    }

    const competence = (competenceFilter ?? "").trim();
    if (isCompetence(competence)) {
      query = query.eq("competence", competence);
    }

    const { data, error } = await query;
    if (error) {
      logSupabaseError("listRentCharges", error);
      return { data: [], error: "Não foi possível carregar as cobranças." };
    }

    let rows = (data ?? []) as unknown as RentChargeWithRelations[];
    const term = (search ?? "").trim().toLowerCase();
    if (term) {
      rows = rows.filter((row) => {
        const propertyTitle = row.contract?.property?.title ?? "";
        const tenantName = row.contract?.tenant?.full_name ?? "";
        const haystack = `${propertyTitle} ${tenantName} ${row.competence}`.toLowerCase();
        return haystack.includes(term);
      });
    }

    return { data: rows, error: null };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("listRentCharges", error);
    return { data: [], error: "Não foi possível carregar as cobranças." };
  }
}

export async function listRentChargesByContractId(
  contractId: string,
): Promise<{ data: RentChargeWithRelations[]; error: string | null }> {
  try {
    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("rent_charges_with_status")
      .select(
        "id,user_id,contract_id,competence,due_date,amount,notes,created_at,updated_at,total_paid,balance,is_paid,is_partial,is_overdue,computed_status,contract:contracts(id,rent_amount,due_day,start_date,end_date,status,property:properties(id,title,city,state),tenant:tenants(id,full_name))",
      )
      .eq("contract_id", contractId)
      .order("due_date", { ascending: false })
      .order("competence", { ascending: false });

    if (error) {
      logSupabaseError("listRentChargesByContractId", error);
      return { data: [], error: "Não foi possível carregar as cobranças do contrato." };
    }

    return { data: (data ?? []) as unknown as RentChargeWithRelations[], error: null };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("listRentChargesByContractId", error);
    return { data: [], error: "Não foi possível carregar as cobranças do contrato." };
  }
}

export async function getRentChargeById(
  id: string,
): Promise<{ data: RentChargeWithRelations | null; error: string | null }> {
  try {
    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("rent_charges_with_status")
      .select(
        "id,user_id,contract_id,competence,due_date,amount,notes,created_at,updated_at,total_paid,balance,is_paid,is_partial,is_overdue,computed_status,contract:contracts(id,rent_amount,due_day,start_date,end_date,status,property:properties(id,title,city,state),tenant:tenants(id,full_name))",
      )
      .eq("id", id)
      .maybeSingle();

    if (error) {
      logSupabaseError("getRentChargeById", error);
      return { data: null, error: "Não foi possível carregar a cobrança." };
    }

    return { data: (data as unknown as RentChargeWithRelations | null) ?? null, error: null };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("getRentChargeById", error);
    return { data: null, error: "Não foi possível carregar a cobrança." };
  }
}

export async function listPaymentsByChargeId(
  chargeId: string,
): Promise<{ data: PaymentRow[]; error: string | null }> {
  try {
    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("payments")
      .select("id,user_id,rent_charge_id,amount,paid_at,method,notes,created_at")
      .eq("rent_charge_id", chargeId)
      .order("paid_at", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      logSupabaseError("listPaymentsByChargeId", error);
      return { data: [], error: "Não foi possível carregar o histórico de pagamentos." };
    }

    return { data: (data ?? []) as PaymentRow[], error: null };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("listPaymentsByChargeId", error);
    return { data: [], error: "Não foi possível carregar o histórico de pagamentos." };
  }
}

export async function registerPaymentAction(
  chargeId: string,
  _previousState: RegisterPaymentState,
  formData: FormData,
): Promise<RegisterPaymentState> {
  const amountInput = String(formData.get("amount") ?? "").trim();
  const paidAtInput = String(formData.get("paid_at") ?? "").trim();
  const methodInput = String(formData.get("method") ?? "").trim();
  const notes = normalizeOptionalText(formData.get("notes"));

  if (!chargeId) {
    return { error: "Cobrança inválida.", success: null };
  }

  const amountCents = parseMoneyToCents(amountInput);
  if (amountCents === null || amountCents <= 0) {
    return { error: "Informe um valor de pagamento válido maior que zero.", success: null };
  }

  if (!paidAtInput || !isValidDateOnly(paidAtInput)) {
    return { error: "Informe uma data de pagamento válida.", success: null };
  }

  if (!ALLOWED_PAYMENT_METHODS.includes(methodInput as (typeof ALLOWED_PAYMENT_METHODS)[number])) {
    return { error: "Selecione um método de pagamento válido.", success: null };
  }

  if (notes && notes.length > 1000) {
    return { error: "As observações devem ter no máximo 1000 caracteres.", success: null };
  }

  try {
    const user = await requireUser();
    const supabase = await createClient();

    const { data: charge, error: chargeError } = await supabase
      .from("rent_charges_with_status")
      .select("id,balance,computed_status")
      .eq("id", chargeId)
      .maybeSingle();

    if (chargeError) {
      logSupabaseError("registerPaymentAction", chargeError);
      return { error: "Não foi possível validar a cobrança para registrar o pagamento.", success: null };
    }
    if (!charge) {
      return { error: "Cobrança não encontrada.", success: null };
    }

    const balanceCents = moneyValueToCents(charge.balance as string | number);
    if (balanceCents === null) {
      return { error: "Não foi possível validar o saldo da cobrança.", success: null };
    }

    if (charge.computed_status === "paid" || balanceCents <= 0) {
      return { error: "Esta cobrança já está quitada. Não é possível registrar novos pagamentos.", success: null };
    }

    if (amountCents > balanceCents) {
      return { error: "O valor do pagamento não pode ser maior que o saldo restante da cobrança.", success: null };
    }

    const paidAtIso = new Date(`${paidAtInput}T12:00:00.000Z`).toISOString();
    const { error: insertError } = await supabase.from("payments").insert({
      user_id: user.id,
      rent_charge_id: chargeId,
      amount: centsToDecimalString(amountCents),
      paid_at: paidAtIso,
      method: methodInput,
      notes,
    });

    if (insertError) {
      logSupabaseError("registerPaymentAction", insertError);
      return { error: "Não foi possível registrar o pagamento. Tente novamente.", success: null };
    }

    revalidatePath("/cobrancas");
    revalidatePath(`/cobrancas/${chargeId}`);

    return { error: null, success: "Pagamento registrado com sucesso." };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("registerPaymentAction", error);
    return { error: "Não foi possível registrar o pagamento. Tente novamente.", success: null };
  }
}

export async function generateRentChargesAction(
  _previousState: GenerateChargesState,
  formData: FormData,
): Promise<GenerateChargesState> {
  const competenceInput = String(formData.get("competence") ?? "").trim();
  const competence = competenceInput || getCurrentCompetence();

  if (!isCompetence(competence)) {
    return {
      error: "Informe uma competência válida no formato AAAA-MM.",
      success: null,
    };
  }

  const { firstDay, lastDay, lastDayNumber } = getMonthBounds(competence);

  try {
    const user = await requireUser();
    const supabase = await createClient();

    const { data: contractsData, error: contractsError } = await supabase
      .from("contracts")
      .select("id,rent_amount,due_day,start_date,end_date,status")
      .eq("status", "active")
      .lte("start_date", lastDay)
      .or(`end_date.is.null,end_date.gte.${firstDay}`);

    if (contractsError) {
      logSupabaseError("generateRentChargesAction", contractsError);
      return { error: "Não foi possível carregar os contratos elegíveis para geração.", success: null };
    }

    const eligibleContracts = (contractsData ?? []).filter((contract) => {
      const startOk = typeof contract.start_date === "string" && contract.start_date <= lastDay;
      const endValue = contract.end_date as string | null;
      const endOk = endValue === null || endValue >= firstDay;
      return contract.status === "active" && startOk && endOk;
    });

    if (eligibleContracts.length === 0) {
      return {
        error: null,
        success: `Nenhum contrato ativo elegível encontrado para ${competence}. Nenhuma cobrança foi gerada.`,
      };
    }

    const contractIds = eligibleContracts.map((contract) => contract.id as string);
    const { data: existingCharges, error: existingError } = await supabase
      .from("rent_charges")
      .select("contract_id")
      .eq("competence", competence)
      .in("contract_id", contractIds);

    if (existingError) {
      logSupabaseError("generateRentChargesAction", existingError);
      return { error: "Não foi possível verificar cobranças existentes para a competência informada.", success: null };
    }

    const existingIds = new Set((existingCharges ?? []).map((row) => row.contract_id as string));
    const missingContracts = eligibleContracts.filter(
      (contract) => !existingIds.has(contract.id as string),
    );

    if (missingContracts.length === 0) {
      return {
        error: null,
        success: `Todas as cobranças de ${competence} já existem para os contratos elegíveis (${eligibleContracts.length}). Nenhuma cobrança nova foi gerada.`,
      };
    }

    const rowsToInsert = missingContracts.map((contract) => {
      const dueDayRaw = Number(contract.due_day);
      const dueDay = Number.isInteger(dueDayRaw) ? dueDayRaw : 1;
      const clampedDay = Math.min(Math.max(dueDay, 1), lastDayNumber);
      const dueDate = `${competence}-${String(clampedDay).padStart(2, "0")}`;
      return {
        user_id: user.id,
        contract_id: contract.id as string,
        competence,
        due_date: dueDate,
        amount: contract.rent_amount as string | number,
      };
    });

    const { data: inserted, error: insertError } = await supabase
      .from("rent_charges")
      .insert(rowsToInsert)
      .select("id");

    if (insertError) {
      logSupabaseError("generateRentChargesAction", insertError);
      if ((insertError as { code?: string }).code === "23505") {
        return {
          error:
            "Algumas cobranças já existiam para a competência selecionada. Atualize a lista para conferir o resultado.",
          success: null,
        };
      }
      return { error: "Não foi possível gerar as cobranças. Tente novamente.", success: null };
    }

    const generatedCount = (inserted ?? []).length;
    const skippedCount = eligibleContracts.length - generatedCount;

    revalidatePath("/cobrancas");

    const skippedText =
      skippedCount > 0
        ? ` ${skippedCount} contrato(s) já possuíam cobrança para esta competência.`
        : "";
    return {
      error: null,
      success: `${generatedCount} cobrança(s) gerada(s) para ${competence}.${skippedText}`,
    };
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("generateRentChargesAction", error);
    return { error: "Não foi possível gerar as cobranças. Tente novamente.", success: null };
  }
}

export async function getDefaultCompetence(): Promise<string> {
  return getCurrentCompetence();
}
