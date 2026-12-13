import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import { Database, openDatabase, resolveDatabaseTarget } from "./database.mjs";
import { DatabaseFileStore, FilesystemFileStore, usesDatabaseFileStorage } from "./file-store.mjs";

export { Database, openDatabase, resolveDatabaseTarget };

const databaseKey = Symbol.for("nguni-kush.local-development.sqlite.v2");
// Loaded on first use so that a hosted deployment, which skips setup at
// runtime, does not need these files in its server bundle.
let seedCache;
let catalogueSeedCache;
const loadSeed = () => (seedCache ??= JSON.parse(readFileSync(resolve("src/data/sqlite/development-seed.json"), "utf8")));
const loadCatalogueSeed = () => (catalogueSeedCache ??= JSON.parse(readFileSync(resolve("src/data/sqlite/synthetic-catalogue-fixtures.json"), "utf8")));
const mediaRoot = () => process.env.NGUNI_KUSH_MEDIA_PATH ?? join(process.cwd(), ".local", "media");

/** A directory path, a FileStore, or nothing (use the configured media storage). */
function mediaStore(database, spec) {
  if (spec && typeof spec === "object") return spec;
  if (typeof spec === "string") return new FilesystemFileStore(spec);
  return usesDatabaseFileStorage() ? new DatabaseFileStore(() => database, "media") : new FilesystemFileStore(mediaRoot());
}

/**
 * Returns the application database. The handle is returned synchronously and
 * is safe to keep in constructors and default arguments: the connection,
 * forward-only migrations and labelled synthetic seed run on first use.
 *
 * Local files re-check migrations and fixtures on each call, as the earlier
 * synchronous implementation did, so a hot-reloaded development server picks
 * up new migrations. A hosted database does that once per server instance to
 * avoid a network round trip per request.
 */
export function getDevelopmentDatabase() {
  const globalStore = globalThis;
  const target = resolveDatabaseTarget();
  let state = globalStore[databaseKey];
  if (!state || state.label !== target.label) {
    state = { label: target.label, target, database: null, maintenance: Promise.resolve(), initialised: false, migrationCount: -1 };
    state.database = openDatabase(target);
    globalStore[databaseKey] = state;
  }
  // Set up once per process. A local file also re-runs setup when a migration
  // file has been added, so a hot-reloaded development server picks it up.
  // A hosted database is set up out of band (npm run db:provision-demo), so a
  // serverless instance does not run migrations and seeds on every cold start.
  const migrationCount = target.kind === "file" ? migrationFileCount() : state.migrationCount;
  if (databaseSetupIsExternal(target)) {
    state.initialised = true;
  } else if (!state.initialised || migrationCount !== state.migrationCount) {
    const database = state.database;
    state.initialised = true;
    state.migrationCount = migrationCount;
    state.maintenance = state.maintenance.then(async () => {
      const connection = await database;
      await applyMigrations(connection);
      await seedDevelopmentDatabase(connection);
      if (target.kind !== "memory") await seedHeroCarouselFixtures(connection);
      await seedSyntheticCatalogue(connection);
    });
    // A failed setup must be retried by the next caller instead of being cached forever.
    state.maintenance.catch(() => { state.initialised = false; state.migrationCount = -1; state.maintenance = Promise.resolve(); });
  }
  return new ReadyDatabase(state);
}

/** A hosted database skips setup at runtime unless NGUNI_KUSH_DB_SETUP=runtime. */
function databaseSetupIsExternal(target) {
  return target.kind === "remote" && process.env.NGUNI_KUSH_DB_SETUP !== "runtime";
}

/** The setup-gated database handed to application code. */
class ReadyDatabase {
  #state;
  #maintenance;
  constructor(state) {
    this.#state = state;
    this.#maintenance = state.maintenance;
  }

  async #ready() {
    await this.#maintenance;
    return this.#state.database;
  }

  prepare(sql) {
    const run = async (method, params) => (await this.#ready()).prepare(sql)[method](...params);
    return { get: (...params) => run("get", params), all: (...params) => run("all", params), run: (...params) => run("run", params) };
  }

  async exec(sql) { return (await this.#ready()).exec(sql); }
  async batch(statements) { return (await this.#ready()).batch(statements); }
  async transaction(work) { return (await this.#ready()).transaction(work); }
  async close() { /* the shared connection stays open for the life of the process */ }
}

/** Creates deterministic, explicitly synthetic neutral-merchandise fixtures without touching existing edits. */
export async function seedSyntheticCatalogue(database, storage) {
  if (!(await database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='local_synthetic_catalogue'").get())) return;
  const store = mediaStore(database, storage);
  // This seed is checked on normal application reads as well as on startup.
  // Avoid hashing and re-reading all 80 fixture images when the complete,
  // branch-associated synthetic set is already present. A missing row or file
  // falls through to the idempotent repair path below.
  const expected = {
    products: loadCatalogueSeed().products.length,
    categories: loadCatalogueSeed().categories.length,
    media: loadCatalogueSeed().products.reduce((total, product) => total + product.gallery.length, 0),
    branches: loadCatalogueSeed().products.length * loadSeed().branches.length,
    stock: loadCatalogueSeed().products.length * loadSeed().branches.length,
  };
  const fixtureCount = async (table, where) => Number((await database.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE ${where}`).get()).count);
  let allAssetsExist = true;
  for (const product of loadCatalogueSeed().products) {
    for (const position of product.gallery.keys()) {
      if (!(await store.exists(`asset-${product.id}${position === 0 ? "" : "-detail"}.webp`))) { allAssetsExist = false; break; }
    }
    if (!allAssetsExist) break;
  }
  if (
    allAssetsExist &&
    (await fixtureCount("local_synthetic_catalogue", "product_information_id LIKE 'pim-demo-nk-%'")) === expected.products &&
    (await fixtureCount("product_information_categories", "id LIKE 'demo-category-nk-%'")) === expected.categories &&
    (await fixtureCount("product_information_media", "record_id LIKE 'pim-demo-nk-%'")) === expected.media &&
    (await fixtureCount("product_information_branch_associations", "record_id LIKE 'pim-demo-nk-%'")) === expected.branches &&
    (await fixtureCount("local_synthetic_catalogue_listings", "product_information_id LIKE 'pim-demo-nk-%'")) === expected.branches &&
    (await fixtureCount("local_branch_inventory", "item_id LIKE 'stock-demo-nk-%'")) === expected.stock
  ) return;
  const now = new Date().toISOString();
  const statements = [];
  const add = (sql, ...params) => statements.push([sql, ...params]);
  const INSERT_PRODUCT = `INSERT INTO product_information_records(id,internal_identifier,reference_code,display_name,description,category_id,tags_json,internal_notes,status,version,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,'Local demonstration fixture copied from the ngunikush.co.za demonstration site; not verified client inventory or a commercial listing.','draft',1,?,?) ON CONFLICT(id) DO NOTHING`;
  const INSERT_MEDIA = `INSERT INTO media_assets(id,storage_key,original_filename,mime_type,size_bytes,width,height,title,description,alt_text,scope,branch_id,source_information,ownership_information,provenance,review_status,created_at,updated_at,content_sha256,has_transparency,transformation_json)
    VALUES(?,?,?,'image/webp',?,440,520,?,?,?,'organization',NULL,?,?,'unknown_source','draft',?,?,?,0,'{}') ON CONFLICT(id) DO NOTHING`;
  for (const item of loadCatalogueSeed().categories) add("INSERT INTO product_information_categories(id,name,description,parent_id,created_at,updated_at) VALUES(?,?,?,NULL,?,?) ON CONFLICT(id) DO NOTHING", item.id, item.name, `Category copied from the ngunikush.co.za demonstration site; local development fixture only.`, now, now);
  add("INSERT INTO product_information_attribute_definitions(id,name,description,value_type,required,options_json,created_at,updated_at) VALUES(?,?,?,'text',0,'[]',?,?) ON CONFLICT(id) DO NOTHING", 'demo-attribute-material', 'Material', 'Material label; not supplied for demonstration products.', now, now);
  add("INSERT INTO product_information_attribute_definitions(id,name,description,value_type,required,options_json,created_at,updated_at) VALUES(?,?,?,'text',0,'[]',?,?) ON CONFLICT(id) DO NOTHING", 'demo-attribute-finish', 'Finish', 'Finish label; not supplied for demonstration products.', now, now);
  const branches = loadSeed().branches.map(branch => branch.id);
  for (const product of loadCatalogueSeed().products) {
    const recordId = `pim-${product.id}`;
    const mediaId = `asset-${product.id}`;
    const itemId = `stock-${product.id}`;
    add(INSERT_PRODUCT, recordId, product.reference, product.reference, product.name, product.description, product.categoryId, JSON.stringify(product.regulated ? ['demonstration', 'regulated-gate'] : ['demonstration']), now, now);
    add("INSERT INTO local_inventory_items(id,reference,label,development_fixture,created_at) VALUES(?,?,?,1,?) ON CONFLICT(id) DO NOTHING", itemId, product.reference, product.name, now);
    add("INSERT INTO local_synthetic_catalogue(product_information_id,synthetic_price_zar_cents,inventory_item_id,internal_review_status,regulated_gate) VALUES(?,?,?,'draft',?) ON CONFLICT(product_information_id) DO NOTHING", recordId, product.priceZarCents, itemId, product.regulated ? 1 : 0);
    for (const [position, assetPath] of product.gallery.entries()) {
      const fileName = assetPath.split('/').at(-1); const galleryMediaId = position === 0 ? mediaId : `${mediaId}-detail`; const sourcePath = resolve('public', 'development-fixtures', 'catalogue', fileName); const storageKey = `${galleryMediaId}.webp`;
      let bytes = await store.get(storageKey); if (!bytes) { bytes = readFileSync(sourcePath); await store.put(storageKey, bytes, { onConflict: 'ignore' }); } const hash = createHash('sha256').update(bytes).digest('hex'); const size = bytes.length;
      add(INSERT_MEDIA, galleryMediaId, `${galleryMediaId}.webp`, fileName, size, `${product.name}${position ? ' · alternate view' : ''}`, product.description, product.alt, 'Concept image from the ngunikush.co.za demonstration site, resized for local development.', 'Image supplied by the project owner via their demonstration site; the site states images are concepts. Rights and product accuracy are unverified.', now, now, hash);
      add("INSERT INTO product_information_media(record_id,media_id,position,is_primary) VALUES(?,?,?,?) ON CONFLICT DO NOTHING", recordId, galleryMediaId, position, position === 0 ? 1 : 0);
    }
    add("INSERT INTO product_information_attribute_values(record_id,attribute_id,value_json) VALUES(?,?,?) ON CONFLICT DO NOTHING", recordId, 'demo-attribute-material', JSON.stringify(product.attributes.material));
    add("INSERT INTO product_information_attribute_values(record_id,attribute_id,value_json) VALUES(?,?,?) ON CONFLICT DO NOTHING", recordId, 'demo-attribute-finish', JSON.stringify(product.attributes.finish));
    add("INSERT INTO product_information_revisions(record_id,version,action,occurred_at,snapshot_json) VALUES(?,1,'synthetic_fixture_seeded',?,?) ON CONFLICT DO NOTHING", recordId, now, JSON.stringify({ id: recordId, referenceCode: product.reference, displayName: product.name, description: product.description, categoryId: product.categoryId, fixture: true }));
    for (const branchId of branches) {
      add("INSERT INTO product_information_branch_associations(record_id,branch_id,created_at) VALUES(?,?,?) ON CONFLICT DO NOTHING", recordId, branchId, now);
      add("INSERT INTO local_synthetic_catalogue_listings(product_information_id,branch_id) VALUES(?,?) ON CONFLICT DO NOTHING", recordId, branchId);
      add("INSERT INTO local_branch_inventory(item_id,branch_id,on_hand,low_stock_threshold,updated_at) VALUES(?,?,0,0,?) ON CONFLICT(item_id,branch_id) DO NOTHING", itemId, branchId, now);
    }
  }
  await database.batch(statements);
}

const migrationDirectory = () => resolve("src/data/sqlite/migrations");
const migrationFileCount = () => readdirSync(migrationDirectory()).filter((name) => name.endsWith(".sql")).length;

export async function applyMigrations(database) {
  await database.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY NOT NULL, name TEXT NOT NULL, applied_at TEXT NOT NULL);");
  const migrationFiles = readdirSync(migrationDirectory()).filter((name) => name.endsWith(".sql")).sort();
  for (const name of migrationFiles) {
    const version = Number(name.split("_")[0]);
    const alreadyApplied = await database.prepare("SELECT version FROM schema_migrations WHERE version = ?").get(version);
    if (alreadyApplied) continue;
    const sql = readFileSync(join(migrationDirectory(), name), "utf8");
    await database.transaction(async (transaction) => {
      await transaction.exec(sql);
      await transaction.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)").run(version, name, new Date().toISOString());
    });
  }
}

export async function seedDevelopmentDatabase(database) {
  const now = new Date().toISOString();
  const emptyHours = JSON.stringify(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => ({ day, closed: false, opensAt: "", closesAt: "" })));
  const statements = [
    ["INSERT INTO organizations (id, display_name, address, contact_email, contact_phone, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING", loadSeed().organization.id, loadSeed().organization.displayName, loadSeed().organization.address, loadSeed().organization.contactEmail, loadSeed().organization.contactPhone, now],
    ...loadSeed().branches.map((branch) => ["INSERT INTO branches (id, display_name, address, contact_name, contact_email, contact_phone, administrative_status, operating_hours_json, updated_at) VALUES (?, ?, '', '', '', '', 'active', ?, ?) ON CONFLICT(id) DO NOTHING", branch.id, branch.displayName, emptyHours, now]),
  ];
  // These rows are clearly marked neutral merchandise fixtures. ON CONFLICT
  // preserves branch quantities and thresholds changed during local testing.
  if (await database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='local_branch_inventory'").get()) {
    statements.push(["INSERT INTO local_branch_inventory(item_id,branch_id,on_hand,low_stock_threshold,updated_at) SELECT item.id,branch.id,0,0,? FROM local_inventory_items item CROSS JOIN branches branch WHERE 1 ON CONFLICT(item_id,branch_id) DO NOTHING", now]);
  }
  await database.batch(statements);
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
export async function seedHeroCarouselFixtures(database, storage) {
  if (!(await database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='hero_carousel_slides'").get())) return;
  const store = mediaStore(database, storage);
  const fixtureIds = heroCarouselFixtureSlides.map((slide) => slide.id);
  const fixturesPresent = Number((await database.prepare("SELECT COUNT(*) AS count FROM hero_carousel_slides WHERE id IN (?,?,?,?) AND development_fixture=1").get(...fixtureIds)).count) === heroCarouselFixtureSlides.length;
  const fixtureMediaPresent = Number((await database.prepare("SELECT COUNT(*) AS count FROM media_assets WHERE id IN (?,?,?,?)").get(...heroCarouselFixtureSlides.map((slide) => slide.mediaId))).count) === heroCarouselFixtureSlides.length;
  let fixtureFilesPresent = true;
  for (const slide of heroCarouselFixtureSlides) if (!(await store.exists(`${slide.mediaId}.webp`))) { fixtureFilesPresent = false; break; }
  if (fixturesPresent && fixtureMediaPresent && fixtureFilesPresent) return;
  const INSERT_MEDIA = `INSERT INTO media_assets(
    id,storage_key,original_filename,mime_type,size_bytes,width,height,title,description,alt_text,scope,branch_id,
    source_information,ownership_information,provenance,review_status,created_at,updated_at,content_sha256,has_transparency,transformation_json
  ) VALUES(?,?,?,?,?,?,?,?,?,?,'organization',NULL,?,?,'unknown_source','draft',?,?,?,0,'{}') ON CONFLICT(id) DO NOTHING`;
  const INSERT_SLIDE = `INSERT INTO hero_carousel_slides(
    id,media_id,title,description,destination,position,enabled,development_fixture,status,created_at,updated_at
  ) VALUES(?,?,?,?,?,?,0,1,'draft',?,?) ON CONFLICT(id) DO NOTHING`;
  const now = new Date().toISOString();
  const statements = [];
  for (const [position, slide] of heroCarouselFixtureSlides.entries()) {
    const staticPath = resolve("public", "development-fixtures", slide.file);
    const storageKey = `${slide.mediaId}.webp`;
    let bytes = await store.get(storageKey);
    if (!bytes) { bytes = readFileSync(staticPath); await store.put(storageKey, bytes, { onConflict: "ignore" }); }
    const hash = createHash("sha256").update(bytes).digest("hex");
    statements.push([INSERT_MEDIA, slide.mediaId, `${slide.mediaId}.webp`, slide.file, "image/webp", bytes.length, 1600, 900, slide.title, slide.description, slide.alt,
      "Local neutral development illustration; not approved for public use.", "Project-local generated fixture; ownership and production use have not been reviewed.", now, now, hash]);
    statements.push([INSERT_SLIDE, slide.id, slide.mediaId, slide.title, slide.description, slide.destination, position, now, now]);
  }
  await database.batch(statements);
}
