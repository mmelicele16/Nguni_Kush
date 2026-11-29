import { describe, expect, it } from "vitest";
import { validateArchiveInput, validateCategoryInput, validateContentInput, validateImageTransformationMetadata, validateMediaMetadata, validateMediaReview } from "./validation";

describe("internal content and media validation", () => {
  it("accepts bounded image transformations and rejects malformed or unsafe metadata",()=>{
    const transform={rotateDegrees:90,flipX:false,flipY:true,brightness:100,contrast:110,saturation:95,width:800,height:600,aspectPreset:"4:3",crop:{left:0,top:0,right:100,bottom:100}};
    expect(validateImageTransformationMetadata(transform).value).toEqual(transform);
    expect(validateImageTransformationMetadata({...transform,width:9000,height:9000}).value).toBeUndefined();
    expect(validateImageTransformationMetadata({...transform,crop:{...transform.crop,left:{bad:true}}}).value).toBeUndefined();
    expect(validateImageTransformationMetadata({...transform,unexpected:"value"}).value).toBeUndefined();
  });
  it("requires explicit branch, category and text fields and accepts deliberate empty optionals", () => {
    expect(validateCategoryInput({ name: "Updates" }).value).toEqual({ name: "Updates" });
    expect(validateContentInput({ scope: "organization", branchId: null, title: "Draft title", body: "", categoryId: null, tags: [] }).value).toMatchObject({ body: "", tags: [] });
    expect(validateContentInput({ scope: "branch", branchId: "development-branch-01", title: "Branch note", body: "", categoryId: null, tags: ["staff"] }).value?.scope).toBe("branch");
  });

  it.each([null, [], 4, false, { text: "wrong" }])("rejects malformed payload shape: %s", (payload) => {
    expect(validateContentInput(payload).value).toBeUndefined();
  });

  it.each([undefined, null, [], 7, true, { text: "bad" }])("rejects non-text values for required fields: %s", (value) => {
    const payload = { scope: "organization", branchId: null, title: value, body: "", categoryId: null, tags: [] };
    expect(validateContentInput(payload).value).toBeUndefined();
  });

  it("rejects missing, null and mismatched branch associations and unknown fields", () => {
    expect(validateContentInput({ scope: "branch", title: "Draft", body: "", categoryId: null, tags: [] }).value).toBeUndefined();
    expect(validateContentInput({ scope: "organization", branchId: "development-branch-01", title: "Draft", body: "", categoryId: null, tags: [] }).value).toBeUndefined();
    expect(validateContentInput({ scope: "organization", branchId: null, title: "Draft", body: "", categoryId: null, tags: [], published: true }).value).toBeUndefined();
  });

  it("requires provenance and explicit nullable source association; validates review and archive actions", () => {
    const media = { title: "Reference image", description: "", altText: "", scope: "organization", branchId: null, sourceInformation: "", ownershipInformation: "", provenance: "client_supplied_concept", sourceMediaId: null };
    expect(validateMediaMetadata(media).value?.sourceMediaId).toBeNull();
    expect(validateMediaMetadata({ ...media, sourceMediaId: { id: "x" } }).value).toBeUndefined();
    expect(validateMediaReview({ status: "approved_internal", note: "Reviewed internally" }).value?.status).toBe("approved_internal");
    expect(validateMediaReview({ status: "archived", note: "" }).value).toBeUndefined();
    expect(validateArchiveInput({ archived: true }).value).toEqual({ archived: true });
    expect(validateArchiveInput({ archived: "true" }).value).toBeUndefined();
  });
});
