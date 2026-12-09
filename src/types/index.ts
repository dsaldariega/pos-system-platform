export type Category='Cat Food'|'Dog Food'|'Chicken Feeds';
export type SortOption='name_asc'|'name_desc'|'price_asc'|'price_desc'|'stock_desc'|'stock_asc'|'available_first';
export interface Product{id:number;sku:string;name:string;category:Category;subcategory:string;price_per_kg:number;stock_qty:number;low_stock_threshold:number;image_uri:string|null;created_at:string;updated_at:string}
export type SaleMode='KILO'|'SACK'|'PESO';export interface CartLine{product:Product;quantityKg:number;unitPrice:number;lineTotal:number;saleMode:SaleMode}
export interface AuditEntry{id:number;timestamp:string;action_type:string;product_id:number|null;product_name:string;reference_no:string|null;old_value:string|null;new_value:string|null;delta_display:string|null;details:string}
export interface Sale{id:number;invoice_no:string;subtotal:number;total_amount:number;amount_tendered:number;change_amount:number;created_at:string;item_count?:number}