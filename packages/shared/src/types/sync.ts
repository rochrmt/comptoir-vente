import type {
  CashSession,
  Expense,
  Payment,
  Sale,
  SaleItem,
  StockMovement,
} from "./entities.js";

/**
 * Contrats de synchronisation (Transactional Outbox).
 *
 * PUSH : la caisse envoie des événements immuables identifiés par UUID.
 *        Le serveur les applique dans l'ordre, de façon idempotente :
 *        un eventId déjà présent dans sync_events est ignoré (accusé quand même).
 * PULL : la caisse récupère les modifications incrémentales des données
 *        d'administration (produits, catégories, paramètres, utilisateurs…).
 */

export const SYNC_EVENT_TYPES = [
  "sale.created",
  "sale.cancelled",
  "cash_session.opened",
  "cash_session.closed",
  "expense.created",
  "stock.adjusted",
] as const;
export type SyncEventType = (typeof SYNC_EVENT_TYPES)[number];

/** Une vente complète et atomique : vente + lignes + paiements + mouvements de stock.
 *  Le serveur applique l'ensemble dans UNE transaction PostgreSQL. */
export interface SaleCreatedPayload {
  sale: Sale;
  items: SaleItem[];
  payments: Payment[];
  stockMovements: StockMovement[];
}

export interface SaleCancelledPayload {
  saleId: string;
  cancelledAt: string;
  cancelReason: string | null;
  userId: string;
  /** Mouvements compensatoires de remise en stock. */
  stockMovements: StockMovement[];
}

export interface CashSessionOpenedPayload {
  session: CashSession;
}

export interface CashSessionClosedPayload {
  session: CashSession;
}

export interface ExpenseCreatedPayload {
  expense: Expense;
}

export interface StockAdjustedPayload {
  movements: StockMovement[];
}

export interface SyncEventPayloads {
  "sale.created": SaleCreatedPayload;
  "sale.cancelled": SaleCancelledPayload;
  "cash_session.opened": CashSessionOpenedPayload;
  "cash_session.closed": CashSessionClosedPayload;
  "expense.created": ExpenseCreatedPayload;
  "stock.adjusted": StockAdjustedPayload;
}

export interface SyncEvent<T extends SyncEventType = SyncEventType> {
  eventId: string;
  type: T;
  deviceId: string;
  establishmentId: string;
  createdAt: string;
  payload: SyncEventPayloads[T];
}

export interface SyncPushRequest {
  deviceId: string;
  events: SyncEvent[];
}

export interface SyncPushEventAck {
  eventId: string;
  status: "applied" | "duplicate" | "rejected";
  error?: string;
}

export interface SyncPushResponse {
  acks: SyncPushEventAck[];
  serverTime: string;
}

/** Entités synchronisées vers la caisse en PULL (données d'administration). */
export const PULL_ENTITIES = [
  "establishment",
  "settings",
  "users",
  "categories",
  "units",
  "products",
  "product_units",
  "inventory",
] as const;
export type PullEntity = (typeof PULL_ENTITIES)[number];

export interface SyncPullRequest {
  deviceId: string;
  /** Curseur ISO de la dernière synchro réussie (null = synchro complète initiale). */
  since: string | null;
}

export interface SyncPullResponse {
  serverTime: string;
  /** true si la caisse doit tout recharger (première synchro ou curseur trop ancien). */
  fullSyncRequired: boolean;
  changes: {
    establishment?: unknown[];
    settings?: unknown[];
    users?: unknown[];
    categories?: unknown[];
    units?: unknown[];
    products?: unknown[];
    product_units?: unknown[];
    inventory?: unknown[];
  };
}
