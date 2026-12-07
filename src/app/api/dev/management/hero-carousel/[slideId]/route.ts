import { NextResponse } from "next/server";
import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getRequestPrincipal } from "@/features/identity/server/local-auth";
import { validateHeroCarouselBoolean, validateHeroCarouselInput } from "@/features/hero-carousel/domain/validation";
import { HeroCarouselReferenceError } from "@/data/sqlite/sqlite-hero-carousel-data-source";
import { getHeroCarouselDataSource } from "@/server/hero-carousel";

type Context={params:Promise<{slideId:string}>};
export async function PUT(request:Request,{params}:Context){
  const denied=await authorizeManagementApi(request);if(denied)return denied;
  let body:unknown;try{body=await request.json();}catch{return NextResponse.json({message:"Submit valid JSON slide details."},{status:400});}
  const parsed=validateHeroCarouselInput(body);if(!parsed.value)return NextResponse.json({message:"Slide details are invalid.",issues:parsed.issues},{status:400});
  try{const principal=await getRequestPrincipal(request);if(!principal)return NextResponse.json({message:"Sign in is required."},{status:401});const{slideId}=await params;const slide=await getHeroCarouselDataSource().update(slideId,parsed.value,principal.identityId);return slide?NextResponse.json({slide,message:"Slide draft updated. It must be reviewed again before publication."},{headers:{"Cache-Control":"private, no-store"}}):NextResponse.json({message:"Slide not found."},{status:404});}
  catch(error){if(error instanceof HeroCarouselReferenceError)return NextResponse.json({message:error.message},{status:400});return NextResponse.json({message:"Could not update this slide."},{status:500});}
}

export async function PATCH(request:Request,{params}:Context){
  const denied=await authorizeManagementApi(request);if(denied)return denied;
  let body:unknown;try{body=await request.json();}catch{return NextResponse.json({message:"Submit a valid slide action."},{status:400});}
  if(typeof body!=="object"||body===null||Array.isArray(body))return NextResponse.json({message:"Submit a slide action object."},{status:400});
  const value=body as Record<string,unknown>;
  const archived=Object.hasOwn(value,"archived");
  if(archived&&Object.keys(value).length!==1)return NextResponse.json({message:"Submit only one slide action."},{status:400});
  if(archived&&typeof value.archived!=="boolean")return NextResponse.json({message:"Archive state must be true or false."},{status:400});
  const enabled=Object.hasOwn(value,"enabled");
  if(enabled&&Object.keys(value).length!==1)return NextResponse.json({message:"Submit only one slide action."},{status:400});
  const parsed=enabled?validateHeroCarouselBoolean({value:value.enabled}):null;
  if(!archived&&!enabled)return NextResponse.json({message:"Choose an archive or enabled action."},{status:400});
  try{const principal=await getRequestPrincipal(request);if(!principal)return NextResponse.json({message:"Sign in is required."},{status:401});const{slideId}=await params;const source=getHeroCarouselDataSource();const slide=archived?await source.setArchived(slideId,value.archived as boolean,principal.identityId):parsed?.value?await source.setEnabled(slideId,parsed.value.value,principal.identityId):null;if(enabled&&!parsed?.value)return NextResponse.json({message:"Enabled state must be true or false."},{status:400});return slide?NextResponse.json({slide,message:"Slide state updated."},{headers:{"Cache-Control":"private, no-store"}}):NextResponse.json({message:"Slide not found."},{status:404});}
  catch(error){if(error instanceof HeroCarouselReferenceError)return NextResponse.json({message:error.message},{status:400});return NextResponse.json({message:"Could not update slide state."},{status:500});}
}
