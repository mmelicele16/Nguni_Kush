import { inspectImage } from "@/features/content-media/domain/image-validation";
export const MAX_COMPLIANCE_EVIDENCE_BYTES=15*1024*1024;
export function inspectComplianceEvidence(bytes:Uint8Array):{mime:string;extension:"pdf"|"jpg"|"png"|"webp"}{
 if(bytes.byteLength===0)throw new Error("Choose a non-empty evidence file.");
 if(bytes.byteLength>MAX_COMPLIANCE_EVIDENCE_BYTES)throw new Error("The evidence file must be 15 MiB or smaller.");
 if(bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70&&bytes[4]===45){const tail=new TextDecoder().decode(bytes.subarray(Math.max(0,bytes.length-2048)));if(!tail.includes("%%EOF"))throw new Error("The PDF end marker is missing or the file is truncated.");return{mime:"application/pdf",extension:"pdf"};}
 const image=inspectImage(bytes);return{mime:image.mimeType,extension:image.extension};
}
