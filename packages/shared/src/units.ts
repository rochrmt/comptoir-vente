import type { ProductUnit } from "./types/entities.js";
import { roundQuantity } from "./money.js";

/**
 * Convertit une quantité saisie dans une unité donnée vers l'unité de base du produit.
 * Exemple : entrée de 2 caisses (1 caisse = 24 bouteilles) -> 48 bouteilles.
 *
 * @throws si l'unité n'est pas définie pour ce produit ou si le facteur est invalide.
 */
export function convertToBaseQuantity(
  quantity: number,
  unitId: string,
  productUnits: readonly ProductUnit[],
): number {
  const pu = productUnits.find((u) => u.unitId === unitId);
  if (!pu) {
    throw new Error(`Unité ${unitId} non configurée pour ce produit`);
  }
  if (!(pu.conversionToBase > 0)) {
    throw new Error(`Facteur de conversion invalide pour l'unité ${unitId}`);
  }
  return roundQuantity(quantity * pu.conversionToBase);
}

export function findBaseUnit(productUnits: readonly ProductUnit[]): ProductUnit | undefined {
  return productUnits.find((u) => u.isBaseUnit);
}
