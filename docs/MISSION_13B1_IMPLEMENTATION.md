# Mission 13B.1 — Local implementation report

**Status:** Implemented for local development. No external service, production service, or production credential was configured. No Git commit was created.

## Environment recovery

At inspection, `C:` had **1,546,530,816 bytes (1.44 GiB)** free. The workspace contained approximately **10 GiB** of stale project-local `.next-*` build and E2E caches. After verifying that no corresponding Next.js process was using those directories, the stale generated `.next-*` directories were removed. Source, `.next`, dependencies, SQLite databases, media, the DPAPI credential bundle, and prior `test-results` evidence were preserved. The post-cleanup reading was **11,426,254,848 bytes (10.64 GiB)**. After this mission's build and targeted E2E runs, its temporary build directories were also removed. Free space was **11,454,005,248 bytes (10.67 GiB)** immediately after cleanup and **11,451,969,536 bytes (10.67 GiB)** at final verification while the app's development cache was active.

At final size inspection, `.next/` was **336.35 MiB** (active app cache), `.next-dev-preview/` was **48.32 MiB**, `.next-e2e/` was **0.23 MiB**, and `test-results/` was **40.36 MiB**. Verification screenshots and traces were retained.

The lint configuration and ignore rules now exclude all project-local `.next-*` output. E2E traces and screenshots remain in ignored `test-results/` and are not tracked.

## Local identity provisioning

Run in PowerShell from the repository:

```powershell
npm run db:seed
$env:NODE_ENV = 'development'
npm run db:provision-local
```

The provisioner is idempotent: it creates only missing usernames, does not reset passwords or change existing roles, and persists salted scrypt verifiers in the local SQLite database. New passwords are protected with Windows DPAPI for the current Windows user and stored in the ignored `.local/local-dev-credentials.dpapi.json` file. It also restricts the file ACL to the current user.

To display newly generated passwords once in a private local PowerShell terminal:

```powershell
npm run db:retrieve-credentials
```

The command deletes the encrypted bundle after display. It never retrieves or resets an existing account's password. Do not paste the resulting passwords into project files, screenshots, or chat. This retrieval mechanism requires Windows; account creation fails closed if the credential bundle cannot be protected.

| Local identity | Provisional role | Server-enforced scope |
|---|---|---|
| `customer@ngunikush.test` | Customer preview | Public customer preview; no management permissions |
| `client@ngunikush.test` | Read-only auditor | Head-office read-only access to permitted organisation, branch, staff, audit, compliance, inventory, product-information, notification, and reporting views |
| `store@ngunikush.test` | Branch operator | Assigned only to `development-branch-01`; branch-scoped view access and neutral development inventory permissions |
| `admin@ngunikush.test` | System administrator | Local identity, staff, and role administration; no implicit head-office business-data scope |
| `headoffice@ngunikush.test` | Head-office administrator | Explicit organisation-wide management scope under the provisional development role |

All five identities were missing and were created. A second provisioning run skipped all five without changing their state. These role definitions are local development settings, not production access decisions.

## Application entry points

Start the app on a free local port:

```powershell
npm run dev -- --hostname 127.0.0.1 --port 3213
```

During this verification, `http://127.0.0.1:3213/` responded in system Chrome. Port 3000 was occupied, so the dedicated local port was used.

| Route | Access |
|---|---|
| `/` | Customer storefront preview |
| `/sign-in` | Local sign-in and sign-out result |
| `/account` | Signed-in identity profile and allowed workspaces |
| `/workspace` | Server-filtered workspace choices |
| `/branches` | Public branch placeholders |
| `/branch?branchId=development-branch-01` | Assigned branch workspace |
| `/head-office` | Explicit head-office scope |
| `/admin` | System-administrator-only local identity/role console |

Sign-in, password Show/Hide, invalid credential response, direct protected-route redirect, authorized landing, profile page, allowed workspace list, refresh persistence, access denial for restricted direct URLs, and sign-out were checked for all five identities. The not-found denial page is streamed with HTTP 200 by the current Suspense route boundary; its exact visible state is `404 / This page could not be found.` and the protected workspace shell is absent.

## Implemented changes

- The storefront now has a persistent sign-in link. When a local identity is already signed in, its account dialog exposes account profile, allowed-workspace selection, and sign-out.
- Signing out closes the open native account dialog before navigating to sign-in. This fixes the modal backdrop that previously blocked controls on the destination page.
- Management account dialogs retain account, workspace, and sign-out controls. Sign-out failures remain visible to the user.
- The `/admin` page links to its actual local account and role sections rather than inaccessible head-office paths, and includes customer-preview, workspace-selection, and account/sign-out controls.
- The head-office branch detail route has an explicit loading boundary. Its directory-to-detail navigation passed the isolated browser test.
- New passwords are retrieved with a Windows DPAPI-backed local credential vault. `package.json` exposes `db:retrieve-credentials`.
- Added a component regression test for closing the account dialog before sign-out navigation.
- ESLint and Git ignore patterns now cover generated `.next-*` directories, preventing linting or tracking compiled Next.js output.

## Verification evidence

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS after adding generated `.next-*` output to ESLint global ignores. The first lint invocation scanned generated E2E build output and failed with generated-code findings. |
| `npm test -- --reporter=dot` | PASS — 27 files, 126 tests. Includes disabled-identity rejection and active-session invalidation tests. |
| `npm run build` with `NEXT_DIST_DIR=.next-build-m13b1` | PASS — 65 static pages generated. Next.js added temporary generated type paths to `tsconfig.json`; those generated entries were removed afterward, leaving no `tsconfig.json` content change. |
| Targeted Playwright: media, public information, management branch flow | 3/4 checks passed in the combined single-worker run; media archiving and public information passed. The branch flow reached branch detail, saved its update in the isolated test DB, but the first run timed out waiting for the save acknowledgement. |
| Isolated Playwright: management branch flow | PASS — 2/2 tests including setup; directory-to-detail navigation, save, and follow-up checks completed without retries. |
| System Chrome: five local identities | PASS — each account completed unauthenticated protected-route redirect, sign-in, assigned route, profile API and UI, authorized workspace selector, refresh persistence, denied restricted route, sign-out, invalid credentials, and password Show/Hide. |
| Windows DPAPI credential-vault round trip | PASS using a disposable dummy credential. No real account password was printed during provisioning or verification. |
| `git diff --check` | PASS |

The first combined branch-flow timeout was recorded rather than hidden. The same test passed on its isolated rerun; no tests were weakened and no retries were added.

## Screenshots

Captured from authenticated system Chrome sessions; files are ignored local verification evidence:

- [Customer preview](../test-results/mission13b1/screenshots/customer-preview.png)
- [Branch workspace](../test-results/mission13b1/screenshots/branch-workspace.png)
- [Client read-only review workspace](../test-results/mission13b1/screenshots/review-workspace.png)
- [Head-office workspace](../test-results/mission13b1/screenshots/head-office-workspace.png)
- [Local administration workspace](../test-results/mission13b1/screenshots/administration-workspace.png)

## Limits

- Local accounts, sessions, role grants, and records are development-only and are not production identity or authorization certification.
- Windows DPAPI account provisioning is Windows-specific. A non-Windows local setup needs an explicitly chosen platform-native secret store before using the provisioner.
- All four branch identities remain generic placeholders. This implementation does not activate product publication, commercial advertising, purchasing, payments, orders, fulfilment, or other regulated commercial workflows.
- The application remains dependent on a local running Next.js development server. No external services or hosted infrastructure were configured.
