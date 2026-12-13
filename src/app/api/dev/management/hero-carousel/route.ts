import { NextResponse } from "next/server";
import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getRequestPrincipal } from "@/features/identity/server/local-auth";
import { can } from "@/features/identity/domain/permissions";
import { validateHeroCarouselInput } from "@/features/hero-carousel/domain/validation";
import { getHeroCarouselDataSource } from "@/server/hero-carousel";
import { getContentMediaDataSource } from "@/server/content-media";
import { HeroCarouselReferenceError } from "@/data/sqlite/sqlite-hero-carousel-data-source";

export async function GET(request: Request) {
  const denied = await authorizeManagementApi(request); if (denied) return denied;
  try {
    const source = getHeroCarouselDataSource();
    const principal = await getRequestPrincipal(request);
    const includeArchived = new URL(request.url).searchParams.get("includeArchived") === "true";
    const [slides, reviewers, allMedia] = await Promise.all([
      source.list({ includeArchived }),
      source.listReviewers(),
      principal && can(principal,"media.read") ? await getContentMediaDataSource().listMedia({scope:"organization"}) : await Promise.resolve([]),
    ]);
    const media = allMedia.filter((item) => item.scope === "organization" && item.branchId === null && item.reviewStatus !== "archived").map((item) => ({
      id:item.id,title:item.title,description:item.description,altText:item.altText,reviewStatus:item.reviewStatus,
      provenance:item.provenance,mimeType:item.mimeType,imageUrl:`/api/dev/management/media/${item.id}/file`,
    }));
    return NextResponse.json({ slides, reviewers, media }, { headers: { "Cache-Control":"private, no-store" } });
  } catch {
    return NextResponse.json({ message:"Could not load local carousel records." }, { status:500 });
  }
}

export async function POST(request: Request) {
  const denied = await authorizeManagementApi(request); if (denied) return denied;
  let body: unknown; try { body=await request.json(); } catch { return NextResponse.json({message:"Submit valid JSON slide details."},{status:400}); }
  const parsed=validateHeroCarouselInput(body); if(!parsed.value) return NextResponse.json({message:"Slide details are invalid.",issues:parsed.issues},{status:400});
  try {
    const principal=await getRequestPrincipal(request); if(!principal) return NextResponse.json({message:"Sign in is required."},{status:401});
    const slide=await getHeroCarouselDataSource().create(parsed.value,principal.identityId);
    return NextResponse.json({slide,message:"Slide saved as a local draft."},{status:201,headers:{"Cache-Control":"private, no-store"}});
  } catch(error) {
    if(error instanceof HeroCarouselReferenceError)return NextResponse.json({message:error.message},{status:400});
    return NextResponse.json({message:"Could not save this slide."},{status:500});
  }
}
