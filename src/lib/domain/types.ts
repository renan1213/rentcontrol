export type PropertyOwnerRow = {
  id: string;
  user_id: string;
  full_name: string;
  document: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  document_data: Record<string, string> | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type TenantStatus = "active" | "inactive";

export type TenantRow = {
  id: string;
  user_id: string;
  full_name: string;
  document: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  document_data: Record<string, string> | null;
  status: TenantStatus;
  created_at: string;
  updated_at: string;
};

export type PropertyStatus = "vacant" | "occupied" | "inactive" | "maintenance";

export type PropertyRow = {
  id: string;
  user_id: string;
  property_owner_id: string | null;
  title: string;
  description: string | null;
  address_line: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  status: PropertyStatus;
  created_at: string;
  updated_at: string;
};

export type ContractStatus = "draft" | "active" | "ended" | "cancelled";

export type ContractRow = {
  id: string;
  user_id: string;
  property_id: string;
  tenant_id: string;
  rent_amount: string | number;
  due_day: number;
  start_date: string;
  end_date: string | null;
  status: ContractStatus;
  payment_method_notes: string | null;
  notes: string | null;
  document_data: Record<string, string> | null;
  created_at: string;
  updated_at: string;
};

export type PropertyWithOwner = PropertyRow & {
  property_owner?: Pick<PropertyOwnerRow, "id" | "full_name"> | null;
};

export type ContractWithRelations = ContractRow & {
  property?: Pick<PropertyRow, "id" | "title" | "city" | "state"> | null;
  tenant?: Pick<TenantRow, "id" | "full_name"> | null;
};

export type RentChargeComputedStatus = "open" | "partial" | "overdue" | "partial_overdue" | "paid";

export type RentChargeStatusRow = {
  id: string;
  user_id: string;
  contract_id: string;
  competence: string;
  due_date: string;
  amount: string | number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  total_paid: string | number;
  balance: string | number;
  is_paid: boolean;
  is_partial: boolean;
  is_overdue: boolean;
  computed_status: RentChargeComputedStatus;
};

export type RentChargeWithRelations = RentChargeStatusRow & {
  contract?:
    | (Pick<ContractRow, "id" | "rent_amount" | "due_day" | "start_date" | "end_date" | "status"> & {
        property?: Pick<PropertyRow, "id" | "title" | "city" | "state"> | null;
        tenant?: Pick<TenantRow, "id" | "full_name"> | null;
      })
    | null;
};

export type ActionResult = {
  ok: boolean;
  error?: string;
};
