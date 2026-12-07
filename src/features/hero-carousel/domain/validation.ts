import type { HeroCarouselDestination, HeroCarouselInput } from "./models";

export interface HeroCarouselIssue { readonly field: string; readonly message: string; }
export interface HeroCarouselValidation<T> { readonly value?: T; readonly issues: readonly HeroCarouselIssue[]; }
export const heroCarouselDestinations: readonly HeroCarouselDestination[] = ["none", "branches", "about", "contact", "faq"];

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const has = (value: Record<string, unknown>, key: string) => Object.hasOwn(value, key);

export function validateHeroCarouselInput(input: unknown): HeroCarouselValidation<HeroCarouselInput> {
  if (!isRecord(input)) return { issues: [{ field: "form", message: "Submit slide details as an object." }] };
  const issues: HeroCarouselIssue[] = [];
  const allowed = new Set(["mediaId", "title", "description", "destination"]);
  for (const key of Object.keys(input)) if (!allowed.has(key)) issues.push({ field: key, message: "This field is not accepted." });
  const text = (key: string, label: string, min: number, max: number): string | undefined => {
    if (!has(input, key)) { issues.push({ field: key, message: `${label} must be included.` }); return undefined; }
    const candidate = input[key];
    if (typeof candidate !== "string") { issues.push({ field: key, message: `${label} must be text.` }); return undefined; }
    const value = candidate.trim();
    if (value.length < min || value.length > max) { issues.push({ field: key, message: `${label} must contain ${min} to ${max} characters.` }); return undefined; }
    return value;
  };
  const mediaId = text("mediaId", "Image", 1, 100);
  if (mediaId && !/^[a-zA-Z0-9_-]+$/.test(mediaId)) issues.push({ field: "mediaId", message: "Choose an available image." });
  const title = text("title", "Title", 2, 100);
  const description = text("description", "Description", 0, 320);
  if (!has(input, "destination")) issues.push({ field: "destination", message: "Choose an informational destination." });
  else if (typeof input.destination !== "string" || !heroCarouselDestinations.includes(input.destination as HeroCarouselDestination)) issues.push({ field: "destination", message: "Choose a supported informational destination." });
  if (issues.length || mediaId === undefined || title === undefined || description === undefined) return { issues };
  return { value: { mediaId, title, description, destination: input.destination as HeroCarouselDestination }, issues };
}

export function validateHeroCarouselOrder(input: unknown): HeroCarouselValidation<{ readonly ids: readonly string[] }> {
  if (!isRecord(input) || Object.keys(input).some((key) => key !== "ids")) return { issues: [{ field: "form", message: "Submit a slide-order object." }] };
  if (!has(input, "ids") || !Array.isArray(input.ids) || input.ids.length > 100 || input.ids.some((id) => typeof id !== "string" || !id.trim())) return { issues: [{ field: "ids", message: "Slide order must be an array of slide identifiers." }] };
  const ids = input.ids as string[];
  if (new Set(ids).size !== ids.length) return { issues: [{ field: "ids", message: "A slide may appear only once in the order." }] };
  return { value: { ids }, issues: [] };
}

export function validateHeroCarouselBoolean(input: unknown): HeroCarouselValidation<{ readonly value: boolean }> {
  if (!isRecord(input) || Object.keys(input).length !== 1 || !Object.hasOwn(input, "value") || typeof input.value !== "boolean") return { issues: [{ field: "value", message: "Value must be true or false." }] };
  return { value: { value: input.value }, issues: [] };
}

export function validateHeroCarouselReviewer(input: unknown): HeroCarouselValidation<{ readonly reviewerId: string }> {
  if (!isRecord(input) || Object.keys(input).length !== 1 || !Object.hasOwn(input, "reviewerId") || typeof input.reviewerId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.reviewerId)) return { issues: [{ field: "reviewerId", message: "Choose an eligible reviewer." }] };
  return { value: { reviewerId: input.reviewerId }, issues: [] };
}

export function validateHeroCarouselReview(input: unknown): HeroCarouselValidation<{ readonly action: "approved_internal" | "changes_requested" | "rejected"; readonly note: string }> {
  if (!isRecord(input) || Object.keys(input).some((key) => key !== "action" && key !== "note")) return { issues: [{ field: "form", message: "Submit one supported review action." }] };
  if (!has(input, "action") || !["approved_internal", "changes_requested", "rejected"].includes(input.action as string)) return { issues: [{ field: "action", message: "Choose a supported internal review decision." }] };
  if (!has(input, "note") || typeof input.note !== "string" || input.note.length > 2000) return { issues: [{ field: "note", message: "Review note must be text of at most 2,000 characters." }] };
  return { value: { action: input.action as "approved_internal" | "changes_requested" | "rejected", note: input.note.trim() }, issues: [] };
}
