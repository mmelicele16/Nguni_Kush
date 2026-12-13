import { ProductInformationConflict, ProductInformationReferenceError, ProductInformationWorkflowError, getProductInformationDataSource, isProductInformationAvailable } from "@/server/product-information";
import { getLocalActorLabel, getRequestPrincipal, isLocalAuthAvailable, validateCsrf } from "@/features/identity/server/local-auth";
import { can, hasHeadOfficeScope } from "@/features/identity/domain/permissions";
import { validateProductAttribute, validateProductCategory, validateProductInformationInput, validateRecordAction } from "@/features/product-information/domain/validation";
const unavailable=()=>Response.json({message:"Local product-information endpoints are unavailable."},{status:404,headers:{"Cache-Control":"no-store"}});
const issue=(message:string,field="body")=>Response.json({message,issues:[{field,message}]},{status:400,headers:{"Cache-Control":"no-store"}});
const isObject=(x:unknown):x is Record<string,unknown>=>typeof x==="object"&&x!==null&&!Array.isArray(x);
function allowedKeys(body:Record<string,unknown>,allowed:string[]){return Object.keys(body).every(k=>allowed.includes(k));}
export async function GET(request:Request){
  if(!isLocalAuthAvailable()||!isProductInformationAvailable())return unavailable();const principal=await getRequestPrincipal(request);if(!principal)return Response.json({message:"Sign in is required."},{status:401});
  const url=new URL(request.url),branchId=url.searchParams.get("branchId");
  if(!can(principal,"product-information.read"))return Response.json({message:"You do not have permission for this action."},{status:403});
  if(branchId){if(!hasHeadOfficeScope(principal)&&!principal.branchIds.includes(branchId))return Response.json({message:"This branch is outside your assigned access."},{status:404});}
  else if(!hasHeadOfficeScope(principal))return Response.json({message:"Head-office scope is required."},{status:404});
  const data=getProductInformationDataSource();
  const scoped=(records:import("@/features/product-information/domain/models").ProductInformationRecord[])=>records.map(record=>({...record,branchAssociations:branchId?record.branchAssociations.filter(b=>b.id===branchId):record.branchAssociations,media:can(principal,"media.read")?record.media:[]}));
  if(branchId){const records=scoped(await data.listBranchRecords(branchId));const usedAttributes=new Set(records.flatMap(record=>Object.keys(record.attributes)));const attributes=(await data.listAttributes(false)).filter(attribute=>usedAttributes.has(attribute.id));return Response.json({records,attributes},{headers:{"Cache-Control":"private, no-store"}});}
  const id=url.searchParams.get("id");
  const sortParam=url.searchParams.get("sort");const sort:"updated"|"name"|"identifier"=sortParam==="name"||sortParam==="identifier"?sortParam:"updated";
  const records=await data.list({search:url.searchParams.get("search")??"",categoryId:url.searchParams.get("categoryId")??"",status:url.searchParams.get("status")??"",sort,includeArchived:url.searchParams.get("includeArchived")==="true"});const record=id?await data.get(id):null;
  return Response.json({records:scoped(records),record:record?scoped([record])[0]:null,categories:await data.listCategories(true),attributes:await data.listAttributes(true),media:can(principal,"media.read")?await data.listAssignableMedia():[],branches:can(principal,"branch.read")?await data.listBranches():[],reviewers:can(principal,"product-information.manage")?await data.listReviewers():[]},{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(request:Request){
  if(!isLocalAuthAvailable()||!isProductInformationAvailable())return unavailable();if(!await validateCsrf(request))return Response.json({message:"The local security token is missing or invalid. Refresh and retry."},{status:403});
  const principal=await getRequestPrincipal(request);if(!principal)return Response.json({message:"Sign in is required."},{status:401});let body:unknown;try{body=await request.json();}catch{return issue("Request body must be valid JSON.");}if(!isObject(body)||typeof body.action!=="string")return issue("Expected an action object.");
  const action=body.action;const source=getProductInformationDataSource();const adminActions=["create","update","save-category","category-archive","save-attribute","attribute-archive","record-action"];
  if(!adminActions.includes(action))return issue("Unknown operation.","action");
  const permission=action==="record-action"&&isObject(body.operation)&&["request-changes","accept-internally","reject","assign-reviewer"].includes(String(body.operation.action))?"product-information.review":"product-information.manage";
  if(!can(principal,permission))return Response.json({message:"You do not have permission for this action."},{status:403});if(!hasHeadOfficeScope(principal))return Response.json({message:"Head-office scope is required."},{status:404});
  const actor=principal.identityId,label=await getLocalActorLabel(request);
  try{
    if(action==="create"||action==="update"){
      const keys=action==="create"?["action","record"]:["action","id","version","record"];
      if(!allowedKeys(body,keys))return issue("Unexpected request field.");if(action==="update"&&(typeof body.id!=="string"||!Number.isInteger(body.version)))return issue("id and version are required.");
      const validated=validateProductInformationInput(body.record,await source.listAttributes(true));if(!validated.value)return Response.json({message:"Check the product information fields.",issues:validated.issues},{status:400});
      return Response.json({record:await source.saveRecord(action==="update"?body.id as string:null,action==="update"?body.version as number:null,validated.value,actor,label)},{status:action==="create"?201:200,headers:{"Cache-Control":"private, no-store"}});
    }
    if(action==="save-category"){
      if(!allowedKeys(body,["action","category"]))return issue("Unexpected request field.");const v=validateProductCategory(body.category);if(!v.value)return Response.json({message:"Check the category fields.",issues:v.issues},{status:400});return Response.json({categories:await source.saveCategory(v.value,actor)});
    }
    if(action==="category-archive"){
      if(!allowedKeys(body,["action","id","archived"])||typeof body.id!=="string"||typeof body.archived!=="boolean")return issue("Category id and archived boolean are required.");return Response.json({categories:await source.setCategoryArchived(body.id,body.archived,actor)});
    }
    if(action==="save-attribute"){
      if(!allowedKeys(body,["action","attribute"]))return issue("Unexpected request field.");const v=validateProductAttribute(body.attribute);if(!v.value)return Response.json({message:"Check the attribute fields.",issues:v.issues},{status:400});return Response.json({attributes:await source.saveAttribute(v.value,actor)});
    }
    if(action==="attribute-archive"){
      if(!allowedKeys(body,["action","id","archived"])||typeof body.id!=="string"||typeof body.archived!=="boolean")return issue("Attribute id and archived boolean are required.");await source.archiveAttribute(body.id,body.archived,actor);return Response.json({attributes:await source.listAttributes(true)});
    }
    if(!allowedKeys(body,["action","id","operation"])||typeof body.id!=="string")return issue("Record id and operation are required.");const op=validateRecordAction(body.operation);if(!op.value)return Response.json({message:"Check the product information action.",issues:op.issues},{status:400});
    const result=await source.action(body.id,op.value.action,op.value.version,actor,label,op.value);
    return Response.json({record:result},{headers:{"Cache-Control":"private, no-store"}});
  }catch(error){if(error instanceof ProductInformationConflict)return Response.json({message:error.message},{status:409});if(error instanceof ProductInformationReferenceError)return Response.json({message:error.message},{status:400});if(error instanceof ProductInformationWorkflowError)return Response.json({message:error.message},{status:409});if(error instanceof Error&&error.message.includes("UNIQUE constraint failed"))return issue("An identifier, category name or attribute name is already in use.","identifier");return Response.json({message:"Could not save product information."},{status:500});}
}
