import { isLocalRuntimeEnabled } from "@/server/runtime-mode";
import { SqliteHeroCarouselDataSource } from "@/data/sqlite/sqlite-hero-carousel-data-source";
import type { HeroCarouselDataSource } from "@/features/hero-carousel/domain/models";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";

let dataSource: HeroCarouselDataSource | undefined;
export function getHeroCarouselDataSource(): HeroCarouselDataSource {
  const database = getDevelopmentDatabase();
  dataSource ??= new SqliteHeroCarouselDataSource(database);
  return dataSource;
}

/** Development fixtures are never included in the public endpoint or non-dev rendering. */
export async function loadHomeHeroSlides() {
  const source = getHeroCarouselDataSource();
  const publicSlides = await source.listPublic();
  if (publicSlides.length || !isLocalRuntimeEnabled()) return { slides: publicSlides, localPreview: false };
  return { slides: await source.listLocalPreview(), localPreview: true };
}
