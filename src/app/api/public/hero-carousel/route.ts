import { connection } from "next/server";
import { getHeroCarouselDataSource } from "@/server/hero-carousel";

export async function GET(){await connection();
  try{return Response.json({slides:await getHeroCarouselDataSource().listPublic()},{headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});}
  catch{return Response.json({message:"Carousel content is unavailable."},{status:500,headers:{"Cache-Control":"no-store"}});}
}
