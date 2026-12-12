-- =============================================================================
-- Base locale SQLite de la caisse (application desktop Tauri).
--
-- Rôles de cette base :
--   1. Miroir local des données d'administration synchronisées depuis le serveur
--      (produits, prix, catégories, unités, paramètres, logo, utilisateurs)
--      -> disponibles hors connexion.
--   2. Journal opérationnel local : ventes, paiements, mouvements de stock,
--      sessions de caisse, dépenses — enregistrés IMMÉDIATEMENT, sans réseau.
--   3. Machinerie de synchronisation : sync_outbox (Transactional Outbox)
--      et sync_cursors (avancement du PULL incrémental).
--
-- Conventions :
--   - Identifiants UUID en TEXT (générés par la caisse).
--   - Dates en TEXT ISO 8601 UTC.
--   - Montants en REAL arrondis à 2 décimales par l'application (helpers shared/money).
--   - Quantités en REAL arrondies à 3 décimales.
--   - PRAGMA foreign_keys activé à chaque connexion par l'application.
-- =============================================================================

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------------
-- Miroir des données d'administration (sens de synchro : serveur -> caisse)
-- ---------------------------------------------------------------------------

CREATE TABLE establishments (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  legal_name  TEXT,
  description TEXT,
  address     TEXT,
  city        TEXT,
  country     TEXT,
  phone       TEXT,
  email       TEXT,
  logo_path   TEXT,           -- chemin côté serveur ; logo_local_path = fichier local
  logo_local_path TEXT,       -- fichier image téléchargé sur le poste de caisse
  rccm        TEXT,
  nif         TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE establishment_settings (
  establishment_id         TEXT PRIMARY KEY REFERENCES establishments(id),
  ticket_header_message    TEXT,
  ticket_footer_message    TEXT,
  legal_mentions           TEXT,
  show_logo                INTEGER NOT NULL DEFAULT 1,   -- booléens en INTEGER 0/1
  show_contact_on_ticket   INTEGER NOT NULL DEFAULT 1,
  paper_width              INTEGER NOT NULL DEFAULT 80 CHECK (paper_width IN (58, 80)),
  printer_name             TEXT,
  currency_code            TEXT NOT NULL DEFAULT 'CDF',
  currency_symbol          TEXT NOT NULL DEFAULT 'FC',
  low_stock_alerts_enabled INTEGER NOT NULL DEFAULT 1,
  updated_at               TEXT NOT NULL
);

-- Les utilisateurs sont synchronisés avec leur hash de mot de passe afin que
-- la caissière puisse s'authentifier LOCALEMENT sans Internet
-- (même principe que les identifiants mis en cache de Windows).
CREATE TABLE users (
  id               TEXT PRIMARY KEY,
  establishment_id TEXT NOT NULL REFERENCES establishments(id),
  username         TEXT NOT NULL,
  display_name     TEXT NOT NULL,
  password_hash    TEXT NOT NULL,
  role             TEXT NOT NULL CHECK (role IN ('ADMIN', 'CASHIER')),
  is_active        INTEGER NOT NULL DEFAULT 1,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);
CREATE INDEX idx_users_username ON users(username);

CREATE TABLE categories (
  id               TEXT PRIMARY KEY,
  establishment_id TEXT NOT NULL REFERENCES establishments(id),
  name             TEXT NOT NULL,
  sort_order       INTEGER NOT NULL DEFAULT 0,
  is_active        INTEGER NOT NULL DEFAULT 1,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);

CREATE TABLE units (
  id               TEXT PRIMARY KEY,
  establishment_id TEXT NOT NULL REFERENCES establishments(id),
  name             TEXT NOT NULL,
  is_active        INTEGER NOT NULL DEFAULT 1,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);

CREATE TABLE products (
  id                  TEXT PRIMARY KEY,
  establishment_id    TEXT NOT NULL REFERENCES establishments(id),
  category_id         TEXT REFERENCES categories(id),
  name                TEXT NOT NULL,
  image_path          TEXT,
  image_local_path    TEXT,     -- image téléchargée localement
  barcode             TEXT,
  purchase_price      REAL NOT NULL DEFAULT 0,
  sale_price          REAL NOT NULL,
  base_unit_id        TEXT REFERENCES units(id),
  low_stock_threshold REAL NOT NULL DEFAULT 0,
  is_active           INTEGER NOT NULL DEFAULT 1,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL
);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_name ON products(name);

CREATE TABLE product_units (
  id                 TEXT PRIMARY KEY,
  product_id         TEXT NOT NULL REFERENCES products(id),
  unit_id            TEXT NOT NULL REFERENCES units(id),
  conversion_to_base REAL NOT NULL CHECK (conversion_to_base > 0),
  is_base_unit       INTEGER NOT NULL DEFAULT 0,
  barcode            TEXT
);
CREATE INDEX idx_product_units_product ON product_units(product_id);

-- Stock local : décrémenté immédiatement à chaque vente hors ligne.
-- La valeur authoritative est recalculée côté serveur et re-synchronisée.
CREATE TABLE inventory (
  product_id       TEXT PRIMARY KEY REFERENCES products(id),
  establishment_id TEXT NOT NULL,
  quantity         REAL NOT NULL DEFAULT 0,
  updated_at       TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Journal opérationnel (créé à la caisse, synchronisé serveur <- caisse)
-- ---------------------------------------------------------------------------

CREATE TABLE sales (
  id               TEXT PRIMARY KEY,   -- UUID généré par la caisse
  establishment_id TEXT NOT NULL,
  device_id        TEXT NOT NULL,
  user_id          TEXT NOT NULL,
  cash_session_id  TEXT,
  table_ref        TEXT,
  status           TEXT NOT NULL CHECK (status IN ('COMPLETED', 'CANCELLED')),
  total            REAL NOT NULL,
  created_at       TEXT NOT NULL,      -- heure de la caisse
  cancelled_at     TEXT,
  cancel_reason    TEXT
);
CREATE INDEX idx_sales_created_at ON sales(created_at);
CREATE INDEX idx_sales_session ON sales(cash_session_id);

-- product_name est un SNAPSHOT : le ticket reste fidèle même si le produit
-- est renommé plus tard.
CREATE TABLE sale_items (
  id           TEXT PRIMARY KEY,
  sale_id      TEXT NOT NULL REFERENCES sales(id),
  product_id   TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity     REAL NOT NULL CHECK (quantity > 0),
  unit_price   REAL NOT NULL CHECK (unit_price >= 0),
  total        REAL NOT NULL
);
CREATE INDEX idx_sale_items_sale ON sale_items(sale_id);

-- Plusieurs paiements possibles par vente (paiement mixte).
CREATE TABLE payments (
  id         TEXT PRIMARY KEY,
  sale_id    TEXT NOT NULL REFERENCES sales(id),
  method     TEXT NOT NULL CHECK (method IN ('CASH', 'MOBILE_MONEY', 'CARD', 'OTHER')),
  amount     REAL NOT NULL CHECK (amount > 0),
  created_at TEXT NOT NULL
);
CREATE INDEX idx_payments_sale ON payments(sale_id);

CREATE TABLE stock_movements (
  id               TEXT PRIMARY KEY,
  establishment_id TEXT NOT NULL,
  product_id       TEXT NOT NULL,
  type             TEXT NOT NULL CHECK (type IN (
                     'PURCHASE_IN', 'ADJUSTMENT_IN', 'CANCEL_SALE_IN',
                     'SALE_OUT', 'LOSS_OUT', 'BREAKAGE_OUT', 'ADJUSTMENT_OUT')),
  quantity         REAL NOT NULL,    -- signée : + entrée, - sortie
  unit_id          TEXT,
  input_quantity   REAL,             -- quantité saisie avant conversion
  reason           TEXT,
  reference_id     TEXT,             -- ex. id de la vente d'origine
  user_id          TEXT,
  device_id        TEXT,
  created_at       TEXT NOT NULL
);
CREATE INDEX idx_stock_movements_product ON stock_movements(product_id, created_at);

CREATE TABLE cash_sessions (
  id               TEXT PRIMARY KEY,
  establishment_id TEXT NOT NULL,
  device_id        TEXT NOT NULL,
  user_id          TEXT NOT NULL,
  status           TEXT NOT NULL CHECK (status IN ('OPEN', 'CLOSED')),
  opened_at        TEXT NOT NULL,
  opening_float    REAL NOT NULL,
  closed_at        TEXT,
  expected_amount  REAL,
  counted_amount   REAL,
  difference       REAL,
  notes            TEXT
);
CREATE INDEX idx_cash_sessions_opened ON cash_sessions(opened_at);

CREATE TABLE expenses (
  id               TEXT PRIMARY KEY,
  establishment_id TEXT NOT NULL,
  cash_session_id  TEXT,
  amount           REAL NOT NULL CHECK (amount > 0),
  label            TEXT NOT NULL,
  note             TEXT,
  user_id          TEXT,
  created_at       TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Machinerie de synchronisation (local uniquement, jamais synchronisé)
-- ---------------------------------------------------------------------------

-- Transactional Outbox : chaque événement est créé DANS LA MÊME TRANSACTION
-- SQLite que l'opération métier correspondante. Un événement n'est marqué
-- synchronisé qu'après accusé de réception du serveur. Jamais supprimé avant.
CREATE TABLE sync_outbox (
  event_id         TEXT PRIMARY KEY,   -- UUID de l'événement (idempotence serveur)
  type             TEXT NOT NULL CHECK (type IN (
                     'sale.created', 'sale.cancelled',
                     'cash_session.opened', 'cash_session.closed',
                     'expense.created', 'stock.adjusted')),
  payload          TEXT NOT NULL,      -- JSON sérialisé
  establishment_id TEXT NOT NULL,
  device_id        TEXT NOT NULL,
  created_at       TEXT NOT NULL,
  synced_at        TEXT,               -- NULL = en attente
  attempts         INTEGER NOT NULL DEFAULT 0,
  last_error       TEXT,
  next_retry_at    TEXT                -- backoff exponentiel
);
CREATE INDEX idx_sync_outbox_pending ON sync_outbox(synced_at, next_retry_at);

-- Curseur d'avancement de la synchro PULL par entité.
CREATE TABLE sync_cursors (
  entity     TEXT PRIMARY KEY,   -- ex. 'products', 'categories', 'settings'…
  cursor     TEXT NOT NULL,      -- dernier updated_at serveur appliqué
  updated_at TEXT NOT NULL
);

-- Suivi des impressions : l'échec d'impression n'annule JAMAIS une vente.
-- Le ticket reste réimprimable depuis l'historique.
CREATE TABLE print_jobs (
  id          TEXT PRIMARY KEY,
  sale_id     TEXT NOT NULL REFERENCES sales(id),
  status      TEXT NOT NULL CHECK (status IN ('PENDING', 'PRINTED', 'FAILED')),
  copies      INTEGER NOT NULL DEFAULT 1,
  error       TEXT,
  created_at  TEXT NOT NULL,
  printed_at  TEXT
);
CREATE INDEX idx_print_jobs_sale ON print_jobs(sale_id);

-- Métadonnées locales de l'appareil (identité du device, état de première config).
CREATE TABLE device_state (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
