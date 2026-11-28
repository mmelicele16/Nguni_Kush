import { describe,expect,it } from "vitest";
import { validateComplianceRecord } from "./validation";
import { inspectComplianceEvidence } from "./evidence-validation";
import { isSafeComplianceKey } from "@/data/sqlite/local-compliance-file-storage";

const valid={scope:"branch",branchId:"development-branch-01",categoryId:null,title:"Client-supplied requirement",requirementDescription:"",responsibleStaffId:null,issuingAuthority:"",referenceIdentifier:"",issueDate:"",expiryDate:"",reviewDate:"",internalNotes:""};
describe("strict local compliance input contracts",()=>{
 it("accepts explicit unset values and optional empty text",()=>{expect(validateComplianceRecord(valid).value).toEqual(valid);});
 it.each([null,[],{},1,false])("rejects malformed top-level value %j",value=>{expect(validateComplianceRecord(value).value).toBeUndefined();});
 it("rejects missing, unexpected and malformed field values",()=>{
  const missing={...valid};delete (missing as Partial<typeof valid>).title;expect(validateComplianceRecord(missing).errors.some(e=>e.field==="title")).toBe(true);
  expect(validateComplianceRecord({...valid,other:"x"}).errors.some(e=>e.field==="other")).toBe(true);
  for(const value of [{},[],3,false]) expect(validateComplianceRecord({...valid,issuingAuthority:value}).value).toBeUndefined();
  expect(validateComplianceRecord({...valid,categoryId:""}).value).toBeUndefined();
  expect(validateComplianceRecord({...valid,scope:"organization",branchId:"development-branch-01"}).value).toBeUndefined();
  expect(validateComplianceRecord({...valid,expiryDate:"2026-13-40"}).value).toBeUndefined();
 });
});
describe("compliance evidence verification",()=>{
 it("accepts a PDF signature with an end marker and rejects spoofed/truncated files",()=>{
  expect(inspectComplianceEvidence(new TextEncoder().encode("%PDF-1.7\nsynthetic test document\n%%EOF"))).toEqual({mime:"application/pdf",extension:"pdf"});
  expect(()=>inspectComplianceEvidence(new TextEncoder().encode("not really a pdf"))).toThrow();
  expect(()=>inspectComplianceEvidence(new TextEncoder().encode("%PDF-1.7\nno end marker"))).toThrow("end marker");
 });
 it("rejects empty and oversized input and unsafe storage references",()=>{
  expect(()=>inspectComplianceEvidence(new Uint8Array())).toThrow("non-empty");
  expect(()=>inspectComplianceEvidence(new Uint8Array(15*1024*1024+1))).toThrow("15 MiB");
  expect(isSafeComplianceKey("../secret.pdf")).toBe(false);
  expect(isSafeComplianceKey("00000000-0000-4000-8000-000000000000.pdf")).toBe(true);
 });
});
