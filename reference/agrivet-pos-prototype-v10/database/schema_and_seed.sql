
PRAGMA foreign_keys = ON;

CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'OWNER',
    pin_hash TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    color_hex TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE subcategories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    UNIQUE(category_id, name)
);

CREATE TABLE products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL REFERENCES categories(id),
    subcategory_id INTEGER REFERENCES subcategories(id),
    name TEXT NOT NULL,
    sku TEXT UNIQUE,
    base_unit TEXT NOT NULL DEFAULT 'kg',
    image_url TEXT,
    allow_peso_sale INTEGER NOT NULL DEFAULT 1,
    low_stock_threshold_base REAL NOT NULL DEFAULT 25,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE product_units (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    unit_name TEXT NOT NULL,
    conversion_to_base REAL NOT NULL,
    retail_price REAL NOT NULL,
    wholesale_price REAL,
    wholesale_min_qty REAL DEFAULT 5,
    is_default_tile INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE product_batches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id),
    batch_number TEXT NOT NULL,
    expiry_date TEXT,
    cost_per_base_unit REAL NOT NULL,
    qty_remaining_base REAL NOT NULL,
    received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_no TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL REFERENCES users(id),
    subtotal REAL NOT NULL,
    discount_amount REAL NOT NULL DEFAULT 0,
    total_amount REAL NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'CASH',
    amount_tendered REAL NOT NULL,
    change_amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'COMPLETED',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sale_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_id INTEGER NOT NULL REFERENCES sales(id),
    product_id INTEGER NOT NULL REFERENCES products(id),
    unit_id INTEGER NOT NULL REFERENCES product_units(id),
    batch_id INTEGER REFERENCES product_batches(id),
    sale_mode TEXT NOT NULL,
    qty_sold REAL NOT NULL,
    base_qty_deducted REAL NOT NULL,
    unit_price REAL NOT NULL,
    line_total REAL NOT NULL
);


CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    action_type TEXT NOT NULL, -- 'SALE', 'STOCK_UPDATE', 'PRICE_UPDATE', 'PRODUCT_EDIT', 'CSV_IMPORT'
    product_id INTEGER REFERENCES products(id),
    product_name TEXT NOT NULL,
    reference_no TEXT,
    old_value TEXT,
    new_value TEXT,
    delta_display TEXT,
    details TEXT NOT NULL
);

INSERT INTO audit_logs (timestamp, action_type, product_id, product_name, reference_no, old_value, new_value, delta_display, details)
VALUES
('2026-12-09 09:15:00', 'SALE', NULL, 'Whiskas Adult, Pedigree Adult, Integra 1000', 'INV-20261209-001', '3 items sold', '₱1,610.00', '-17.00 kg total', 'Completed POS sale INV-20261209-001 (2 kg Whiskas Adult, 5 kg Pedigree Adult, 10 kg Integra 1000)'),
('2026-12-09 08:30:00', 'STOCK_UPDATE', 1, 'Integra 1000', 'ADJ-001', '75.00 kg', '125.00 kg', '+50.00 kg', 'Updated stock for Integra 1000 from 75.00 kg to 125.00 kg (Morning delivery restock)');
