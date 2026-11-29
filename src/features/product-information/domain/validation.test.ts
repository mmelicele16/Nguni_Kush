import { describe,expect,it } from "vitest";
import { validateProductAttribute,validateProductCategory,validateProductInformationInput,validateRecordAction } from "./validation";

const defs=[{id:"attr-text",valueType:"text" as const,required:true,options:[],archived:false},{id:"attr-options",valueType:"options" as const,required:false,options:["one","two"],archived:false}];
const valid={internalIdentifier:"DEV-001",referenceCode:"",displayName:"Neutral internal example",description:"Synthetic text for tests.",categoryId:"category-one",tags:["sample"],internalNotes:"",attributes:{"attr-text":"example","attr-options":"one"}};
describe("product information strict validation",()=>{
 it("accepts configured typed attributes and the explicit null/empty representations",()=>{expect(validateProductInformationInput(valid,defs).value).toMatchObject({internalIdentifier:"DEV-001",categoryId:"category-one",attributes:{"attr-text":"example"}});});
 it.each([null,{},[],5,false])("rejects malformed text values (%s)",value=>{expect(validateProductInformationInput({...valid,description:value},defs).value).toBeUndefined();});
 it("rejects missing fields, invalid option values, non-finite numbers and unknown attributes",()=>{
  const missing=Object.fromEntries(Object.entries(valid).filter(([key])=>key!=="description"));expect(validateProductInformationInput(missing,defs).issues.some(x=>x.field==="description")).toBe(true);
  expect(validateProductInformationInput({...valid,attributes:{"attr-text":"ok","attr-options":"other"}},defs).value).toBeUndefined();
  expect(validateProductInformationInput({...valid,attributes:{"attr-text":"ok","new-field":"x"}},defs).value).toBeUndefined();
 });
 it("requires explicit valid parent and blocks malformed category and attribute definitions",()=>{
  expect(validateProductCategory({id:null,name:"Neutral",description:"",parentId:null}).value?.parentId).toBeNull();
  expect(validateProductCategory({id:null,name:4,description:"",parentId:null}).value).toBeUndefined();
  expect(validateProductAttribute({id:null,name:"Size",description:"",valueType:"options",required:true,options:["small","large"]}).value?.options).toEqual(["small","large"]);
  expect(validateProductAttribute({id:null,name:"Size",description:"",valueType:"options",required:true,options:[]}).value).toBeUndefined();
 });
 it("rejects malformed and unexpected workflow action values",()=>{
  expect(validateRecordAction({action:"submit",version:1,reviewerId:null,note:"",branchIds:[],mediaIds:[],primaryMediaId:null}).value?.version).toBe(1);
  expect(validateRecordAction({action:"accept-internally",version:"1",reviewerId:null,note:"ok",branchIds:[],mediaIds:[],primaryMediaId:null}).value).toBeUndefined();
  expect(validateRecordAction({action:"submit",version:1,unexpected:true}).value).toBeUndefined();
 });
});
