import type {
  CashSessionStatus,
  PaperWidth,
  PaymentMethod,
  Role,
  SaleStatus,
  StockMovementType,
} from "../constants.js";

export interface Establishment {
  id: string;
  name: string;
  legalName: string | null;
  description: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  logoPath: string | null;
  rccm: string | null;
  nif: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EstablishmentSettings {
  establishmentId: string;
  ticketHeaderMessage: string | null;
  ticketFooterMessage: string | null;
  legalMentions: string | null;
  showLogo: boolean;
  showContactOnTicket: boolean;
  paperWidth: PaperWidth;
  printerName: string | null;
  currencyCode: string;
  currencySymbol: string;
  lowStockAlertsEnabled: boolean;
  updatedAt: string;
}

export interface User {
  id: string;
  establishmentId: string;
  username: string;
  displayName: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Device {
  id: string;
  establishmentId: string;
  name: string;
  platform: string;
  registeredAt: string;
  lastSeenAt: string | null;
}

export interface Category {
  id: string;
  establishmentId: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Unit {
  id: string;
  establishmentId: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  establishmentId: string;
  categoryId: string | null;
  name: string;
  imagePath: string | null;
  barcode: string | null;
  purchasePrice: number;
  salePrice: number;
  baseUnitId: string | null;
  lowStockThreshold: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Lie un produit à une unité avec son facteur de conversion vers l'unité de base.
 *  Exemple : produit "Primus", unité de base "bouteille" (facteur 1),
 *  unité "caisse" avec conversionToBase = 24. */
export interface ProductUnit {
  id: string;
  productId: string;
  unitId: string;
  conversionToBase: number;
  isBaseUnit: boolean;
  barcode: string | null;
}

export interface Inventory {
  productId: string;
  establishmentId: string;
  quantity: number;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  establishmentId: string;
  productId: string;
  type: StockMovementType;
  quantity: number;
  unitId: string | null;
  inputQuantity: number | null;
  reason: string | null;
  referenceId: string | null;
  userId: string | null;
  deviceId: string | null;
  createdAt: string;
}

export interface Sale {
  id: string;
  establishmentId: string;
  deviceId: string;
  userId: string;
  cashSessionId: string | null;
  tableRef: string | null;
  status: SaleStatus;
  total: number;
  createdAt: string;
  cancelledAt: string | null;
  cancelReason: string | null;
}

export interface SaleItem {
  id: string;
  saleId: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Payment {
  id: string;
  saleId: string;
  method: PaymentMethod;
  amount: number;
  createdAt: string;
}

export interface CashSession {
  id: string;
  establishmentId: string;
  deviceId: string;
  userId: string;
  status: CashSessionStatus;
  openedAt: string;
  openingFloat: number;
  closedAt: string | null;
  expectedAmount: number | null;
  countedAmount: number | null;
  difference: number | null;
  notes: string | null;
}

export interface Expense {
  id: string;
  establishmentId: string;
  cashSessionId: string | null;
  amount: number;
  label: string;
  note: string | null;
  userId: string | null;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  establishmentId: string;
  userId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}
