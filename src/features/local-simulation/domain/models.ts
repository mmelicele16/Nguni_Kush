export type SimulatedPaymentOutcome = "succeeded" | "failed" | "cancelled";
/** Checkout choices. `eft` records a simulated manual-transfer order that waits for synthetic proof of payment. */
export type SimulationCheckoutChoice = SimulatedPaymentOutcome | "eft";
export type SimulationOrderPaymentOutcome = SimulatedPaymentOutcome | "eft_pending";
export type SimulationPaymentMethod = "simulated_outcome" | "simulated_eft";
export type SimulationEftStatus = "awaiting_proof" | "proof_submitted" | "verified" | "rejected";
export type SimulationReviewDecision = "verified" | "rejected";
export interface SimulationBasketLine { productId:string; reference:string; name:string; category:string; image:string; unitPriceZarCents:number; quantity:number; lineTotalZarCents:number }
export interface SimulationBasket { id:string|null; branchId:string; lines:SimulationBasketLine[]; subtotalZarCents:number; discountZarCents:number; totalZarCents:number; bundleRule:string }
export interface SimulationPaymentProof { id:string; mediaType:string; byteSize:number; uploadedAt:string }
export interface SimulationPaymentReview { id:string; proofId:string; decision:SimulationReviewDecision; reason:string; decidedAt:string }
export interface SimulationEftPayment { id:string; orderId:string; paymentReference:string; amountZarCents:number; status:SimulationEftStatus; version:number; createdAt:string; updatedAt:string; proofs:SimulationPaymentProof[]; reviews:SimulationPaymentReview[] }
export interface SimulationOrder extends SimulationBasket { id:string; reference:string; identityId:string; customerLabel:string; customerEmail:string; status:"simulated_success"|"simulated_failure"|"simulated_cancelled"|"simulated_eft_pending"; paymentOutcome:SimulationOrderPaymentOutcome; paymentMethod:SimulationPaymentMethod; eftPayment:SimulationEftPayment|null; createdAt:string }
export interface SimulationManagementPayment extends SimulationEftPayment { orderReference:string; branchId:string; customerLabel:string; customerEmail:string; customerIdentityId:string }
export interface SimulationDataSource {
 getBasket(identityId:string,branchId:string):SimulationBasket;
 setBasket(identityId:string,branchId:string,lines:readonly {productId:string;quantity:number}[]):SimulationBasket;
 createOrder(input:{identityId:string;branchId:string;idempotencyKey:string;customerLabel:string;customerEmail:string;outcome:SimulationCheckoutChoice}):{order:SimulationOrder;duplicate:boolean};
 listOwnOrders(identityId:string):SimulationOrder[];
 getOwnOrder(identityId:string,orderId:string):SimulationOrder|null;
 listManagementOrders():SimulationOrder[];
 /** Records a synthetic proof for the caller's own payment. Bytes must already be stored under `storageKey`. */
 submitPaymentProof(input:{identityId:string;paymentId:string;storageKey:string;mediaType:string;byteSize:number;sha256:string}):SimulationEftPayment;
 listManagementPayments():SimulationManagementPayment[];
 getProofForReview(proofId:string):{proof:SimulationPaymentProof;storageKey:string;paymentId:string}|null;
 reviewPayment(input:{reviewerIdentityId:string;paymentId:string;expectedVersion:number;decision:SimulationReviewDecision;reason:string}):SimulationManagementPayment;
}

/** Placeholder transfer instructions. Deliberately not a real bank account: the client has not supplied banking details. */
export const SIMULATED_EFT_INSTRUCTIONS = {
 bankName:"Simulation bank (placeholder)",
 accountName:"Nguni Kush — placeholder account",
 accountNumber:"NOT-A-REAL-ACCOUNT",
 branchCode:"PLACEHOLDER",
} as const;

export const MAX_SIMULATION_PROOF_BYTES = 5 * 1024 * 1024;
