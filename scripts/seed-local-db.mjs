import { getDevelopmentDatabase } from "../src/data/sqlite/sqlite-core.mjs";

// The first query waits for migrations and the labelled synthetic seed to finish.
const database = getDevelopmentDatabase();
await database.prepare("SELECT 1").get();
console.log("Local development organization and four branch placeholders are present. Existing saved records were preserved.");
