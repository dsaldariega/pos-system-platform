export interface Sale {
  id: number;
  invoice_no: string;
  subtotal: number;
  total_amount: number;
  amount_tendered: number;
  change_amount: number;
  created_at: string;
  item_count?: number;
  items_summary?: string;
}
