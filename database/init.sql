CREATE TABLE IF NOT EXISTS menu (
    id SERIAL PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    harga INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    nama_pelanggan VARCHAR(100) NOT NULL,
    menu_id INTEGER NOT NULL REFERENCES menu(id),
    jumlah INTEGER NOT NULL CHECK (jumlah > 0),
    total_harga INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO menu (nama, harga)
SELECT v.nama, v.harga
FROM (
    VALUES
        ('Nasi Goreng Spesial', 25000),
        ('Mie Ayam Bakso', 20000),
        ('Ayam Bakar Madu', 32000),
        ('Soto Ayam Lamongan', 22000),
        ('Es Teh Manis', 6000),
        ('Jus Alpukat', 15000)
) AS v(nama, harga)
WHERE NOT EXISTS (SELECT 1 FROM menu);
