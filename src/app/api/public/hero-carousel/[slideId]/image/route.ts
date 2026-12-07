import { getHeroCarouselDataSource } from "@/server/hero-carousel";
import { getDevelopmentMediaFile } from "@/server/content-media";

export async function GET(_request:Request,{params}:{params:Promise<{slideId:string}>}){
  try{const{slideId}=await params;const slides=await getHeroCarouselDataSource().listPublic();const slide=slides.find((item)=>item.id===slideId);if(!slide)return new Response("Not found",{status:404,headers:{"Cache-Control":"no-store"}});const{media,bytes}=await getDevelopmentMediaFile(slide.mediaId);if(!media||media.scope!=="organization"||media.branchId!==null||media.reviewStatus!=="approved_internal"||media.archivedAt||!bytes)return new Response("Not found",{status:404,headers:{"Cache-Control":"no-store"}});return new Response(new Uint8Array(bytes),{headers:{"Content-Type":media.mimeType,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});}catch{return new Response("Not found",{status:404,headers:{"Cache-Control":"no-store"}});}
}
