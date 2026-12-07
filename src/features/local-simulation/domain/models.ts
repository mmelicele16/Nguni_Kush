export type SimulatedPaymentOutcome = "succeeded" | "failed" | "cancelled";
export interface SimulationBasketLine { productId:string; reference:string; name:string; category:string; image:string; unitPriceZarCents:number; quantity:number; lineTotalZarCents:number }
export interface SimulationBasket { id:string|null; branchId:string; lines:SimulationBasketLine[]; subtotalZarCents:number; discountZarCents:number; totalZarCents:number; bundleRule:string }
export interface SimulationOrder extends SimulationBasket { id:string; reference:string; identityId:string; customerLabel:string; customerEmail:string; status:"simulated_success"|"simulated_failure"|"simulated_cancelled"; paymentOutcome:SimulatedPaymentOutcome; createdAt:string }
export interface SimulationDataSource {
 getBasket(identityId:string,branchId:string):SimulationBasket;
 setBasket(identityId:string,branchId:string,lines:readonly {productId:string;quantity:number}[]):SimulationBasket;
 createOrder(input:{identityId:string;branchId:string;idempotencyKey:string;customerLabel:string;customerEmail:string;outcome:SimulatedPaymentOutcome}):{order:SimulationOrder;duplicate:boolean};
 listOwnOrders(identityId:string):SimulationOrder[];
 getOwnOrder(identityId:string,orderId:string):SimulationOrder|null;
 listManagementOrders():SimulationOrder[];
}
