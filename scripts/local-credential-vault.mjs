import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";

// Keep these scripts compatible with Windows PowerShell 5.1. Direct DPAPI
// calls avoid PowerShell Security module autoloading, which can be restricted
// when this script is launched by Node inside the local development shell.
const encryptScript = String.raw`$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $records=ConvertFrom-Json ([Console]::In.ReadToEnd()); $out=[ordered]@{}; foreach($entry in $records.PSObject.Properties){ $bytes=[Text.Encoding]::UTF8.GetBytes([string]$entry.Value); $protected=[Security.Cryptography.ProtectedData]::Protect($bytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); $out[$entry.Name]=[Convert]::ToBase64String($protected); [Array]::Clear($bytes,0,$bytes.Length) }; ConvertTo-Json -InputObject $out -Compress`;
const decryptScript = String.raw`$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $records=ConvertFrom-Json ([Console]::In.ReadToEnd()); $out=[ordered]@{}; foreach($entry in $records.PSObject.Properties){ $protected=[Convert]::FromBase64String([string]$entry.Value); $bytes=[Security.Cryptography.ProtectedData]::Unprotect($protected,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); try { $out[$entry.Name]=[Text.Encoding]::UTF8.GetString($bytes) } finally { [Array]::Clear($bytes,0,$bytes.Length) } }; ConvertTo-Json -InputObject $out -Compress`;

function runPowerShell(script, input) {
  if (process.platform !== "win32") throw new Error("The local credential vault requires Windows DPAPI and is available only on Windows.");
  const result = spawnSync("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script], {
    input: JSON.stringify(input), encoding: "utf8", windowsHide: true, maxBuffer: 1024 * 1024,
  });
  if (result.error || result.status !== 0 || !result.stdout?.trim()) {
    throw new Error("Windows could not protect or retrieve the local credential bundle.");
  }
  try { return JSON.parse(result.stdout.trim()); }
  catch { throw new Error("The local credential bundle could not be decoded."); }
}

function vaultPath() {
  return resolve(process.env.NGUNI_KUSH_CREDENTIALS_PATH ?? ".local/local-dev-credentials.dpapi.json");
}

function protectForCurrentWindowsUser(path) {
  const account = process.env.USERDOMAIN && process.env.USERNAME
    ? `${process.env.USERDOMAIN}\\${process.env.USERNAME}`
    : process.env.USERNAME;
  if (!account) throw new Error("Could not determine the current Windows account for credential-file access.");
  execFileSync("icacls.exe", [path, "/inheritance:r", "/grant:r", `${account}:(R,W)`], { windowsHide: true, stdio: "ignore" });
}

export function saveLocalCredentials(credentials) {
  const path = vaultPath();
  mkdirSync(dirname(path), { recursive: true });
  const previous = readEncryptedBundleIfPresent(path);
  const encrypted = runPowerShell(encryptScript, { ...previous, ...credentials });
  const temporaryPath = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporaryPath, `${JSON.stringify(encrypted, null, 2)}\n`, { flag: "wx", mode: 0o600 });
    protectForCurrentWindowsUser(temporaryPath);
    renameSync(temporaryPath, path);
  } catch (error) {
    rmSync(temporaryPath, { force: true });
    throw error;
  }
  return path;
}

function readEncryptedBundleIfPresent(path) {
  try {
    const stored = JSON.parse(readFileSync(path, "utf8"));
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) throw new Error("invalid bundle");
    return runPowerShell(decryptScript, stored);
  } catch (error) {
    if (error?.code === "ENOENT") return {};
    throw new Error("An existing local credential bundle could not be unlocked; it was left unchanged.");
  }
}

export function retrieveLocalCredentials() {
  const path = vaultPath();
  const encrypted = JSON.parse(readFileSync(path, "utf8"));
  const credentials = runPowerShell(decryptScript, encrypted);
  for (const [username, password] of Object.entries(credentials)) console.log(`${username}\t${password}`);
  rmSync(path);
  console.log("One-time credentials displayed. The encrypted local bundle was removed.");
}
