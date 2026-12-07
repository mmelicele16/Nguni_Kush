import { NextResponse } from "next/server";
import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getRequestPrincipal } from "@/features/identity/server/local-auth";
import { HeroCarouselReferenceError } from "@/data/sqlite/sqlite-hero-carousel-data-source";
import { getHeroCarouselDataSource } from "@/server/hero-carousel";

export async function POST(request:Request,{params}:{params:Promise<{slideId:string}>}){
  const denied=await authorizeManagementApi(request);if(denied)return denied;
  try{const principal=await getRequestPrincipal(request);if(!principal)return NextResponse.json({message:"Sign in is required."},{status:401});const{slideId}=await params;const slide=await getHeroCarouselDataSource().submitForReview(slideId,principal.identityId);return slide?NextResponse.json({slide,message:"Slide submitted for internal review."},{headers:{"Cache-Control":"private, no-store"}}):NextResponse.json({message:"Slide cannot be submitted in its current state."},{status:409});}
  catch(error){if(error instanceof HeroCarouselReferenceError)return NextResponse.json({message:error.message},{status:400});return NextResponse.json({message:"Could not submit the slide."},{status:500});}
}
