import { retrieveLocalCredentials } from "./local-credential-vault.mjs";

try {
  retrieveLocalCredentials();
} catch (error) {
  if (error?.code === "ENOENT") {
    console.error("No unclaimed generated credentials are available. Existing account passwords are never stored or recoverable.");
  } else {
    console.error(error instanceof Error ? error.message : "Local credential retrieval failed.");
  }
  process.exitCode = 1;
}
