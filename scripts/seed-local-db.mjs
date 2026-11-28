import { getDevelopmentDatabase, seedDevelopmentDatabase } from "../src/data/sqlite/sqlite-core.mjs";

const database = getDevelopmentDatabase();
seedDevelopmentDatabase(database);
console.log("Local development organization and four branch placeholders are present. Existing saved records were preserved.");
