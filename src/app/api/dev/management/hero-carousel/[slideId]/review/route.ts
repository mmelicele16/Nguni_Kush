import { NextResponse } from "next/server";
import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getRequestPrincipal } from "@/features/identity/server/local-auth";
import { validateHeroCarouselReview } from "@/features/hero-carousel/domain/validation";
import { HeroCarouselReferenceError } from "@/data/sqlite/sqlite-hero-carousel-data-source";
import { getHeroCarouselDataSource } from "@/server/hero-carousel";

export async function POST(request:Request,{params}:{params:Promise<{slideId:string}>}){
  const denied=await authorizeManagementApi(request);if(denied)return denied;
  let body:unknown;try{body=await request.json();}catch{return NextResponse.json({message:"Submit valid review details."},{status:400});}
  const parsed=validateHeroCarouselReview(body);if(!parsed.value)return NextResponse.json({message:"Review details are invalid.",issues:parsed.issues},{status:400});
  try{const principal=await getRequestPrincipal(request);if(!principal)return NextResponse.json({message:"Sign in is required."},{status:401});const{slideId}=await params;const slide=await getHeroCarouselDataSource().decideReview(slideId,parsed.value.action,parsed.value.note,principal.identityId);return slide?NextResponse.json({slide,message:"Internal review recorded. Public display still requires separate authorization."},{headers:{"Cache-Control":"private, no-store"}}):NextResponse.json({message:"Slide is not awaiting review."},{status:409});}
  catch(error){if(error instanceof HeroCarouselReferenceError)return NextResponse.json({message:error.message},{status:403});return NextResponse.json({message:"Could not record the review."},{status:500});}
}
