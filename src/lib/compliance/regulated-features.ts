/** Commercial capabilities that must remain unavailable until client and legal
 * readiness has been verified and explicitly approved for the relevant scope.
 */
export const regulatedFeatureLabels = {
  cataloguePurchasing: "Catalogue purchasing",
  orderAcceptance: "Order acceptance",
  inventoryMovement: "Inventory movement",
  paymentProcessing: "Payment processing",
  fulfilment: "Fulfilment",
  commercialPromotions: "Commercial promotions",
} as const;

export type RegulatedFeature = keyof typeof regulatedFeatureLabels;

/**
 * Mission 02 intentionally provides no runtime override. Future gate changes
 * require reviewed evidence, a documented decision, and server/database tests.
 */
export function isRegulatedFeatureEnabled(_feature: RegulatedFeature): false {
  void _feature;
  return false;
}
