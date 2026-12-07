import { NextResponse } from "next/server";
import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getRequestPrincipal } from "@/features/identity/server/local-auth";
import { getHeroCarouselDataSource } from "@/server/hero-carousel";
import { HeroCarouselReferenceError } from "@/data/sqlite/sqlite-hero-carousel-data-source";

export async function POST(request:Request,{params}:{params:Promise<{slideId:string}>}){
  const denied=await authorizeManagementApi(request);if(denied)return denied;
  let body:unknown;try{body=await request.json();}catch{return NextResponse.json({message:"Submit a publication action."},{status:400});}
  if(typeof body!=="object"||body===null||Array.isArray(body)||Object.keys(body).length!==1||!Object.hasOwn(body,"published")||typeof (body as Record<string,unknown>).published!=="boolean")return NextResponse.json({message:"Publication state must be true or false."},{status:400});
  try{const principal=await getRequestPrincipal(request);if(!principal)return NextResponse.json({message:"Sign in is required."},{status:401});const{slideId}=await params;const source=getHeroCarouselDataSource();const slide=(body as {published:boolean}).published?await source.publish(slideId,principal.identityId):await source.unpublish(slideId,principal.identityId);return slide?NextResponse.json({slide,message:(body as {published:boolean}).published?"Slide authorized for informational public display.":"Slide removed from public display."},{headers:{"Cache-Control":"private, no-store"}}):NextResponse.json({message:"Slide cannot be published in its current state."},{status:409});}
  catch(error){if(error instanceof HeroCarouselReferenceError)return NextResponse.json({message:error.message},{status:403});return NextResponse.json({message:"Could not update publication state."},{status:500});}
}
