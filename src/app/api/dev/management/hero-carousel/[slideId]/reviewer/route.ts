import { NextResponse } from "next/server";
import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getRequestPrincipal } from "@/features/identity/server/local-auth";
import { validateHeroCarouselReviewer } from "@/features/hero-carousel/domain/validation";
import { HeroCarouselReferenceError } from "@/data/sqlite/sqlite-hero-carousel-data-source";
import { getHeroCarouselDataSource } from "@/server/hero-carousel";

export async function POST(request:Request,{params}:{params:Promise<{slideId:string}>}){
  const denied=await authorizeManagementApi(request);if(denied)return denied;
  let body:unknown;try{body=await request.json();}catch{return NextResponse.json({message:"Submit valid reviewer details."},{status:400});}
  const parsed=validateHeroCarouselReviewer(body);if(!parsed.value)return NextResponse.json({message:"Reviewer selection is invalid.",issues:parsed.issues},{status:400});
  try{const principal=await getRequestPrincipal(request);if(!principal)return NextResponse.json({message:"Sign in is required."},{status:401});const{slideId}=await params;const slide=await getHeroCarouselDataSource().assignReviewer(slideId,parsed.value.reviewerId,principal.identityId);return slide?NextResponse.json({slide,message:"Reviewer assigned."},{headers:{"Cache-Control":"private, no-store"}}):NextResponse.json({message:"Slide cannot be assigned in its current state."},{status:409});}
  catch(error){if(error instanceof HeroCarouselReferenceError)return NextResponse.json({message:error.message},{status:400});return NextResponse.json({message:"Could not assign reviewer."},{status:500});}
}
