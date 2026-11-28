import type { ComplianceRecordInput } from "./models";
export interface ValidationError { field: string; message: string }
export type Validation<T> = { value: T; errors: [] } | { value?: undefined; errors: ValidationError[] };
const fields = ["scope","branchId","categoryId","title","requirementDescription","responsibleStaffId","issuingAuthority","referenceIdentifier","issueDate","expiryDate","reviewDate","internalNotes"] as const;
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
function text(o: Record<string,unknown>, field: string, errors: ValidationError[], required = false, max = 4000): string | null | undefined {
  if (!Object.hasOwn(o,field)) { if(required) errors.push({field,message:"This field is required."}); return undefined; }
  const v=o[field]; if(v===null) { if(["branchId","categoryId","responsibleStaffId"].includes(field)) return null; errors.push({field,message:"Null is not permitted; use an empty string when unset."}); return undefined; }
  if(typeof v!=="string") { errors.push({field,message:"Enter text or the documented null value."}); return undefined; }
  if(v.length>max) errors.push({field,message:`Use ${max} characters or fewer.`});
  return v;
}
export function validateComplianceRecord(input: unknown): Validation<ComplianceRecordInput> {
  if(!isObject(input)) return {errors:[{field:"form",message:"Submit a JSON object."}]};
  const errors:ValidationError[]=[];
  for(const key of Object.keys(input)) if(!(fields as readonly string[]).includes(key)) errors.push({field:key,message:"Unexpected field."});
  const scope=text(input,"scope",errors,true,20); const branchId=text(input,"branchId",errors,true,100); const categoryId=text(input,"categoryId",errors,true,100);
  const title=text(input,"title",errors,true,180); const requirementDescription=text(input,"requirementDescription",errors,true,4000);
  const responsibleStaffId=text(input,"responsibleStaffId",errors,true,100); const issuingAuthority=text(input,"issuingAuthority",errors,true,180);
  const referenceIdentifier=text(input,"referenceIdentifier",errors,true,180); const issueDate=text(input,"issueDate",errors,true,10);
  const expiryDate=text(input,"expiryDate",errors,true,10); const reviewDate=text(input,"reviewDate",errors,true,10); const internalNotes=text(input,"internalNotes",errors,true,4000);
  if(scope!=="organization"&&scope!=="branch") errors.push({field:"scope",message:"Choose organisation or branch scope."});
  if(scope==="organization"&&branchId!==null) errors.push({field:"branchId",message:"Organisation records cannot have a branch."});
  if(scope==="branch"&&(typeof branchId!=="string"||!branchId.trim())) errors.push({field:"branchId",message:"Choose a branch for this record."});
  if(categoryId==="")errors.push({field:"categoryId",message:"Use null when no category is selected."});
  if(responsibleStaffId==="")errors.push({field:"responsibleStaffId",message:"Use null when no staff member is selected."});
  for(const [field,value] of [["issueDate",issueDate],["expiryDate",expiryDate],["reviewDate",reviewDate]] as const) if(value!==undefined&&value!==null&&value!==""){const date=/^\d{4}-\d{2}-\d{2}$/.test(value)?new Date(`${value}T00:00:00.000Z`):new Date(Number.NaN);const valid=!Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value;if(!valid)errors.push({field,message:"Use a valid YYYY-MM-DD date or leave blank."});}
  if(typeof title==="string"&&!title.trim()) errors.push({field:"title",message:"Enter a record title."});
  if(errors.length||scope===undefined||typeof title!=="string") return {errors};
  return {errors:[],value:{scope:scope as ComplianceRecordInput["scope"],branchId:branchId as string|null,categoryId:categoryId as string|null,title,requirementDescription:(requirementDescription??"") as string,responsibleStaffId:responsibleStaffId as string|null,issuingAuthority:(issuingAuthority??"") as string,referenceIdentifier:(referenceIdentifier??"") as string,issueDate:(issueDate??"") as string,expiryDate:(expiryDate??"") as string,reviewDate:(reviewDate??"") as string,internalNotes:(internalNotes??"") as string}};
}
export function validateTextAction(input: unknown, allowed: readonly string[]): Record<string,unknown> | null {
  if(!isObject(input)||Object.keys(input).some(k=>!allowed.includes(k))) return null;
  return input;
}
