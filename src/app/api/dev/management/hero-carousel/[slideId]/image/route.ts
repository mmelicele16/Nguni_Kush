import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getHeroCarouselDataSource } from "@/server/hero-carousel";
import { getDevelopmentMediaFile } from "@/server/content-media";

export async function GET(request:Request,{params}:{params:Promise<{slideId:string}>}){
  const denied=await authorizeManagementApi(request);if(denied)return denied;
  try{const{slideId}=await params;const slide=await getHeroCarouselDataSource().get(slideId);if(!slide)return new Response("Not found",{status:404});const{media,bytes}=await getDevelopmentMediaFile(slide.mediaId);if(!media||media.scope!=="organization"||media.branchId!==null||media.reviewStatus==="archived"||!bytes)return new Response("Image unavailable",{status:404});return new Response(new Uint8Array(bytes),{headers:{"Content-Type":media.mimeType,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});}catch{return new Response("Image unavailable",{status:404});}
}
