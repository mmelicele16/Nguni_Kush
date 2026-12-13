import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { can,hasHeadOfficeScope } from "@/features/identity/domain/permissions";
import { getRequestPrincipal,isLocalAuthAvailable } from "@/features/identity/server/local-auth";
import { getDevelopmentMediaFile,isDevelopmentManagementAvailable } from "@/server/content-media";
type Context={params:Promise<{mediaId:string}>};
export async function GET(request:Request,{params}:Context){
 if(!isLocalAuthAvailable()||!isDevelopmentManagementAvailable())return new Response("Not found",{status:404});const principal=await getRequestPrincipal(request);if(!principal)return new Response("Sign in required",{status:401});if(!can(principal,"media.read")||!can(principal,"product-information.read"))return new Response("Forbidden",{status:403});const {mediaId}=await params;const branchId=new URL(request.url).searchParams.get("branchId");
 if(branchId){if(!principal.branchIds.includes(branchId)&&!hasHeadOfficeScope(principal))return new Response("Not found",{status:404});const relation=await getDevelopmentDatabase().prepare("SELECT 1 FROM product_information_media pm JOIN product_information_branch_associations a ON a.record_id=pm.record_id WHERE pm.media_id=? AND a.branch_id=?").get(mediaId,branchId);if(!relation)return new Response("Not found",{status:404});}
 else if(!hasHeadOfficeScope(principal))return new Response("Not found",{status:404});
 try{const {media,bytes}=await getDevelopmentMediaFile(mediaId);if(!media||media.scope!=="organization"||media.reviewStatus!=="approved_internal"||media.archivedAt||!bytes)return new Response("Not found",{status:404});return new Response(new Uint8Array(bytes),{headers:{"Content-Type":media.mimeType,"Content-Length":String(bytes.byteLength),"Content-Disposition":`inline; filename="nguni-reference.${media.mimeType==="image/jpeg"?"jpg":media.mimeType.slice(6)}"`,"X-Content-Type-Options":"nosniff","Cache-Control":"private, no-store","Content-Security-Policy":"default-src 'none'; sandbox"}});}catch{return new Response("Media unavailable",{status:404});}
}
