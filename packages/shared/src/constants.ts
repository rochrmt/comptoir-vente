export const ROLES = ["ADMIN", "CASHIER"] as const;
export type Role = (typeof ROLES)[number];

export const PAYMENT_METHODS = ["CASH", "MOBILE_MONEY", "CARD", "OTHER"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Espèces",
  MOBILE_MONEY: "Mobile Money",
  CARD: "Carte bancaire",
  OTHER: "Autre",
};

export const SALE_STATUSES = ["COMPLETED", "CANCELLED"] as const;
export type SaleStatus = (typeof SALE_STATUSES)[number];

export const STOCK_MOVEMENT_TYPES = [
  "PURCHASE_IN",
  "ADJUSTMENT_IN",
  "CANCEL_SALE_IN",
  "SALE_OUT",
  "LOSS_OUT",
  "BREAKAGE_OUT",
  "ADJUSTMENT_OUT",
] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const STOCK_MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  PURCHASE_IN: "Entrée (achat)",
  ADJUSTMENT_IN: "Ajustement (entrée)",
  CANCEL_SALE_IN: "Annulation de vente",
  SALE_OUT: "Vente",
  LOSS_OUT: "Perte",
  BREAKAGE_OUT: "Casse",
  ADJUSTMENT_OUT: "Ajustement (sortie)",
};

export function movementSign(type: StockMovementType): 1 | -1 {
  switch (type) {
    case "PURCHASE_IN":
    case "ADJUSTMENT_IN":
    case "CANCEL_SALE_IN":
      return 1;
    case "SALE_OUT":
    case "LOSS_OUT":
    case "BREAKAGE_OUT":
    case "ADJUSTMENT_OUT":
      return -1;
  }
}

export const PAPER_WIDTHS = [58, 80] as const;
export type PaperWidth = (typeof PAPER_WIDTHS)[number];

export const CASH_SESSION_STATUSES = ["OPEN", "CLOSED"] as const;
export type CashSessionStatus = (typeof CASH_SESSION_STATUSES)[number];

export const DEFAULT_CURRENCY = "CDF";
