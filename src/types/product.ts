export type Category = "Cat Food" | "Dog Food" | "Chicken Feeds";
export type SortOption =
  | "name_asc"
  | "name_desc"
  | "price_asc"
  | "price_desc"
  | "stock_desc"
  | "stock_asc"
  | "available_first";
export interface Product {
  id: number;
  sku: string;
  name: string;
  category: Category;
  subcategory: string;
  price_per_kg: number;
  sack_kg: number;
  sack_price: number;
  allow_peso_sale: number;
  stock_qty: number;
  low_stock_threshold: number;
  image_uri: string | null;
  batch_number: string | null;
  expiry_date: string | null;
  created_at: string;
  updated_at: string;
}
