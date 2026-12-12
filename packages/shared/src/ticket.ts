import type {
  Establishment,
  EstablishmentSettings,
  Payment,
  Sale,
  SaleItem,
} from "./types/entities.js";
import { PAYMENT_METHOD_LABELS, type PaperWidth } from "./constants.js";
import { formatMoney, roundMoney } from "./money.js";

/**
 * Construction du ticket de caisse. 100 % de ce rendu provient des paramètres
 * configurés par le patron — jamais de valeurs codées en dur.
 * Utilisé pour : l'aperçu web, l'aperçu desktop et l'impression thermique.
 */

export interface TicketLineItem {
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface TicketModel {
  headerMessage: string | null;
  logoPath: string | null;
  showLogo: boolean;
  establishmentName: string;
  legalName: string | null;
  addressLines: string[];
  phone: string | null;
  email: string | null;
  rccm: string | null;
  nif: string | null;
  ticketNumber: string;
  dateTime: string;
  cashierName: string | null;
  tableRef: string | null;
  items: TicketLineItem[];
  total: number;
  payments: { methodLabel: string; amount: number }[];
  footerMessage: string | null;
  legalMentions: string | null;
  currencySymbol: string;
  paperWidth: PaperWidth;
}

export interface BuildTicketInput {
  establishment: Establishment;
  settings: EstablishmentSettings;
  sale: Pick<Sale, "id" | "createdAt" | "tableRef" | "total">;
  items: Pick<SaleItem, "productName" | "quantity" | "unitPrice" | "total">[];
  payments: Pick<Payment, "method" | "amount">[];
  cashierName?: string | null;
  /** Numéro de ticket convivial (ex. compteur journalier), sinon dérivé de l'UUID. */
  ticketNumber?: string;
}

export function buildTicketModel(input: BuildTicketInput): TicketModel {
  const { establishment, settings, sale, items, payments } = input;
  const addressLines = [establishment.address, [establishment.city, establishment.country].filter(Boolean).join(", ")]
    .map((s) => s?.trim())
    .filter((s): s is string => !!s);

  const date = new Date(sale.createdAt);
  const dateTime = `${date.toLocaleDateString("fr-FR")} ${date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;

  return {
    headerMessage: emptyToNull(settings.ticketHeaderMessage),
    logoPath: emptyToNull(establishment.logoPath),
    showLogo: settings.showLogo,
    establishmentName: establishment.name,
    legalName: emptyToNull(establishment.legalName),
    addressLines,
    phone: settings.showContactOnTicket ? emptyToNull(establishment.phone) : null,
    email: settings.showContactOnTicket ? emptyToNull(establishment.email) : null,
    rccm: emptyToNull(establishment.rccm),
    nif: emptyToNull(establishment.nif),
    ticketNumber: input.ticketNumber ?? sale.id.slice(0, 8).toUpperCase(),
    dateTime,
    cashierName: input.cashierName ?? null,
    tableRef: emptyToNull(sale.tableRef),
    items: items.map((it) => ({
      name: it.productName,
      quantity: it.quantity,
      unitPrice: roundMoney(it.unitPrice),
      total: roundMoney(it.total),
    })),
    total: roundMoney(sale.total),
    payments: payments.map((p) => ({
      methodLabel: PAYMENT_METHOD_LABELS[p.method],
      amount: roundMoney(p.amount),
    })),
    footerMessage: emptyToNull(settings.ticketFooterMessage),
    legalMentions: emptyToNull(settings.legalMentions),
    currencySymbol: settings.currencySymbol,
    paperWidth: settings.paperWidth,
  };
}

function emptyToNull(s: string | null | undefined): string | null {
  const t = s?.trim();
  return t ? t : null;
}

/** Largeur en caractères pour la fonte A ESC/POS standard. */
export function ticketCharWidth(paperWidth: PaperWidth): number {
  return paperWidth === 58 ? 32 : 48;
}

/** Rendu texte du ticket : utilisé pour l'aperçu fidèle ET comme base ESC/POS. */
export function renderTicketText(model: TicketModel): string[] {
  const width = ticketCharWidth(model.paperWidth);
  const lines: string[] = [];
  const center = (s: string) => lines.push(centerText(s, width));
  const sep = () => lines.push("-".repeat(width));
  const money = (n: number) => formatMoney(n, model.currencySymbol);

  if (model.headerMessage) center(model.headerMessage);
  center(model.establishmentName.toUpperCase());
  if (model.legalName) center(model.legalName);
  for (const a of model.addressLines) center(a);
  if (model.phone) center(`Tél: ${model.phone}`);
  if (model.email) center(model.email);
  if (model.rccm) center(`RCCM: ${model.rccm}`);
  if (model.nif) center(`NIF: ${model.nif}`);
  sep();
  lines.push(padRow(`Ticket N° ${model.ticketNumber}`, model.dateTime, width));
  if (model.cashierName) lines.push(`Caissier(ère): ${model.cashierName}`);
  if (model.tableRef) lines.push(`Table: ${model.tableRef}`);
  sep();

  for (const item of model.items) {
    lines.push(truncate(item.name, width));
    const qty = `  ${formatQty(item.quantity)} x ${money(item.unitPrice)}`;
    lines.push(padRow(qty, money(item.total), width));
  }
  sep();
  lines.push(padRow("TOTAL", money(model.total), width));
  sep();
  for (const p of model.payments) {
    lines.push(padRow(p.methodLabel, money(p.amount), width));
  }
  sep();
  if (model.footerMessage) center(model.footerMessage);
  if (model.legalMentions) {
    for (const l of wrapText(model.legalMentions, width)) center(l);
  }
  lines.push("");
  lines.push("");
  return lines;
}

function formatQty(q: number): string {
  return Number.isInteger(q) ? String(q) : q.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
}

function centerText(s: string, width: number): string {
  const t = truncate(s, width);
  const pad = Math.max(0, Math.floor((width - visibleLength(t)) / 2));
  return " ".repeat(pad) + t;
}

function padRow(left: string, right: string, width: number): string {
  const space = width - visibleLength(left) - visibleLength(right);
  if (space < 1) {
    return truncate(left, width - visibleLength(right) - 1) + " " + right;
  }
  return left + " ".repeat(space) + right;
}

function truncate(s: string, width: number): string {
  return visibleLength(s) <= width ? s : s.slice(0, width);
}

function visibleLength(s: string): number {
  return s.length;
}

function wrapText(s: string, width: number): string[] {
  const words = s.split(/\s+/);
  const out: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (visibleLength(current) + 1 + visibleLength(w) <= width) {
      current += " " + w;
    } else {
      out.push(current);
      current = w;
    }
  }
  if (current) out.push(current);
  return out;
}
