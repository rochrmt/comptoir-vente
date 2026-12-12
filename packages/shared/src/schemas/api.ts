import { z } from "zod";
import { PAYMENT_METHODS, PAPER_WIDTHS } from "../constants.js";

/** Schémas de validation partagés entre l'API (entrées REST) et les frontends (formulaires). */

export const uuidSchema = z.string().uuid();

export const loginSchema = z.object({
  username: z.string().min(1, "Nom d'utilisateur requis"),
  password: z.string().min(1, "Mot de passe requis"),
  deviceName: z.string().optional(),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Nom requis").max(100),
  sortOrder: z.number().int().min(0).default(0),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema.partial().extend({
  isActive: z.boolean().optional(),
});
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export const createUnitSchema = z.object({
  name: z.string().trim().min(1).max(50),
});
export type CreateUnitInput = z.infer<typeof createUnitSchema>;

const moneyField = z.number().min(0, "Le montant ne peut pas être négatif");

export const productUnitInputSchema = z.object({
  unitId: uuidSchema,
  conversionToBase: z.number().positive("Le facteur de conversion doit être positif"),
  isBaseUnit: z.boolean(),
  barcode: z.string().max(100).nullish(),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(1, "Nom requis").max(200),
  categoryId: uuidSchema.nullish(),
  barcode: z.string().max(100).nullish(),
  purchasePrice: moneyField.default(0),
  salePrice: moneyField,
  baseUnitId: uuidSchema.nullish(),
  lowStockThreshold: z.number().min(0).default(0),
  units: z.array(productUnitInputSchema).max(10).optional(),
});
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = createProductSchema.partial().extend({
  isActive: z.boolean().optional(),
});
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const stockEntrySchema = z.object({
  productId: uuidSchema,
  unitId: uuidSchema,
  quantity: z.number().positive("La quantité doit être positive"),
  reason: z.string().max(500).nullish(),
});
export type StockEntryInput = z.infer<typeof stockEntrySchema>;

export const stockAdjustmentSchema = z.object({
  productId: uuidSchema,
  type: z.enum(["ADJUSTMENT_IN", "ADJUSTMENT_OUT", "LOSS_OUT", "BREAKAGE_OUT"]),
  quantity: z.number().positive(),
  reason: z.string().max(500).nullish(),
});
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;

export const updateEstablishmentSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  legalName: z.string().max(200).nullish(),
  description: z.string().max(1000).nullish(),
  address: z.string().max(500).nullish(),
  city: z.string().max(100).nullish(),
  country: z.string().max(100).nullish(),
  phone: z.string().max(50).nullish(),
  email: z.string().email().max(200).nullish().or(z.literal("")),
  rccm: z.string().max(100).nullish(),
  nif: z.string().max(100).nullish(),
});
export type UpdateEstablishmentInput = z.infer<typeof updateEstablishmentSchema>;

export const updateSettingsSchema = z.object({
  ticketHeaderMessage: z.string().max(500).nullish(),
  ticketFooterMessage: z.string().max(500).nullish(),
  legalMentions: z.string().max(2000).nullish(),
  showLogo: z.boolean().optional(),
  showContactOnTicket: z.boolean().optional(),
  paperWidth: z
    .number()
    .refine((n): n is 58 | 80 => (PAPER_WIDTHS as readonly number[]).includes(n), {
      message: "Largeur de papier invalide (58 ou 80 mm)",
    })
    .optional(),
  printerName: z.string().max(200).nullish(),
  currencyCode: z.string().max(10).optional(),
  currencySymbol: z.string().max(10).optional(),
  lowStockAlertsEnabled: z.boolean().optional(),
});
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

export const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Au moins 3 caractères")
    .max(50)
    .regex(/^[a-zA-Z0-9_.-]+$/, "Caractères autorisés : lettres, chiffres, _ . -"),
  displayName: z.string().trim().min(1).max(100),
  password: z.string().min(6, "Au moins 6 caractères").max(100),
  role: z.enum(["ADMIN", "CASHIER"]),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const cartItemSchema = z.object({
  productId: uuidSchema,
  quantity: z.number().positive(),
  unitPrice: moneyField,
});

export const paymentInputSchema = z.object({
  method: z.enum(PAYMENT_METHODS),
  amount: moneyField.positive("Le montant doit être positif"),
});

export const createExpenseSchema = z.object({
  amount: moneyField.positive(),
  label: z.string().trim().min(1).max(200),
  note: z.string().max(500).nullish(),
});
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
