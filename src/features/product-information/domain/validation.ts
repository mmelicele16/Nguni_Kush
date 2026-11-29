import type { ProductInformationAttributeType, ProductInformationInput, ProductInformationResult } from "./models";
type Obj = Record<string, unknown>;
const obj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);
const text = (x: unknown, field: string, max: number, required = false, issues: {field:string;message:string}[]) => {
  if (typeof x !== "string") { issues.push({field,message:`${field} must be text.`}); return ""; }
  const value=x.trim(); if(value.length>max || (required && !value)){issues.push({field,message:`${field} is required and must be at most ${max} characters.`});} return value;
};
function exact(value: Obj, allowed: string[], issues: {field:string;message:string}[]) { for(const key of Object.keys(value)) if(!allowed.includes(key)) issues.push({field:key,message:"Unexpected field."}); }
export function validateProductInformationInput(value: unknown, attributes: readonly {id:string;valueType:ProductInformationAttributeType;required:boolean;options:readonly string[];archived:boolean}[]): ProductInformationResult<ProductInformationInput> {
  const issues: {field:string;message:string}[]=[]; if(!obj(value)) return {issues:[{field:"body",message:"Expected an object."}]};
  const fields=["internalIdentifier","referenceCode","displayName","description","categoryId","tags","internalNotes","attributes"];
  exact(value,fields,issues); for(const field of fields) if(!Object.hasOwn(value,field)) issues.push({field,message:"Field is required."});
  const internalIdentifier=text(value.internalIdentifier,"internalIdentifier",80,true,issues), referenceCode=text(value.referenceCode,"referenceCode",80,false,issues), displayName=text(value.displayName,"displayName",160,true,issues), description=text(value.description,"description",4000,false,issues), internalNotes=text(value.internalNotes,"internalNotes",4000,false,issues);
  let categoryId:string|null=null; if(value.categoryId===null) categoryId=null; else if(typeof value.categoryId==="string"&&value.categoryId.trim()) categoryId=value.categoryId.trim(); else issues.push({field:"categoryId",message:"Choose a category or null."});
  let tags:string[]=[]; if(Array.isArray(value.tags)&&value.tags.length<=30&&value.tags.every(v=>typeof v==="string"&&v.trim().length>0&&v.trim().length<=40)){tags=[...new Set(value.tags.map(v=>(v as string).trim()))];}else issues.push({field:"tags",message:"Tags must be up to 30 non-empty text values of at most 40 characters."});
  const attrValues:Record<string,unknown>={}; if(!obj(value.attributes)) issues.push({field:"attributes",message:"Attributes must be an object keyed by definition id."}); else {
    for(const key of Object.keys(value.attributes)) if(!attributes.some(a=>a.id===key&&!a.archived)) issues.push({field:`attributes.${key}`,message:"Unknown or archived attribute."});
    for(const def of attributes.filter(a=>!a.archived)) { const v=value.attributes[def.id]; if(v===undefined||v===""){if(def.required)issues.push({field:`attributes.${def.id}`,message:"This attribute is required."});continue;}
      const valid=def.valueType==="text"?typeof v==="string"&&v.length<=500:def.valueType==="number"?typeof v==="number"&&Number.isFinite(v):def.valueType==="boolean"?typeof v==="boolean":typeof v==="string"&&def.options.includes(v);
      if(!valid)issues.push({field:`attributes.${def.id}`,message:`Value does not match the ${def.valueType} definition.`});else attrValues[def.id]=v;
    }
  }
  if(issues.length) return {issues}; return {value:{internalIdentifier,referenceCode,displayName,description,categoryId,tags,internalNotes,attributes:attrValues},issues};
}
export function validateProductCategory(value:unknown):ProductInformationResult<{id:string|null;name:string;description:string;parentId:string|null}>{
  const issues:{field:string;message:string}[]=[];if(!obj(value))return{issues:[{field:"body",message:"Expected an object."}]};exact(value,["id","name","description","parentId"],issues);
  const id=value.id===null?null:typeof value.id==="string"&&value.id.trim()?value.id.trim():undefined;if(id===undefined)issues.push({field:"id",message:"id must be a non-empty string or null."});
  const name=text(value.name,"name",80,true,issues),description=text(value.description,"description",500,false,issues);const parentId=value.parentId===null?null:typeof value.parentId==="string"&&value.parentId.trim()?value.parentId.trim():undefined;if(parentId===undefined)issues.push({field:"parentId",message:"parentId must be a non-empty string or null."});
  return issues.length?{issues}:{value:{id:id??null,name,description,parentId:parentId??null},issues};
}
export function validateProductAttribute(value:unknown):ProductInformationResult<{id:string|null;name:string;description:string;valueType:ProductInformationAttributeType;required:boolean;options:string[]}>{
  const issues:{field:string;message:string}[]=[];if(!obj(value))return{issues:[{field:"body",message:"Expected an object."}]};exact(value,["id","name","description","valueType","required","options"],issues);
  const id=value.id===null?null:typeof value.id==="string"&&value.id.trim()?value.id.trim():undefined;if(id===undefined)issues.push({field:"id",message:"id must be a non-empty string or null."});const name=text(value.name,"name",80,true,issues),description=text(value.description,"description",500,false,issues);
  const valueType=["text","number","boolean","options"].includes(String(value.valueType))?value.valueType as ProductInformationAttributeType:"text";if(!["text","number","boolean","options"].includes(String(value.valueType)))issues.push({field:"valueType",message:"Choose text, number, boolean or options."});if(typeof value.required!=="boolean")issues.push({field:"required",message:"required must be boolean."});
  const options=Array.isArray(value.options)&&value.options.length<=50&&value.options.every(v=>typeof v==="string"&&v.trim()&&v.length<=80)?value.options.map(v=>(v as string).trim()):[];if(!Array.isArray(value.options)||options.length!==value.options.length||options.length>50)issues.push({field:"options",message:"Options must be up to 50 text values."});if(valueType==="options"&&!options.length)issues.push({field:"options",message:"Controlled-option attributes require at least one option."});if(valueType!=="options"&&options.length)issues.push({field:"options",message:"Only controlled-option attributes accept options."});
  return issues.length?{issues}:{value:{id:id??null,name,description,valueType,required:value.required as boolean,options},issues};
}
export function validateRecordAction(value:unknown):ProductInformationResult<{action:string;version:number;reviewerId:string|null;note:string;branchIds:string[];mediaIds:string[];primaryMediaId:string|null}>{
  const issues:{field:string;message:string}[]=[];if(!obj(value))return{issues:[{field:"body",message:"Expected an object."}]};exact(value,["action","version","reviewerId","note","branchIds","mediaIds","primaryMediaId"],issues);
  const actions=["submit","assign-reviewer","request-changes","accept-internally","reject","archive","restore","duplicate","associate-branches","associate-media"];
  if(typeof value.action!=="string"||!actions.includes(value.action))issues.push({field:"action",message:"Unknown operation."});if(!Number.isInteger(value.version)||Number(value.version)<1)issues.push({field:"version",message:"Expected a positive record version."});
  const reviewerId=value.reviewerId===undefined||value.reviewerId===null?null:typeof value.reviewerId==="string"&&value.reviewerId.trim()?value.reviewerId.trim():undefined;if(reviewerId===undefined)issues.push({field:"reviewerId",message:"reviewerId must be a string or null."});
  const note=text(value.note===undefined?"":value.note,"note",1000,false,issues);
  const list=(key:string)=>{const x=value[key]===undefined?[]:value[key];if(!Array.isArray(x)||x.length>100||!x.every(v=>typeof v==="string"&&v.length>0&&v.length<=100)||new Set(x).size!==x.length){issues.push({field:key,message:`${key} must be a unique list of identifiers.`});return [];}return x as string[];};const branchIds=list("branchIds"),mediaIds=list("mediaIds");
  const primaryMediaId=value.primaryMediaId===undefined||value.primaryMediaId===null?null:typeof value.primaryMediaId==="string"&&value.primaryMediaId?value.primaryMediaId:undefined;if(primaryMediaId===undefined)issues.push({field:"primaryMediaId",message:"primaryMediaId must be a string or null."});
  return issues.length?{issues}:{value:{action:String(value.action),version:Number(value.version),reviewerId:reviewerId??null,note,branchIds,mediaIds,primaryMediaId:primaryMediaId??null},issues};
}
