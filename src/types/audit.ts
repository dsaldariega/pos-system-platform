export interface AuditEntry {
  id: number;
  timestamp: string;
  action_type: string;
  product_id: number | null;
  product_name: string;
  reference_no: string | null;
  old_value: string | null;
  new_value: string | null;
  delta_display: string | null;
  details: string;
}
