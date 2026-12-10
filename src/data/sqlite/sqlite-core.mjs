import { DatabaseSync } from "node:sqlite";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";

const databaseKey = Symbol.for("nguni-kush.local-development.sqlite");
const seed = JSON.parse(readFileSync(resolve("src/data/sqlite/development-seed.json"), "utf8"));
const catalogueSeed = JSON.parse(readFileSync(resolve("src/data/sqlite/synthetic-catalogue-fixtures.json"), "utf8"));

export function getDevelopmentDatabase() {
  const globalStore = globalThis;
  if (globalStore[databaseKey]) {
    const cachedDatabase = globalStore[databaseKey];
    // Re-check the forward-only migration ledger when a long-lived Next.js
    // development process hot-reloads a data module. This safely applies any
    // newly added migrations to its existing connection instead of leaving
    // the browser connected to a stale schema until a full server restart.
    applyMigrations(cachedDatabase);
    const cachedPath = process.env.NGUNI_KUSH_DB_PATH ?? join(process.cwd(), ".local", "nguni-kush-development.sqlite");
    if (cachedPath !== ":memory:") seedHeroCarouselFixtures(cachedDatabase, process.env.NGUNI_KUSH_MEDIA_PATH ?? join(process.cwd(), ".local", "media"));
    seedSyntheticCatalogue(cachedDatabase, process.env.NGUNI_KUSH_MEDIA_PATH ?? join(process.cwd(), ".local", "media"));
    return cachedDatabase;
  }

  const configuredPath = process.env.NGUNI_KUSH_DB_PATH;
  const databasePath = configuredPath || join(process.cwd(), ".local", "nguni-kush-development.sqlite");
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });

  const database = new DatabaseSync(databasePath);
  database.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  if (databasePath !== ":memory:") database.exec("PRAGMA journal_mode = WAL;");
  applyMigrations(database);
  seedDevelopmentDatabase(database);
  if (databasePath !== ":memory:") seedHeroCarouselFixtures(database, process.env.NGUNI_KUSH_MEDIA_PATH ?? join(process.cwd(), ".local", "media"));
  seedSyntheticCatalogue(database, process.env.NGUNI_KUSH_MEDIA_PATH ?? join(process.cwd(), ".local", "media"));
  globalStore[databaseKey] = database;
  return database;
}

/** Creates deterministic, explicitly synthetic neutral-merchandise fixtures without touching existing edits. */
export function seedSyntheticCatalogue(database, storageRoot = join(process.cwd(), ".local", "media")) {
  if (!database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='local_synthetic_catalogue'").get()) return;
  mkdirSync(storageRoot, { recursive: true });
  // This seed is checked on normal application reads as well as on startup.
  // Avoid hashing and re-reading all 80 fixture images when the complete,
  // branch-associated synthetic set is already present. A missing row or file
  // falls through to the idempotent repair path below.
  const expected = {
    products: catalogueSeed.products.length,
    categories: catalogueSeed.categories.length,
    media: catalogueSeed.products.reduce((total, product) => total + product.gallery.length, 0),
    branches: catalogueSeed.products.length * seed.branches.length,
    stock: catalogueSeed.products.length * seed.branches.length,
  };
  const fixtureCount = (table, where) => Number(database.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE ${where}`).get().count);
  const allAssetsExist = catalogueSeed.products.every((product) => product.gallery.every((_, position) => {
    const suffix = position === 0 ? "" : "-detail";
    return existsSync(join(storageRoot, `asset-${product.id}${suffix}.webp`));
  }));
  if (
    allAssetsExist &&
    fixtureCount("local_synthetic_catalogue", "product_information_id LIKE 'pim-demo-nk-%'") === expected.products &&
    fixtureCount("product_information_categories", "id LIKE 'demo-category-nk-%'") === expected.categories &&
    fixtureCount("product_information_media", "record_id LIKE 'pim-demo-nk-%'") === expected.media &&
    fixtureCount("product_information_branch_associations", "record_id LIKE 'pim-demo-nk-%'") === expected.branches &&
    fixtureCount("local_synthetic_catalogue_listings", "product_information_id LIKE 'pim-demo-nk-%'") === expected.branches &&
    fixtureCount("local_branch_inventory", "item_id LIKE 'stock-demo-nk-%'") === expected.stock
  ) return;
  database.exec("BEGIN IMMEDIATE;");
  try {
  const now = new Date().toISOString();
  const category = database.prepare("INSERT INTO product_information_categories(id,name,description,parent_id,created_at,updated_at) VALUES(?,?,?,NULL,?,?) ON CONFLICT(id) DO NOTHING");
  for (const item of catalogueSeed.categories) category.run(item.id,item.name,`Category copied from the ngunikush.co.za demonstration site; local development fixture only.`,now,now);
  const insertProduct = database.prepare(`INSERT INTO product_information_records(id,internal_identifier,reference_code,display_name,description,category_id,tags_json,internal_notes,status,version,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,'Local demonstration fixture copied from the ngunikush.co.za demonstration site; not verified client inventory or a commercial listing.','draft',1,?,?) ON CONFLICT(id) DO NOTHING`);
  const insertInventory = database.prepare("INSERT INTO local_inventory_items(id,reference,label,development_fixture,created_at) VALUES(?,?,?,1,?) ON CONFLICT(id) DO NOTHING");
  const insertSynthetic = database.prepare("INSERT INTO local_synthetic_catalogue(product_information_id,synthetic_price_zar_cents,inventory_item_id,internal_review_status,regulated_gate) VALUES(?,?,?,'draft',?) ON CONFLICT(product_information_id) DO NOTHING");
  const insertListing = database.prepare("INSERT INTO local_synthetic_catalogue_listings(product_information_id,branch_id) VALUES(?,?) ON CONFLICT DO NOTHING");
  const insertAssociation = database.prepare("INSERT INTO product_information_branch_associations(record_id,branch_id,created_at) VALUES(?,?,?) ON CONFLICT DO NOTHING");
  const insertMedia = database.prepare(`INSERT INTO media_assets(id,storage_key,original_filename,mime_type,size_bytes,width,height,title,description,alt_text,scope,branch_id,source_information,ownership_information,provenance,review_status,created_at,updated_at,content_sha256,has_transparency,transformation_json)
    VALUES(?,?,?,'image/webp',?,440,520,?,?,?,'organization',NULL,?,?,'unknown_source','draft',?,?,?,0,'{}') ON CONFLICT(id) DO NOTHING`);
  const insertProductMedia = database.prepare("INSERT INTO product_information_media(record_id,media_id,position,is_primary) VALUES(?,?,?,?) ON CONFLICT DO NOTHING");
  const insertRevision = database.prepare("INSERT INTO product_information_revisions(record_id,version,action,occurred_at,snapshot_json) VALUES(?,1,'synthetic_fixture_seeded',?,?) ON CONFLICT DO NOTHING");
  const insertAttribute = database.prepare("INSERT INTO product_information_attribute_definitions(id,name,description,value_type,required,options_json,created_at,updated_at) VALUES(?,?,?,'text',0,'[]',?,?) ON CONFLICT(id) DO NOTHING");
  const insertValue = database.prepare("INSERT INTO product_information_attribute_values(record_id,attribute_id,value_json) VALUES(?,?,?) ON CONFLICT DO NOTHING");
  insertAttribute.run('demo-attribute-material','Material','Material label; not supplied for demonstration products.',now,now);
  insertAttribute.run('demo-attribute-finish','Finish','Finish label; not supplied for demonstration products.',now,now);
  const branches = seed.branches.map(branch => branch.id);
  const inventoryRows = database.prepare("INSERT INTO local_branch_inventory(item_id,branch_id,on_hand,low_stock_threshold,updated_at) VALUES(?,?,0,0,?) ON CONFLICT(item_id,branch_id) DO NOTHING");
  for (const product of catalogueSeed.products) {
    const recordId = `pim-${product.id}`;
    const mediaId = `asset-${product.id}`;
    const itemId = `stock-${product.id}`;
    insertProduct.run(recordId,product.reference,product.reference,product.name,product.description,product.categoryId,JSON.stringify(product.regulated?['demonstration','regulated-gate']:['demonstration']),now,now);
    insertInventory.run(itemId,product.reference,product.name,now);
    insertSynthetic.run(recordId,product.priceZarCents,itemId,product.regulated?1:0);
    product.gallery.forEach((assetPath,position)=>{
      const fileName=assetPath.split('/').at(-1);const galleryMediaId=position===0?mediaId:`${mediaId}-detail`;const sourcePath=resolve('public','development-fixtures','catalogue',fileName);const mediaPath=join(storageRoot,`${galleryMediaId}.webp`);
      if(!existsSync(mediaPath))copyFileSync(sourcePath,mediaPath);const bytes=readFileSync(mediaPath);const hash=createHash('sha256').update(bytes).digest('hex');const size=statSync(mediaPath).size;
      insertMedia.run(galleryMediaId,`${galleryMediaId}.webp`,fileName,size,`${product.name}${position?' · alternate view':''}`,product.description,product.alt,'Concept image from the ngunikush.co.za demonstration site, resized for local development.','Image supplied by the project owner via their demonstration site; the site states images are concepts. Rights and product accuracy are unverified.',now,now,hash);
      insertProductMedia.run(recordId,galleryMediaId,position,position===0?1:0);
    });
    insertValue.run(recordId,'demo-attribute-material',JSON.stringify(product.attributes.material));
    insertValue.run(recordId,'demo-attribute-finish',JSON.stringify(product.attributes.finish));
    insertRevision.run(recordId,now,JSON.stringify({id:recordId,referenceCode:product.reference,displayName:product.name,description:product.description,categoryId:product.categoryId,fixture:true}));
    for (const branchId of branches) {
      insertAssociation.run(recordId,branchId,now);
      insertListing.run(recordId,branchId);
      inventoryRows.run(itemId,branchId,now);
    }
  }
  database.exec("COMMIT;");
  } catch (error) {
    database.exec("ROLLBACK;");
    throw error;
  }
}

export function applyMigrations(database) {
  database.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY NOT NULL, name TEXT NOT NULL, applied_at TEXT NOT NULL);");
  const migrationDirectory = resolve("src/data/sqlite/migrations");
  const migrationFiles = readdirSync(migrationDirectory).filter((name) => name.endsWith(".sql")).sort();
  for (const name of migrationFiles) {
    const version = Number(name.split("_")[0]);
    const alreadyApplied = database.prepare("SELECT version FROM schema_migrations WHERE version = ?").get(version);
    if (alreadyApplied) continue;
    const sql = readFileSync(join(migrationDirectory, name), "utf8");
    database.exec("BEGIN IMMEDIATE;");
    try {
      database.exec(sql);
      database.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)").run(version, name, new Date().toISOString());
      database.exec("COMMIT;");
    } catch (error) {
      database.exec("ROLLBACK;");
      throw error;
    }
  }
}

export function seedDevelopmentDatabase(database) {
  const now = new Date().toISOString();
  database.prepare("INSERT INTO organizations (id, display_name, address, contact_email, contact_phone, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING")
    .run(seed.organization.id, seed.organization.displayName, seed.organization.address, seed.organization.contactEmail, seed.organization.contactPhone, now);

  const insertBranch = database.prepare("INSERT INTO branches (id, display_name, address, contact_name, contact_email, contact_phone, administrative_status, operating_hours_json, updated_at) VALUES (?, ?, '', '', '', '', 'active', ?, ?) ON CONFLICT(id) DO NOTHING");
  const emptyHours = JSON.stringify(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => ({ day, closed: false, opensAt: "", closesAt: "" })));
  for (const branch of seed.branches) insertBranch.run(branch.id, branch.displayName, emptyHours, now);

  // These rows are clearly marked neutral merchandise fixtures. ON CONFLICT
  // preserves branch quantities and thresholds changed during local testing.
  if (database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='local_branch_inventory'").get()) {
    database.prepare("INSERT INTO local_branch_inventory(item_id,branch_id,on_hand,low_stock_threshold,updated_at) SELECT item.id,branch.id,0,0,? FROM local_inventory_items item CROSS JOIN branches branch WHERE 1 ON CONFLICT(item_id,branch_id) DO NOTHING").run(now);
  }
}

const heroCarouselFixtureSlides = [
  { id: "10000000-0000-4000-8000-000000000001", mediaId: "20000000-0000-4000-8000-000000000001", file: "carousel-story.webp", title: "Landscape study", description: "A locally authored illustration for the customer carousel prototype.", destination: "about", alt: "Abstract green hills under a warm evening sky." },
  { id: "10000000-0000-4000-8000-000000000002", mediaId: "20000000-0000-4000-8000-000000000002", file: "carousel-places.webp", title: "Space study", description: "A neutral architectural visual used to test image-led layouts.", destination: "branches", alt: "Abstract architectural forms in olive and warm stone tones." },
  { id: "10000000-0000-4000-8000-000000000003", mediaId: "20000000-0000-4000-8000-000000000003", file: "carousel-principles.webp", title: "Pattern study", description: "A locally authored geometric visual for informational content.", destination: "contact", alt: "Geometric line forms on a deep forest-green background." },
  { id: "10000000-0000-4000-8000-000000000004", mediaId: "20000000-0000-4000-8000-000000000004", file: "carousel-community.webp", title: "Neighbourhood study", description: "A synthetic landscape illustration for local interface testing.", destination: "faq", alt: "A stylised hillside settlement under a pale sky." },
];

/**
 * Seeds only the local, non-public carousel fixtures. Existing records and
 * files are never replaced. Slide approval and publication remain explicit
 * head-office workflows after the development seed runs.
 */
export function seedHeroCarouselFixtures(database, storageRoot = join(process.cwd(), ".local", "media")) {
  if (!database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='hero_carousel_slides'").get()) return;
  mkdirSync(storageRoot, { recursive: true });
  const fixtureIds = heroCarouselFixtureSlides.map((slide) => slide.id);
  const fixturesPresent = Number(database.prepare("SELECT COUNT(*) AS count FROM hero_carousel_slides WHERE id IN (?,?,?,?) AND development_fixture=1").get(...fixtureIds).count) === heroCarouselFixtureSlides.length;
  const fixtureMediaPresent = Number(database.prepare("SELECT COUNT(*) AS count FROM media_assets WHERE id IN (?,?,?,?)").get(...heroCarouselFixtureSlides.map((slide) => slide.mediaId)).count) === heroCarouselFixtureSlides.length;
  const fixtureFilesPresent = heroCarouselFixtureSlides.every((slide) => existsSync(resolve(storageRoot, `${slide.mediaId}.webp`)));
  if (fixturesPresent && fixtureMediaPresent && fixtureFilesPresent) return;
  const insertMedia = database.prepare(`INSERT INTO media_assets(
    id,storage_key,original_filename,mime_type,size_bytes,width,height,title,description,alt_text,scope,branch_id,
    source_information,ownership_information,provenance,review_status,created_at,updated_at,content_sha256,has_transparency,transformation_json
  ) VALUES(?,?,?,?,?,?,?,?,?,?,'organization',NULL,?,?,'unknown_source','draft',?,?,?,0,'{}') ON CONFLICT(id) DO NOTHING`);
  const insertSlide = database.prepare(`INSERT INTO hero_carousel_slides(
    id,media_id,title,description,destination,position,enabled,development_fixture,status,created_at,updated_at
  ) VALUES(?,?,?,?,?,?,0,1,'draft',?,?) ON CONFLICT(id) DO NOTHING`);
  const now = new Date().toISOString();
  heroCarouselFixtureSlides.forEach((slide,position) => {
    const staticPath = resolve("public", "development-fixtures", slide.file);
    const mediaPath = resolve(storageRoot, `${slide.mediaId}.webp`);
    if (!existsSync(mediaPath)) copyFileSync(staticPath, mediaPath);
    const bytes = readFileSync(mediaPath);
    const staticBytes = statSync(mediaPath);
    const hash = createHash("sha256").update(bytes).digest("hex");
    insertMedia.run(slide.mediaId,`${slide.mediaId}.webp`,slide.file,"image/webp",staticBytes.size,1600,900,slide.title,slide.description,slide.alt,
      "Local neutral development illustration; not approved for public use.","Project-local generated fixture; ownership and production use have not been reviewed.",now,now,hash);
    insertSlide.run(slide.id,slide.mediaId,slide.title,slide.description,slide.destination,position,now,now);
  });
}
