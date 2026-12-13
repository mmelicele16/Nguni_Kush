export type SimulatedPaymentOutcome = "succeeded" | "failed" | "cancelled";
/** Checkout choices. `eft` records a simulated manual-transfer order that waits for synthetic proof of payment. */
export type SimulationCheckoutChoice = SimulatedPaymentOutcome | "eft";
export type SimulationOrderPaymentOutcome = SimulatedPaymentOutcome | "eft_pending";
export type SimulationPaymentMethod = "simulated_outcome" | "simulated_eft";
export type SimulationEftStatus = "awaiting_proof" | "proof_submitted" | "verified" | "rejected";
export type SimulationReviewDecision = "verified" | "rejected";
export type SimulationDeliveryMethod = "courier" | "collection";
export type SimulationDeliveryStatus = "awaiting_payment" | "preparing" | "dispatched" | "out_for_delivery" | "delivered" | "delivery_failed" | "ready_for_collection" | "collected";
export interface SimulationDeliveryEvent { status:SimulationDeliveryStatus; note:string; occurredAt:string }
export interface SimulationDelivery { id:string; orderId:string; method:SimulationDeliveryMethod; status:SimulationDeliveryStatus; version:number; createdAt:string; updatedAt:string; events:SimulationDeliveryEvent[] }
export interface SimulationManagementDelivery extends SimulationDelivery { orderReference:string; branchId:string; customerLabel:string; customerIdentityId:string; customerEmail:string }
export interface SimulationBasketLine { productId:string; reference:string; name:string; category:string; image:string; unitPriceZarCents:number; quantity:number; lineTotalZarCents:number }
export interface SimulationBasket { id:string|null; branchId:string; lines:SimulationBasketLine[]; subtotalZarCents:number; discountZarCents:number; totalZarCents:number; bundleRule:string }
export interface SimulationPaymentProof { id:string; mediaType:string; byteSize:number; uploadedAt:string }
export interface SimulationPaymentReview { id:string; proofId:string; decision:SimulationReviewDecision; reason:string; decidedAt:string }
export interface SimulationEftPayment { id:string; orderId:string; paymentReference:string; amountZarCents:number; status:SimulationEftStatus; version:number; createdAt:string; updatedAt:string; proofs:SimulationPaymentProof[]; reviews:SimulationPaymentReview[] }
export interface SimulationOrder extends SimulationBasket { id:string; reference:string; identityId:string; customerLabel:string; customerEmail:string; status:"simulated_success"|"simulated_failure"|"simulated_cancelled"|"simulated_eft_pending"; paymentOutcome:SimulationOrderPaymentOutcome; paymentMethod:SimulationPaymentMethod; eftPayment:SimulationEftPayment|null; delivery:SimulationDelivery|null; createdAt:string }
export interface SimulationManagementPayment extends SimulationEftPayment { orderReference:string; branchId:string; customerLabel:string; customerEmail:string; customerIdentityId:string }
export interface SimulationDataSource {
 getBasket(identityId:string,branchId:string):Promise<SimulationBasket>;
 setBasket(identityId:string,branchId:string,lines:readonly {productId:string;quantity:number}[]):Promise<SimulationBasket>;
 createOrder(input:{identityId:string;branchId:string;idempotencyKey:string;customerLabel:string;customerEmail:string;outcome:SimulationCheckoutChoice;deliveryMethod?:SimulationDeliveryMethod}):Promise<{order:SimulationOrder;duplicate:boolean}>;
 listOwnOrders(identityId:string):Promise<SimulationOrder[]>;
 getOwnOrder(identityId:string,orderId:string):Promise<SimulationOrder|null>;
 listManagementOrders():Promise<SimulationOrder[]>;
 /** Records a synthetic proof for the caller's own payment. Bytes must already be stored under `storageKey`. */
 submitPaymentProof(input:{identityId:string;paymentId:string;storageKey:string;mediaType:string;byteSize:number;sha256:string}):Promise<SimulationEftPayment>;
 listManagementPayments():Promise<SimulationManagementPayment[]>;
 getProofForReview(proofId:string):Promise<{proof:SimulationPaymentProof;storageKey:string;paymentId:string}|null>;
 reviewPayment(input:{reviewerIdentityId:string;paymentId:string;expectedVersion:number;decision:SimulationReviewDecision;reason:string}):Promise<SimulationManagementPayment>;
 listManagementDeliveries():Promise<SimulationManagementDelivery[]>;
 /** Moves a simulated delivery one allowed step forward. Head office only; never your own order. */
 advanceDelivery(input:{actorIdentityId:string;deliveryId:string;expectedVersion:number;toStatus:SimulationDeliveryStatus;note:string}):Promise<SimulationManagementDelivery>;
}

/** Statuses head office may move a delivery to next. `preparing` is not listed: it starts automatically when payment is settled. */
export function nextDeliveryStatuses(method:SimulationDeliveryMethod,status:SimulationDeliveryStatus):SimulationDeliveryStatus[]{
 if(status==="preparing")return method==="courier"?["dispatched"]:["ready_for_collection"];
 if(status==="dispatched")return["out_for_delivery"];
 if(status==="out_for_delivery")return["delivered","delivery_failed"];
 if(status==="delivery_failed")return["out_for_delivery"];
 if(status==="ready_for_collection")return["collected"];
 return[];
}
export const DELIVERY_STATUS_LABEL:Record<SimulationDeliveryStatus,string>={awaiting_payment:"Waiting for payment",preparing:"Preparing",dispatched:"Dispatched",out_for_delivery:"Out for delivery",delivered:"Delivered",delivery_failed:"Delivery attempt failed",ready_for_collection:"Ready for collection",collected:"Collected"};
export const DELIVERY_STEPS:Record<SimulationDeliveryMethod,SimulationDeliveryStatus[]>={courier:["awaiting_payment","preparing","dispatched","out_for_delivery","delivered"],collection:["awaiting_payment","preparing","ready_for_collection","collected"]};

/** Placeholder transfer instructions. Deliberately not a real bank account: the client has not supplied banking details. */
export const SIMULATED_EFT_INSTRUCTIONS = {
 bankName:"Simulation bank (placeholder)",
 accountName:"Nguni Kush — placeholder account",
 accountNumber:"NOT-A-REAL-ACCOUNT",
 branchCode:"PLACEHOLDER",
} as const;

export const MAX_SIMULATION_PROOF_BYTES = 5 * 1024 * 1024;
