import { NextResponse } from "next/server";
import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getRequestPrincipal } from "@/features/identity/server/local-auth";
import { validateHeroCarouselOrder } from "@/features/hero-carousel/domain/validation";
import { HeroCarouselReferenceError } from "@/data/sqlite/sqlite-hero-carousel-data-source";
import { getHeroCarouselDataSource } from "@/server/hero-carousel";

export async function PUT(request:Request){
  const denied=await authorizeManagementApi(request);if(denied)return denied;
  let body:unknown;try{body=await request.json();}catch{return NextResponse.json({message:"Submit valid slide order JSON."},{status:400});}
  const parsed=validateHeroCarouselOrder(body);if(!parsed.value)return NextResponse.json({message:"Slide order is invalid.",issues:parsed.issues},{status:400});
  try{const principal=await getRequestPrincipal(request);if(!principal)return NextResponse.json({message:"Sign in is required."},{status:401});return NextResponse.json({slides:await getHeroCarouselDataSource().reorder(parsed.value.ids,principal.identityId)},{headers:{"Cache-Control":"private, no-store"}});}
  catch(error){if(error instanceof HeroCarouselReferenceError)return NextResponse.json({message:error.message},{status:400});return NextResponse.json({message:"Could not reorder slides."},{status:500});}
}
