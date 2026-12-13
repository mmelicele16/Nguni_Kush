import { randomUUID } from "node:crypto";
import { getDevelopmentDatabase } from "./sqlite-core.mjs";
import { DELIVERY_STATUS_LABEL, nextDeliveryStatuses, type SimulationDelivery, type SimulationDeliveryMethod, type SimulationDeliveryStatus, type SimulationManagementDelivery } from "@/features/local-simulation/domain/models";
import { isRegulatedFeatureEnabled } from "@/lib/compliance/regulated-features";
const BUNDLE_RULE="Synthetic bundle: 10% off the least expensive line when the basket contains at least three distinct items and three total units.";
import type { SimulationBasket,SimulationBasketLine,SimulationCheckoutChoice,SimulationDataSource,SimulationEftPayment,SimulationManagementPayment,SimulationOrder,SimulationPaymentProof,SimulationReviewDecision } from "@/features/local-simulation/domain/models";
type DeliveryRow={id:string;order_id:string;identity_id:string;branch_id:string;method:SimulationDeliveryMethod;status:SimulationDeliveryStatus;version:number;created_at:string;updated_at:string};
type ProductRow={product_information_id:string;reference_code:string;display_name:string;category:string;price:number;regulated_gate:number;image:string};
type OrderRow={id:string;reference:string;identity_id:string;branch_id:string;customer_label:string;customer_email:string;status:SimulationOrder["status"];payment_outcome:SimulationOrder["paymentOutcome"];payment_method:SimulationOrder["paymentMethod"];subtotal_zar_cents:number;discount_zar_cents:number;total_zar_cents:number;created_at:string};
type PaymentRow={id:string;order_id:string;identity_id:string;branch_id:string;payment_reference:string;amount_zar_cents:number;status:SimulationEftPayment["status"];version:number;created_at:string;updated_at:string};
type ProofRow={id:string;payment_id:string;storage_key:string;media_type:string;byte_size:number;uploaded_at:string};
type ReviewRow={id:string;proof_id:string;decision:SimulationReviewDecision;reason:string;decided_at:string};
export class SimulationIdempotencyConflict extends Error {constructor(){super("This checkout key was already used with different details.");this.name="SimulationIdempotencyConflict";}}
/** The payment does not exist for this caller (also used for another identity's payment, so IDs cannot be probed). */
export class SimulationRegulatedItemError extends Error {constructor(name:string){super(`${name} is a regulated product and cannot be added to a test basket: catalogue purchasing is switched off.`);this.name="SimulationRegulatedItemError";}}
export class SimulationDeliveryNotFound extends Error {constructor(){super("Simulated delivery not found.");this.name="SimulationDeliveryNotFound";}}
export class SimulationDeliveryConflict extends Error {constructor(message:string){super(message);this.name="SimulationDeliveryConflict";}}
export class SimulationSelfDeliveryDenied extends Error {constructor(){super("You cannot advance the simulated delivery of your own test order.");this.name="SimulationSelfDeliveryDenied";}}
export class SimulationPaymentNotFound extends Error {constructor(){super("Simulated payment not found.");this.name="SimulationPaymentNotFound";}}
/** The payment changed or is not in a state that allows this action. */
export class SimulationPaymentConflict extends Error {constructor(message:string){super(message);this.name="SimulationPaymentConflict";}}
export class SimulationSelfReviewDenied extends Error {constructor(){super("You cannot review a simulated payment you submitted.");this.name="SimulationSelfReviewDenied";}}
const STATUS_BY_CHOICE={succeeded:"simulated_success",failed:"simulated_failure",cancelled:"simulated_cancelled",eft:"simulated_eft_pending"} as const;
const OUTCOME_BY_CHOICE={succeeded:"succeeded",failed:"failed",cancelled:"cancelled",eft:"eft_pending"} as const;
export class SqliteSimulationDataSource implements SimulationDataSource {
 constructor(private readonly db=getDevelopmentDatabase()){}
 private async products(branchId:string):Promise<ProductRow[]>{return await this.db.prepare(`SELECT r.id AS product_information_id,r.reference_code,r.display_name,c.name AS category,d.synthetic_price_zar_cents AS price,d.regulated_gate,m.original_filename AS image FROM local_synthetic_catalogue d JOIN product_information_records r ON r.id=d.product_information_id JOIN product_information_categories c ON c.id=r.category_id JOIN local_synthetic_catalogue_listings l ON l.product_information_id=r.id AND l.branch_id=? AND l.visible=1 JOIN product_information_media pm ON pm.record_id=r.id AND pm.is_primary=1 JOIN media_assets m ON m.id=pm.media_id WHERE d.internal_review_status='draft' ORDER BY r.reference_code`).all(branchId) as ProductRow[];}
 private async basket(identityId:string,branchId:string,basketId:string|null,lines:readonly {productId:string;quantity:number}[]):Promise<SimulationBasket>{
  const byId=new Map((await this.products(branchId)).map(p=>[p.product_information_id.replace(/^pim-/,'') as string,p]));
  const detail:SimulationBasketLine[]=lines.map(line=>{const p=byId.get(line.productId);if(!p)throw new Error("This synthetic item is unavailable in the selected development branch.");if(p.regulated_gate===1&&!isRegulatedFeatureEnabled("cataloguePurchasing"))throw new SimulationRegulatedItemError(p.display_name);return {productId:line.productId,reference:p.reference_code,name:p.display_name,category:p.category,image:`/development-fixtures/catalogue/${p.image}`,unitPriceZarCents:p.price,quantity:line.quantity,lineTotalZarCents:p.price*line.quantity};});
  const subtotal=detail.reduce((sum,line)=>sum+line.lineTotalZarCents,0);const eligible=detail.length>=3&&detail.reduce((sum,line)=>sum+line.quantity,0)>=3;const discount=eligible?Math.floor(Math.min(...detail.map(line=>line.unitPriceZarCents))*0.1):0;
  return {id:basketId,branchId,lines:detail,subtotalZarCents:subtotal,discountZarCents:discount,totalZarCents:subtotal-discount,bundleRule:BUNDLE_RULE};
 }
 async getBasket(identityId:string,branchId:string){const row=await this.db.prepare("SELECT id FROM local_simulation_baskets WHERE identity_id=? AND branch_id=?").get(identityId,branchId) as {id:string}|undefined;if(!row)return await this.basket(identityId,branchId,null,[]);const lines=await this.db.prepare("SELECT product_information_id,quantity FROM local_simulation_basket_lines WHERE basket_id=? ORDER BY rowid").all(row.id) as Array<{product_information_id:string;quantity:number}>;return await this.basket(identityId,branchId,row.id,lines.map(l=>({productId:l.product_information_id.replace(/^pim-/,'') as string,quantity:l.quantity})));}
 async setBasket(identityId:string,branchId:string,lines:readonly {productId:string;quantity:number}[]){if(!await this.db.prepare("SELECT 1 FROM branches WHERE id=?").get(branchId))throw new Error("Choose an existing development branch.");if(lines.length>20||new Set(lines.map(l=>l.productId)).size!==lines.length||lines.some(l=>!Number.isSafeInteger(l.quantity)||l.quantity<1||l.quantity>20))throw new Error("Use unique items with whole quantities from 1 to 20.");await this.basket(identityId,branchId,null,lines);
  const now=new Date().toISOString();
return await this.db.transaction(async () => {
     await this.db.prepare("INSERT INTO local_simulation_baskets(id,identity_id,branch_id,created_at,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(identity_id,branch_id) DO UPDATE SET updated_at=excluded.updated_at").run(randomUUID(),identityId,branchId,now,now);
     const basket=await this.db.prepare("SELECT id FROM local_simulation_baskets WHERE identity_id=? AND branch_id=?").get(identityId,branchId) as {id:string};
     await this.db.prepare("DELETE FROM local_simulation_basket_lines WHERE basket_id=?").run(basket.id);
     const insert=this.db.prepare("INSERT INTO local_simulation_basket_lines(basket_id,product_information_id,quantity,updated_at) VALUES(?,?,?,?)");
     for(const l of lines)await insert.run(basket.id,`pim-${l.productId}`,l.quantity,now);

     return await this.getBasket(identityId,branchId);
     });}
 async createOrder(input:{identityId:string;branchId:string;idempotencyKey:string;customerLabel:string;customerEmail:string;outcome:SimulationCheckoutChoice;deliveryMethod?:SimulationDeliveryMethod}){
  return await this.db.transaction(async () => {
     const existing=await this.db.prepare("SELECT id,branch_id,customer_label,customer_email,payment_outcome FROM local_simulation_orders WHERE identity_id=? AND idempotency_key=?").get(input.identityId,input.idempotencyKey) as {id:string;branch_id:string;customer_label:string;customer_email:string;payment_outcome:string}|undefined;
     if(existing){if(existing.branch_id!==input.branchId||existing.customer_label!==input.customerLabel||existing.customer_email!==input.customerEmail||existing.payment_outcome!==OUTCOME_BY_CHOICE[input.outcome])throw new SimulationIdempotencyConflict();const priorDelivery=await this.db.prepare("SELECT method FROM local_simulation_deliveries WHERE order_id=?").get(existing.id) as {method:string}|undefined;if(priorDelivery&&priorDelivery.method!==(input.deliveryMethod??"courier"))throw new SimulationIdempotencyConflict();const order=(await this.getOwnOrder(input.identityId,existing.id))!;return {order,duplicate:true};}
     const basket=await this.getBasket(input.identityId,input.branchId);
     if(!basket.lines.length)throw new Error("Add at least one item before simulation checkout.");
     const id=randomUUID(),reference=`TEST-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${id.slice(0,8).toUpperCase()}`,now=new Date().toISOString(),eft=input.outcome==="eft";
     await this.db.prepare("INSERT INTO local_simulation_orders(id,reference,identity_id,branch_id,idempotency_key,customer_label,customer_email,status,payment_outcome,payment_method,subtotal_zar_cents,discount_zar_cents,total_zar_cents,bundle_rule,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,reference,input.identityId,input.branchId,input.idempotencyKey,input.customerLabel,input.customerEmail,STATUS_BY_CHOICE[input.outcome],OUTCOME_BY_CHOICE[input.outcome],eft?"simulated_eft":"simulated_outcome",basket.subtotalZarCents,basket.discountZarCents,basket.totalZarCents,BUNDLE_RULE,now);
     const line=this.db.prepare("INSERT INTO local_simulation_order_lines(order_id,product_information_id,reference_snapshot,name_snapshot,category_snapshot,image_snapshot,unit_price_zar_cents,quantity,line_total_zar_cents) VALUES(?,?,?,?,?,?,?,?,?)");
     for(const l of basket.lines)await line.run(id,`pim-${l.productId}`,l.reference,l.name,l.category,l.image,l.unitPriceZarCents,l.quantity,l.lineTotalZarCents);
     if(eft)await this.db.prepare("INSERT INTO local_simulation_eft_payments(id,order_id,identity_id,branch_id,payment_reference,amount_zar_cents,status,version,created_at,updated_at) VALUES(?,?,?,?,?,?,'awaiting_proof',1,?,?)").run(randomUUID(),id,input.identityId,input.branchId,reference,basket.totalZarCents,now,now);
     if(input.outcome==="succeeded"||eft){const deliveryId=randomUUID(),method=input.deliveryMethod??"courier",first=eft?"awaiting_payment":"preparing";await this.db.prepare("INSERT INTO local_simulation_deliveries(id,order_id,identity_id,branch_id,method,status,version,created_at,updated_at) VALUES(?,?,?,?,?,?,1,?,?)").run(deliveryId,id,input.identityId,input.branchId,method,first,now,now);await this.db.prepare("INSERT INTO local_simulation_delivery_events(id,delivery_id,from_status,to_status,actor_identity_id,note,occurred_at) VALUES(?,?,NULL,?,?,?,?)").run(randomUUID(),deliveryId,first,input.identityId,eft?"Order placed. Waiting for the simulated transfer to be verified.":"Order placed and payment simulated as successful.",now);}
     await this.audit(input.identityId,input.identityId,input.branchId,"simulation.test_order_created",now,{orderId:id,reference,outcome:OUTCOME_BY_CHOICE[input.outcome],branchId:input.branchId,synthetic:true});
     if(input.outcome==="succeeded"||eft)await this.db.prepare("DELETE FROM local_simulation_basket_lines WHERE basket_id=?").run(basket.id);

     return {order:(await this.getOwnOrder(input.identityId,id))!,duplicate:false};
     });
 }
 private async audit(actor:string,subject:string,branchId:string,action:string,at:string,details:Record<string,unknown>){await this.db.prepare("INSERT INTO access_audit_events(actor_identity_id,subject_identity_id,branch_id,action,occurred_at,details_json) VALUES(?,?,?,?,?,?)").run(actor,subject,branchId,action,at,JSON.stringify(details));}
 private async mapPayment(row:PaymentRow):Promise<SimulationEftPayment>{
  const proofs=(await this.db.prepare("SELECT id,payment_id,storage_key,media_type,byte_size,uploaded_at FROM local_simulation_payment_proofs WHERE payment_id=? ORDER BY uploaded_at DESC,rowid DESC").all(row.id) as ProofRow[]).map(p=>({id:p.id,mediaType:p.media_type,byteSize:p.byte_size,uploadedAt:p.uploaded_at}));
  const reviews=(await this.db.prepare("SELECT id,proof_id,decision,reason,decided_at FROM local_simulation_payment_reviews WHERE payment_id=? ORDER BY decided_at DESC,rowid DESC").all(row.id) as ReviewRow[]).map(r=>({id:r.id,proofId:r.proof_id,decision:r.decision,reason:r.reason,decidedAt:r.decided_at}));
  return {id:row.id,orderId:row.order_id,paymentReference:row.payment_reference,amountZarCents:row.amount_zar_cents,status:row.status,version:row.version,createdAt:row.created_at,updatedAt:row.updated_at,proofs,reviews};
 }
 private async mapDelivery(row:DeliveryRow):Promise<SimulationDelivery>{const events=(await this.db.prepare("SELECT to_status,note,occurred_at FROM local_simulation_delivery_events WHERE delivery_id=? ORDER BY occurred_at,rowid").all(row.id) as Array<{to_status:SimulationDeliveryStatus;note:string;occurred_at:string}>).map(e=>({status:e.to_status,note:e.note,occurredAt:e.occurred_at}));return {id:row.id,orderId:row.order_id,method:row.method,status:row.status,version:row.version,createdAt:row.created_at,updatedAt:row.updated_at,events};}
 private async deliveryForOrder(orderId:string):Promise<SimulationDelivery|null>{const row=await this.db.prepare("SELECT * FROM local_simulation_deliveries WHERE order_id=?").get(orderId) as DeliveryRow|undefined;return row?await this.mapDelivery(row):null;}
 private managementDeliveryQuery="SELECT d.*,o.reference AS order_reference,o.customer_label,o.customer_email FROM local_simulation_deliveries d JOIN local_simulation_orders o ON o.id=d.order_id";
 private async mapManagementDelivery(row:DeliveryRow&{order_reference:string;customer_label:string;customer_email:string}):Promise<SimulationManagementDelivery>{return {...await this.mapDelivery(row),orderReference:row.order_reference,branchId:row.branch_id,customerLabel:row.customer_label,customerEmail:row.customer_email,customerIdentityId:row.identity_id};}
 private async mapOrder(row:OrderRow):Promise<SimulationOrder>{const lines=await this.db.prepare("SELECT product_information_id,reference_snapshot,name_snapshot,category_snapshot,image_snapshot,unit_price_zar_cents,quantity,line_total_zar_cents FROM local_simulation_order_lines WHERE order_id=? ORDER BY rowid").all(row.id) as Array<{product_information_id:string;reference_snapshot:string;name_snapshot:string;category_snapshot:string;image_snapshot:string;unit_price_zar_cents:number;quantity:number;line_total_zar_cents:number}>;const payment=row.payment_method==="simulated_eft"?await this.db.prepare("SELECT * FROM local_simulation_eft_payments WHERE order_id=?").get(row.id) as PaymentRow|undefined:undefined;return {id:row.id,reference:row.reference,identityId:row.identity_id,branchId:row.branch_id,customerLabel:row.customer_label,customerEmail:row.customer_email,status:row.status,paymentOutcome:row.payment_outcome,paymentMethod:row.payment_method,eftPayment:payment?await this.mapPayment(payment):null,delivery:await this.deliveryForOrder(row.id),createdAt:row.created_at,lines:lines.map(l=>({productId:l.product_information_id.replace(/^pim-/,'') as string,reference:l.reference_snapshot,name:l.name_snapshot,category:l.category_snapshot,image:l.image_snapshot,unitPriceZarCents:l.unit_price_zar_cents,quantity:l.quantity,lineTotalZarCents:l.line_total_zar_cents})),subtotalZarCents:row.subtotal_zar_cents,discountZarCents:row.discount_zar_cents,totalZarCents:row.total_zar_cents,bundleRule:BUNDLE_RULE};}
 async listOwnOrders(identityId:string){return await Promise.all((await this.db.prepare("SELECT * FROM local_simulation_orders WHERE identity_id=? ORDER BY created_at DESC").all(identityId) as OrderRow[]).map(async r=>await this.mapOrder(r)));}
 async getOwnOrder(identityId:string,orderId:string){const row=await this.db.prepare("SELECT * FROM local_simulation_orders WHERE identity_id=? AND id=?").get(identityId,orderId) as OrderRow|undefined;return row?await this.mapOrder(row):null;}
 async listManagementOrders(){return await Promise.all((await this.db.prepare("SELECT * FROM local_simulation_orders ORDER BY created_at DESC").all() as OrderRow[]).map(async r=>await this.mapOrder(r)));}
 async submitPaymentProof(input:{identityId:string;paymentId:string;storageKey:string;mediaType:string;byteSize:number;sha256:string}):Promise<SimulationEftPayment>{
  return await this.db.transaction(async () => {
     const payment=await this.db.prepare("SELECT * FROM local_simulation_eft_payments WHERE id=? AND identity_id=?").get(input.paymentId,input.identityId) as PaymentRow|undefined;
     if(!payment)throw new SimulationPaymentNotFound();
     if(payment.status!=="awaiting_proof"&&payment.status!=="rejected")throw new SimulationPaymentConflict(payment.status==="verified"?"This simulated payment is already verified.":"Proof was already submitted and is awaiting review.");
     const now=new Date().toISOString(),proofId=randomUUID();
     await this.db.prepare("INSERT INTO local_simulation_payment_proofs(id,payment_id,uploader_identity_id,storage_key,media_type,byte_size,sha256,uploaded_at) VALUES(?,?,?,?,?,?,?,?)").run(proofId,payment.id,input.identityId,input.storageKey,input.mediaType,input.byteSize,input.sha256,now);
     await this.db.prepare("UPDATE local_simulation_eft_payments SET status='proof_submitted',version=version+1,updated_at=? WHERE id=?").run(now,payment.id);
     await this.audit(input.identityId,input.identityId,payment.branch_id,"simulation.payment_proof_submitted",now,{paymentId:payment.id,proofId,reference:payment.payment_reference,mediaType:input.mediaType,byteSize:input.byteSize,synthetic:true});
     const updated=await this.db.prepare("SELECT * FROM local_simulation_eft_payments WHERE id=?").get(payment.id) as PaymentRow;

     return await this.mapPayment(updated);
     });
 }
 private async mapManagementPayment(row:PaymentRow&{order_reference:string;customer_label:string;customer_email:string}):Promise<SimulationManagementPayment>{return {...await this.mapPayment(row),orderReference:row.order_reference,branchId:row.branch_id,customerLabel:row.customer_label,customerEmail:row.customer_email,customerIdentityId:row.identity_id};}
 private managementPaymentQuery="SELECT p.*,o.reference AS order_reference,o.customer_label,o.customer_email FROM local_simulation_eft_payments p JOIN local_simulation_orders o ON o.id=p.order_id";
 async listManagementPayments(){return await Promise.all((await this.db.prepare(`${this.managementPaymentQuery} ORDER BY CASE p.status WHEN 'proof_submitted' THEN 0 WHEN 'awaiting_proof' THEN 1 WHEN 'rejected' THEN 2 ELSE 3 END,p.updated_at DESC`).all() as Array<PaymentRow&{order_reference:string;customer_label:string;customer_email:string}>).map(async r=>await this.mapManagementPayment(r)));}
 async getProofForReview(proofId:string){const row=await this.db.prepare("SELECT id,payment_id,storage_key,media_type,byte_size,uploaded_at FROM local_simulation_payment_proofs WHERE id=?").get(proofId) as ProofRow|undefined;if(!row)return null;const proof:SimulationPaymentProof={id:row.id,mediaType:row.media_type,byteSize:row.byte_size,uploadedAt:row.uploaded_at};return {proof,storageKey:row.storage_key,paymentId:row.payment_id};}
 async reviewPayment(input:{reviewerIdentityId:string;paymentId:string;expectedVersion:number;decision:SimulationReviewDecision;reason:string}):Promise<SimulationManagementPayment>{
  return await this.db.transaction(async () => {
     const payment=await this.db.prepare("SELECT * FROM local_simulation_eft_payments WHERE id=?").get(input.paymentId) as PaymentRow|undefined;
     if(!payment)throw new SimulationPaymentNotFound();
     if(payment.identity_id===input.reviewerIdentityId)throw new SimulationSelfReviewDenied();
     if(payment.version!==input.expectedVersion)throw new SimulationPaymentConflict("This payment changed since you opened it. Refresh and review the latest proof.");
     if(payment.status!=="proof_submitted")throw new SimulationPaymentConflict("Only payments with submitted proof can be reviewed.");
     const proof=await this.db.prepare("SELECT id FROM local_simulation_payment_proofs WHERE payment_id=? ORDER BY uploaded_at DESC,rowid DESC LIMIT 1").get(payment.id) as {id:string}|undefined;
     if(!proof)throw new SimulationPaymentConflict("No proof is attached to this payment.");
     const now=new Date().toISOString(),reviewId=randomUUID();
     await this.db.prepare("INSERT INTO local_simulation_payment_reviews(id,payment_id,proof_id,reviewer_identity_id,decision,reason,decided_at) VALUES(?,?,?,?,?,?,?)").run(reviewId,payment.id,proof.id,input.reviewerIdentityId,input.decision,input.reason,now);
     await this.db.prepare("UPDATE local_simulation_eft_payments SET status=?,version=version+1,updated_at=? WHERE id=?").run(input.decision,now,payment.id);
     if(input.decision==="verified"){const delivery=await this.db.prepare("SELECT * FROM local_simulation_deliveries WHERE order_id=?").get(payment.order_id) as DeliveryRow|undefined;if(delivery&&delivery.status==="awaiting_payment"){await this.db.prepare("UPDATE local_simulation_deliveries SET status='preparing',version=version+1,updated_at=? WHERE id=?").run(now,delivery.id);await this.db.prepare("INSERT INTO local_simulation_delivery_events(id,delivery_id,from_status,to_status,actor_identity_id,note,occurred_at) VALUES(?,?,'awaiting_payment','preparing',?,?,?)").run(randomUUID(),delivery.id,input.reviewerIdentityId,"Payment verified. Order is being prepared.",now);}}
     await this.audit(input.reviewerIdentityId,payment.identity_id,payment.branch_id,"simulation.payment_reviewed",now,{paymentId:payment.id,proofId:proof.id,reviewId,reference:payment.payment_reference,decision:input.decision,synthetic:true});
     const updated=await this.db.prepare(`${this.managementPaymentQuery} WHERE p.id=?`).get(payment.id) as PaymentRow&{order_reference:string;customer_label:string;customer_email:string};

     return await this.mapManagementPayment(updated);
     });
 }
 async listManagementDeliveries():Promise<SimulationManagementDelivery[]>{return await Promise.all((await this.db.prepare(`${this.managementDeliveryQuery} ORDER BY CASE d.status WHEN 'preparing' THEN 0 WHEN 'dispatched' THEN 1 WHEN 'out_for_delivery' THEN 2 WHEN 'ready_for_collection' THEN 3 WHEN 'delivery_failed' THEN 4 WHEN 'awaiting_payment' THEN 5 ELSE 6 END,d.updated_at DESC`).all() as Array<DeliveryRow&{order_reference:string;customer_label:string;customer_email:string}>).map(async r=>await this.mapManagementDelivery(r)));}
 async advanceDelivery(input:{actorIdentityId:string;deliveryId:string;expectedVersion:number;toStatus:SimulationDeliveryStatus;note:string}):Promise<SimulationManagementDelivery>{
  return await this.db.transaction(async () => {
     const delivery=await this.db.prepare("SELECT * FROM local_simulation_deliveries WHERE id=?").get(input.deliveryId) as DeliveryRow|undefined;
     if(!delivery)throw new SimulationDeliveryNotFound();
     if(delivery.identity_id===input.actorIdentityId)throw new SimulationSelfDeliveryDenied();
     if(delivery.version!==input.expectedVersion)throw new SimulationDeliveryConflict("This delivery changed since you opened it. Refresh and try again.");
     if(!nextDeliveryStatuses(delivery.method,delivery.status).includes(input.toStatus))throw new SimulationDeliveryConflict(`A ${delivery.method} order cannot move from "${DELIVERY_STATUS_LABEL[delivery.status]}" to "${DELIVERY_STATUS_LABEL[input.toStatus]}".`);
     const now=new Date().toISOString(),order=await this.db.prepare("SELECT reference FROM local_simulation_orders WHERE id=?").get(delivery.order_id) as {reference:string};
     await this.db.prepare("UPDATE local_simulation_deliveries SET status=?,version=version+1,updated_at=? WHERE id=?").run(input.toStatus,now,delivery.id);
     await this.db.prepare("INSERT INTO local_simulation_delivery_events(id,delivery_id,from_status,to_status,actor_identity_id,note,occurred_at) VALUES(?,?,?,?,?,?,?)").run(randomUUID(),delivery.id,delivery.status,input.toStatus,input.actorIdentityId,input.note,now);
     await this.audit(input.actorIdentityId,delivery.identity_id,delivery.branch_id,"simulation.delivery_advanced",now,{deliveryId:delivery.id,reference:order.reference,from:delivery.status,to:input.toStatus,method:delivery.method,synthetic:true});
     const updated=await this.db.prepare(`${this.managementDeliveryQuery} WHERE d.id=?`).get(delivery.id) as DeliveryRow&{order_reference:string;customer_label:string;customer_email:string};

     return await this.mapManagementDelivery(updated);
     });
 }
}
