import { describe, expect, it } from "vitest";
import {
  buildTicketModel,
  computeSaleTotal,
  convertToBaseQuantity,
  formatMoney,
  lineTotal,
  movementSign,
  renderTicketText,
  roundMoney,
  ticketCharWidth,
  type Establishment,
  type EstablishmentSettings,
  type ProductUnit,
} from "../src/index.js";

describe("money", () => {
  it("arrondit à 2 décimales", () => {
    expect(roundMoney(1.005)).toBe(1.01);
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
  });

  it("calcule un total de ligne", () => {
    expect(lineTotal(3, 2500)).toBe(7500);
    expect(lineTotal(2, 3.33)).toBe(6.66);
  });

  it("calcule le total d'une vente sans erreur flottante", () => {
    const total = computeSaleTotal([
      { quantity: 1, unitPrice: 0.1 },
      { quantity: 1, unitPrice: 0.2 },
    ]);
    expect(total).toBe(0.3);
  });

  it("formate les montants avec la devise", () => {
    expect(formatMoney(5000, "FC")).toBe("5 000 FC");
    expect(formatMoney(12.5, "$")).toBe("12,50 $");
  });
});

describe("conversions d'unités", () => {
  const units: ProductUnit[] = [
    { id: "pu1", productId: "p1", unitId: "bouteille", conversionToBase: 1, isBaseUnit: true, barcode: null },
    { id: "pu2", productId: "p1", unitId: "caisse", conversionToBase: 24, isBaseUnit: false, barcode: null },
  ];

  it("convertit 2 caisses en 48 bouteilles", () => {
    expect(convertToBaseQuantity(2, "caisse", units)).toBe(48);
  });

  it("convertit dans l'unité de base sans changement", () => {
    expect(convertToBaseQuantity(5, "bouteille", units)).toBe(5);
  });

  it("rejette une unité non configurée", () => {
    expect(() => convertToBaseQuantity(1, "carton", units)).toThrow();
  });
});

describe("types de mouvements de stock", () => {
  it("les entrées sont positives, les sorties négatives", () => {
    expect(movementSign("PURCHASE_IN")).toBe(1);
    expect(movementSign("SALE_OUT")).toBe(-1);
    expect(movementSign("CANCEL_SALE_IN")).toBe(1);
    expect(movementSign("BREAKAGE_OUT")).toBe(-1);
  });
});

describe("ticket de caisse", () => {
  const establishment: Establishment = {
    id: "e1",
    name: "Chez Mambo",
    legalName: "Mambo SARL",
    description: null,
    address: "12 av. de la Paix",
    city: "Kinshasa",
    country: "RDC",
    phone: "+243 900 000 000",
    email: null,
    logoPath: null,
    rccm: "CD/KIN/12345",
    nif: "A0000000X",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
  const settings: EstablishmentSettings = {
    establishmentId: "e1",
    ticketHeaderMessage: "Bienvenue !",
    ticketFooterMessage: "Merci de votre visite",
    legalMentions: null,
    showLogo: true,
    showContactOnTicket: true,
    paperWidth: 80,
    printerName: null,
    currencyCode: "CDF",
    currencySymbol: "FC",
    lowStockAlertsEnabled: true,
    updatedAt: "2026-01-01T00:00:00Z",
  };

  it("construit un ticket avec les infos de l'établissement", () => {
    const model = buildTicketModel({
      establishment,
      settings,
      sale: {
        id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        createdAt: "2026-01-15T18:30:00Z",
        tableRef: "T4",
        total: 7500,
      },
      items: [
        { productName: "Primus", quantity: 2, unitPrice: 2500, total: 5000 },
        { productName: "Eau Vitalo", quantity: 1, unitPrice: 2500, total: 2500 },
      ],
      payments: [{ method: "CASH", amount: 7500 }],
      cashierName: "Marie",
    });

    expect(model.establishmentName).toBe("Chez Mambo");
    expect(model.rccm).toBe("CD/KIN/12345");
    expect(model.total).toBe(7500);
    expect(model.payments[0]?.methodLabel).toBe("Espèces");

    const lines = renderTicketText(model);
    const width = ticketCharWidth(80);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(width);
    }
    const text = lines.join("\n");
    expect(text).toContain("CHEZ MAMBO");
    expect(text).toContain("Primus");
    expect(text).toContain("7 500 FC");
    expect(text).toContain("RCCM");
    expect(text).toContain("Merci de votre visite");
  });

  it("n'affiche pas le téléphone si showContactOnTicket = false", () => {
    const model = buildTicketModel({
      establishment,
      settings: { ...settings, showContactOnTicket: false },
      sale: { id: "a1b2c3d4-0000-0000-0000-000000000000", createdAt: "2026-01-15T18:30:00Z", tableRef: null, total: 0 },
      items: [],
      payments: [],
    });
    expect(model.phone).toBeNull();
    const text = renderTicketText(model).join("\n");
    expect(text).not.toContain("+243");
  });

  it("respecte la largeur 58 mm", () => {
    const model = buildTicketModel({
      establishment,
      settings: { ...settings, paperWidth: 58 },
      sale: { id: "a1b2c3d4-0000-0000-0000-000000000000", createdAt: "2026-01-15T18:30:00Z", tableRef: null, total: 0 },
      items: [{ productName: "Un produit avec un nom extrêmement long qui dépasse la largeur", quantity: 1, unitPrice: 100, total: 100 }],
      payments: [],
    });
    const lines = renderTicketText(model);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(32);
    }
  });
});
