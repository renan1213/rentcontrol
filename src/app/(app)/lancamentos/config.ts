export type EntryKind = "revenue" | "expense";

export type EntryStatus = "pending" | "received" | "paid" | "cancelled";

export type EntryConfig = {
  kind: EntryKind;
  table: "revenues" | "expenses";
  dateColumn: "revenue_date" | "expense_date";
  basePath: "/receitas" | "/despesas";
  singular: string;
  plural: string;
  newLabel: string;
  doneStatus: "received" | "paid";
  statuses: Array<{ value: EntryStatus; label: string }>;
};

export const ENTRY_CONFIG: Record<EntryKind, EntryConfig> = {
  revenue: {
    kind: "revenue",
    table: "revenues",
    dateColumn: "revenue_date",
    basePath: "/receitas",
    singular: "receita",
    plural: "Receitas",
    newLabel: "Nova receita",
    doneStatus: "received",
    statuses: [
      { value: "received", label: "Recebida" },
      { value: "pending", label: "Pendente" },
      { value: "cancelled", label: "Cancelada" },
    ],
  },
  expense: {
    kind: "expense",
    table: "expenses",
    dateColumn: "expense_date",
    basePath: "/despesas",
    singular: "despesa",
    plural: "Despesas",
    newLabel: "Nova despesa",
    doneStatus: "paid",
    statuses: [
      { value: "paid", label: "Paga" },
      { value: "pending", label: "Pendente" },
      { value: "cancelled", label: "Cancelada" },
    ],
  },
};

export type EntryRow = {
  id: string;
  description: string;
  amount: string | number;
  date: string;
  status: EntryStatus;
  notes: string | null;
  category_id: string | null;
  property_id: string | null;
  contract_id: string | null;
  category_name: string | null;
  property_title: string | null;
};

export type EntryFormState = { error: string | null };

export type CategoryOption = { id: string; name: string };
export type PropertyOption = { id: string; title: string };
