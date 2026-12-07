import type { AutoRenew, ContractForm, ContractStatus, LocationKind, UserRole } from "./constants";

export type AppUser = {
  id: string;
  cursor_sub: string;
  email: string;
  display_name: string;
  role: UserRole;
  is_active: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Contract = {
  id: string;
  management_number: string;
  title: string;
  counterparty_name: string;
  contract_type: string | null;
  form: ContractForm;
  status: ContractStatus;
  signed_on: string | null;
  start_on: string | null;
  end_on: string | null;
  auto_renew: AutoRenew;
  renewal_period_months: number | null;
  notice_period_days: number | null;
  notice_deadline_on: string | null;
  owner_user_id: string | null;
  notes: string | null;
  is_sample: boolean;
  deleted_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ContractLocation = {
  id: string;
  contract_id: string;
  location_kind: LocationKind;
  storage_type: string | null;
  storage_url: string | null;
  folder_name: string | null;
  file_name: string | null;
  e_contract_service_name: string | null;
  service_management_number: string | null;
  storage_place: string | null;
  cabinet_number: string | null;
  shelf_number: string | null;
  file_number: string | null;
  original_or_copy: "original" | "copy" | null;
  notes: string | null;
  is_primary: boolean;
  sort_order: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ContractInput = {
  title: string;
  counterparty_name: string;
  contract_type?: string | null;
  form: ContractForm;
  status: ContractStatus;
  signed_on?: string | null;
  start_on?: string | null;
  end_on?: string | null;
  auto_renew: AutoRenew;
  renewal_period_months?: number | null;
  notice_period_days?: number | null;
  owner_user_id?: string | null;
  notes?: string | null;
  locations?: LocationInput[];
};

export type LocationInput = {
  id?: string;
  location_kind: LocationKind;
  storage_type?: string | null;
  storage_url?: string | null;
  folder_name?: string | null;
  file_name?: string | null;
  e_contract_service_name?: string | null;
  service_management_number?: string | null;
  storage_place?: string | null;
  cabinet_number?: string | null;
  shelf_number?: string | null;
  file_number?: string | null;
  original_or_copy?: "original" | "copy" | null;
  notes?: string | null;
  is_primary?: boolean;
  sort_order?: number;
  _delete?: boolean;
};
