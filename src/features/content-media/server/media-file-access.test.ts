// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { deflateSync } from "node:zlib";
import { mkdtempSync } from "node:fs";
import { removeDirectory } from "@/test-support/remove-directory";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GET as getMediaFile } from "@/app/api/dev/management/media/[mediaId]/file/route";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { getContentMediaDataSource, getMediaFileStorage, uploadDevelopmentMedia } from "@/server/content-media";
import { assignBranches, assignRoles, createStaff, provisionAccount } from "@/features/identity/server/staff-service";
import { authenticate, bootstrapLocalAdministrator, getRequestPrincipal, localAuthCookies } from "@/features/identity/server/local-auth";

const password = `${randomBytes(24).toString("base64url")}Aa1!`;
let admin: Awaited<ReturnType<typeof authenticate>>;
let adminPrincipal: NonNullable<Awaited<ReturnType<typeof getRequestPrincipal>>>;
let branchOne: Awaited<ReturnType<typeof authenticate>>;
let branchOneStaffId = "";
let mediaId = "";
let mediaDirectory = "";

function syntheticPng(width: number, height: number) {
  const crc32=(bytes:Buffer)=>{let value=0xffffffff;for(const byte of bytes){value^=byte;for(let bit=0;bit<8;bit++)value=(value&1)?0xedb88320^(value>>>1):value>>>1;}return(value^0xffffffff)>>>0;};
  const chunk=(name:string,data:Buffer)=>{const type=Buffer.from(name),length=Buffer.alloc(4),sum=Buffer.alloc(4);length.writeUInt32BE(data.length);sum.writeUInt32BE(crc32(Buffer.concat([type,data])));return Buffer.concat([length,type,data,sum]);};
  const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  const pixels=Buffer.alloc(height*(width*4+1));for(let y=0;y<height;y++)for(let x=0;x<width;x++){const offset=y*(width*4+1)+1+x*4;pixels.set([70,100,60,255],offset);}
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",header),chunk("IDAT",deflateSync(pixels)),chunk("IEND",Buffer.alloc(0))]);
}

function sessionRequest(token: string | undefined, csrf = "") {
  return new Request(`http://localhost:3000/api/dev/management/media/${mediaId}/file`, {
    headers: token ? { cookie: `${localAuthCookies.session}=${token}; ${localAuthCookies.csrf}=${csrf}` } : {},
  });
}

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "development");
  process.env.NGUNI_KUSH_DB_PATH = ":memory:";
  mediaDirectory = mkdtempSync(join(tmpdir(), "nguni-media-access-"));
  process.env.NGUNI_KUSH_MEDIA_PATH = mediaDirectory;
  await bootstrapLocalAdministrator({ username: "media-access-admin", displayName: "Synthetic media administrator", password });
  admin = await authenticate("media-access-admin", password, "media-access-admin");
  adminPrincipal = (await getRequestPrincipal(new Request("http://localhost:3000", { headers: { cookie: `${localAuthCookies.session}=${admin!.session.token}; ${localAuthCookies.csrf}=${admin!.session.csrf}` } })))!;
  for (const [branchId, username] of [["development-branch-01", "media-branch-one"], ["development-branch-02", "media-branch-two"]] as const) {
    const staff = await createStaff({ staffIdentifier: `MEDIA-${branchId.slice(-2)}`, displayName: `Synthetic ${username}`, email: "", phone: "", jobTitle: "Local test manager", status: "active" }, adminPrincipal);
    await provisionAccount(staff.id, username, password, adminPrincipal); await assignBranches(staff.id, [branchId], adminPrincipal); await assignRoles(staff.id, ["branch-manager"], adminPrincipal);
    if (branchId === "development-branch-01") { branchOneStaffId = staff.id; branchOne = await authenticate(username, password, username); }
  }
  const id = "4b654b67-dc95-4b72-8f9b-23f2870102d1"; mediaId = id;
  const key = await getMediaFileStorage().store(id, { mimeType: "image/png", extension: "png", width: 1, height: 1 }, Buffer.from("synthetic private image bytes"));
  await getContentMediaDataSource().createMedia({ id, originalFilename: "synthetic-private.png", mimeType: "image/png", sizeBytes: 28, width: 1, height: 1, title: "Synthetic branch asset", description: "", altText: "", scope: "branch", branchId: "development-branch-01", sourceInformation: "Synthetic fixture", ownershipInformation: "Rights not verified", provenance: "original_photograph", sourceMediaId: null, storageKey: key });
});

afterAll(async () => {
  await getDevelopmentDatabase().close();
  removeDirectory(mediaDirectory);
  delete process.env.NGUNI_KUSH_DB_PATH; delete process.env.NGUNI_KUSH_MEDIA_PATH;
  vi.unstubAllEnvs();
});

describe("protected local Visual Studio file access", () => {
  it("enforces configurable pixel processing limits before any asset is saved", async () => {
    const source=getContentMediaDataSource();const previous=await source.getQualitySettings();const before=await source.listMedia({});
    await source.saveQualitySettings({...previous,maxPixels:1},adminPrincipal.identityId);
    const form=new FormData();form.set("file",new File([syntheticPng(2,1)],"synthetic-two-pixel.png",{type:"image/png"}));form.set("title","Synthetic limit test");form.set("description","");form.set("altText","");form.set("scope","organization");form.set("branchId","");form.set("sourceInformation","Synthetic test fixture");form.set("ownershipInformation","Rights not verified");form.set("provenance","original_photograph");form.set("sourceMediaId","");
    await expect(uploadDevelopmentMedia(form,adminPrincipal.displayName)).rejects.toThrow("configured internal technical limits");
    expect(await source.listMedia({})).toHaveLength(before.length);
    await source.saveQualitySettings(previous,adminPrincipal.identityId);
  });

  it("enforces branch scope, current permissions, authentication, and production-mode denial", async () => {
    const branchOneResponse = await getMediaFile(sessionRequest(branchOne!.session.token, branchOne!.session.csrf), { params: Promise.resolve({ mediaId }) });
    expect(branchOneResponse.status).toBe(200);

    const branchTwo = await authenticate("media-branch-two", password, "media-branch-two");
    const crossBranchResponse = await getMediaFile(sessionRequest(branchTwo!.session.token, branchTwo!.session.csrf), { params: Promise.resolve({ mediaId }) });
    expect(crossBranchResponse.status).toBe(403);

    const anonymousResponse = await getMediaFile(sessionRequest(undefined), { params: Promise.resolve({ mediaId }) });
    expect(anonymousResponse.status).toBe(401);

    await assignRoles(branchOneStaffId, [], adminPrincipal);
    const revokedPermissionResponse = await getMediaFile(sessionRequest(branchOne!.session.token, branchOne!.session.csrf), { params: Promise.resolve({ mediaId }) });
    expect(revokedPermissionResponse.status).toBe(403);

    vi.stubEnv("NODE_ENV", "production");
    try {
      const productionResponse = await getMediaFile(sessionRequest(admin!.session.token, admin!.session.csrf), { params: Promise.resolve({ mediaId }) });
      expect(productionResponse.status).toBe(404);
    } finally { vi.stubEnv("NODE_ENV", "development"); }
  });
});
