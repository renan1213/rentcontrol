import type {
  ContractStatus,
  PropertyStatus,
  RentChargeComputedStatus,
  TenantStatus,
} from "@/lib/domain/types";

export const TENANT_STATUS_OPTIONS: Array<{ value: TenantStatus; label: string }> = [
  { value: "active", label: "Ativo" },
  { value: "inactive", label: "Inativo" },
];

export const PROPERTY_STATUS_OPTIONS: Array<{ value: PropertyStatus; label: string }> = [
  { value: "vacant", label: "Disponível" },
  { value: "occupied", label: "Ocupado" },
  { value: "maintenance", label: "Manutenção" },
  { value: "inactive", label: "Inativo" },
];

export const CONTRACT_STATUS_OPTIONS: Array<{ value: ContractStatus; label: string }> = [
  { value: "draft", label: "Rascunho" },
  { value: "active", label: "Ativo" },
  { value: "ended", label: "Encerrado" },
  { value: "cancelled", label: "Cancelado" },
];

export const RENT_CHARGE_STATUS_OPTIONS: Array<{ value: RentChargeComputedStatus; label: string }> = [
  { value: "open", label: "Pendente" },
  { value: "partial", label: "Parcial" },
  { value: "overdue", label: "Atrasada" },
  { value: "partial_overdue", label: "Parcial e atrasada" },
  { value: "paid", label: "Paga" },
];

export const RENT_CHARGE_FILTER_OPTIONS: Array<{
  value: "open" | "partial" | "overdue" | "paid";
  label: string;
}> = [
  { value: "open", label: "Pendente" },
  { value: "partial", label: "Parcial" },
  { value: "overdue", label: "Atrasada" },
  { value: "paid", label: "Paga" },
];

export function getTenantStatusLabel(status: TenantStatus): string {
  return TENANT_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status;
}

export function getPropertyStatusLabel(status: PropertyStatus): string {
  return PROPERTY_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status;
}

export function getContractStatusLabel(status: ContractStatus): string {
  return CONTRACT_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status;
}

export function getRentChargeStatusLabel(status: RentChargeComputedStatus): string {
  return RENT_CHARGE_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status;
}

export function getStatusTone(
  status: TenantStatus | PropertyStatus | ContractStatus | RentChargeComputedStatus,
): "success" | "warning" | "danger" | "muted" | "accent" {
  switch (status) {
    case "active":
    case "paid":
      return "success";
    case "occupied":
      return "accent";
    case "draft":
    case "maintenance":
    case "partial":
      return "warning";
    case "overdue":
    case "partial_overdue":
      return "danger";
    case "ended":
    case "cancelled":
    case "inactive":
    case "vacant":
    case "open":
    default:
      return "muted";
  }
}
