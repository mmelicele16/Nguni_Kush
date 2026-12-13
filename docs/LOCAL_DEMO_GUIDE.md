# Nguni_Kush local demonstration guide

This guide describes the current local development application after PR #27 on 7 December 2026 (main commit `1c76341`). All accounts, branches, catalogue entries, prices, stock records, carousel slides and orders used for demonstration are local synthetic records. Nothing here activates commercial operations or represents production readiness. The full System Chrome Playwright suite passed 51/51 at the previous full-regression checkpoint; post-PR #27 focused navigation and responsive tests also passed. See `DELIVERY_ROADMAP.md`, `ENGINEERING_BACKLOG.md`, and `ACCEPTANCE_CRITERIA.md` for exact evidence and remaining manual checks.

## Prerequisites and startup

Use the installed Node.js and npm versions from the project environment. No Docker, Supabase, hosted database, GitHub, payment provider or other service is required.

From PowerShell in `C:\Projects\Nguni_Kush`:

```powershell
npm ci
npm run db:seed
npm run dev
```

Open **http://localhost:3000**. If another local app uses that port, Next.js may report a different port at startup; use the exact URL printed by `npm run dev`. Keep the terminal open while using the app. Stop the server with Ctrl+C.

## Local database initialization

The server uses SQLite through the libSQL client. On first database access, the application creates `.local/nguni-kush-development.sqlite`, applies the numbered forward-only migrations in `src/data/sqlite/migrations/`, and seeds missing generic organisation and branch placeholders. `npm run db:seed` repeats the deterministic seed operation safely: existing branch edits, inventory movements and quantities, accounts, baskets and simulated orders are preserved. There is no dataset reset or delete-all action in this console.

Local database and uploaded-media files stay under the ignored `.local/` folder (unless a developer has set a different local path). The administration diagnostics show schema/migration status and storage sizes but do not expose filesystem paths or environment values. Take local backups manually before any operation outside the documented idempotent seed procedure.

## Local identity and secure credential provisioning

There are no default passwords in the application. On a new local database, open `/sign-in` and create the one-time system administrator using a password of at least 14 characters. Store that password in the developer's password manager; it cannot be retrieved from the password verifier.

To create the proposed local preview accounts that are missing from the current database, open a separate PowerShell window in the project root and run:

```powershell
$env:NODE_ENV = 'development'
npm run db:provision-local
npm run db:retrieve-credentials
```

The provisioner skips existing usernames and does not change their passwords, roles or access. Newly generated credentials are stored in an encrypted, Git-ignored, one-time local bundle protected for the current Windows user, then displayed once by the retrieval command. Run retrieval in a private terminal and do not paste, screenshot, commit or send the displayed values. The bundle is removed after retrieval. Existing account passwords are never stored or recoverable. The provisioner refuses non-development mode.

Proposed identities are `customer@ngunikush.test`, `client@ngunikush.test`, `store@ngunikush.test`, `admin@ngunikush.test` and `headoffice@ngunikush.test`. The script provisions missing entries only; confirm existing role and branch assignments in `/admin` before a demonstration.

## Workspace entry routes

| Experience | Route | Access |
| --- | --- | --- |
| Customer storefront | `/` | Public local preview |
| Explore neutral demonstration merchandise | `/merchandise` | Public browse; local customer identity required for a test basket |
| Branch directory and detail | `/branches`, `/branches/{branchId}` | Public placeholder information only |
| Account and available workspaces | `/account`, `/workspace` | Local sign-in required |
| Local sign-in | `/sign-in` | Local development identity only |
| Branch workspace | `/branch?branchId={branchId}` | Account must be assigned to that branch or have explicit head-office scope |
| Branch inventory | `/branch/inventory?branchId={branchId}` | Assigned branch and `inventory.read`; mutations require `inventory.manage` |
| Head-office console | `/head-office` | Explicit head-office role and relevant permissions |
| Head-office carousel manager | `/head-office/hero-carousel` | Head-office scope and carousel permission |
| Head-office simulated order inspection | `/head-office/simulation-orders` | Head-office scope and `simulation.orders.read` |
| Local administration | `/admin` | Local system-administrator role; not a head-office superuser |

The shared head-office navigation filters destinations by server-resolved permissions. The branch navigation includes only authorized branch modules. Workspace switches and hidden links do not grant access. Signing out is available in the account control on authenticated workspaces.

## Local account and permission matrix

All role names and grants are provisional development definitions. Administrators must assign only the minimum needed for the demonstration.

| Identity / role | Intended local access | Explicit boundary |
| --- | --- | --- |
| `customer@ngunikush.test` / Customer preview | Storefront, synthetic merchandise basket, simulated checkout outcomes and own test order history | Cannot inspect management reports, branch records or another identity's basket/orders |
| `store@ngunikush.test` / Branch operator | Assigned development branch workspace and its permitted read/operational preview modules | Limited to explicitly assigned branch; not head office |
| Branch manager role | Assigned branch management, staff/content/media/compliance interfaces and neutral inventory controls allowed by current grants | Branch scope is checked per request; no cross-branch access by branch ID manipulation |
| `headoffice@ngunikush.test` / Head-office administrator | Organisation-wide workspace modules including branches, staff, roles/grants, approvals, governance, reporting, product information, Visual Studio, inventory, carousel and simulation report where its permissions are enabled | Explicit head-office role scope; local development identity only |
| `client@ngunikush.test` / Read-only auditor | Read-only audit/report and internal review visibility available under assigned grants | No write or approval authority unless separately and explicitly granted; no customer basket access |
| `admin@ngunikush.test` / System administrator | Local account status, staff records, branch memberships, provisional role assignments/grants, safe diagnostics and fixture verification | Deliberately has no implicit head-office scope or access to organisation/branch business workspaces; cannot assign the system-administrator role or change its grants |

The exact current permission set is visible in **Local administration → Role assignments and permission grants**. `store@...` is initially an operator preview, not automatically a branch manager. To exercise branch manager controls, use `/admin` to provision a separate synthetic staff identity, assign the `branch-manager` role and only the required placeholder branch. Never elevate the current system administrator to gain business access.

## Demonstration dataset inventory

- One provisional organisation and four generic branch placeholders. No actual identities, addresses, contact details, hours or location facts are represented.
- 9 demonstration records copied from the ngunikush.co.za demonstration site (Pre-rolls, Edibles, Merch), each with a concept image and a price in coins. Pre-rolls and edibles are display-only behind the regulated gate; only the Cap and T-shirt can be added to a test basket. Earlier synthetic items are retired.
- Four neutral informational carousel fixture slides. They are local fixtures and are not regulated-product promotions.
- Branch-specific neutral merchandise inventory ledgers initialized at zero; any later quantity change is a synthetic, attributed movement.
- Local test baskets and isolated synthetic test orders created only by the customer simulation. Simulated outcomes do not create business sales, payments, inventory reservations, delivery or fulfilment records.
- Local identity and staff records are synthetic. Do not enter real customer or employee data.

In `/admin`, **Development dataset** shows current persisted counts. **Verify / seed fixtures** adds only missing development fixtures and preserves edits and test records. It cannot reset the database.

## Customer testing journey

1. Sign in as `customer@ngunikush.test` using the locally retrieved credential; confirm the profile identifies the customer-preview role.
2. Open **Explore** or `/merchandise`, choose a placeholder branch, search/filter/sort the neutral fixture catalogue, and open a product detail.
3. Add a synthetic item to the test basket. Open `/basket` and change quantity or remove it; the server recalculates synthetic totals.
4. Continue to `/checkout`; use a demonstration label and an email ending in `.test`. Choose a courier or collect-in-store delivery (simulated), then a simulated success, failure or cancellation outcome, or a manual EFT. No real payment is attempted and no address is collected.
5. Open `/orders` and the individual test order. The test order belongs only to the signed-in identity. A failure or cancellation intentionally preserves the basket for another local exercise. A successful order shows a delivery timeline that head office advances (see the head-office journey).

## Branch manager testing journey

1. Sign in with a synthetic identity assigned to exactly one branch and the `branch-manager` role.
2. Open `/workspace`, choose the assigned branch, and confirm its placeholder identity in the workspace header.
3. Review branch overview, settings, assigned staff, internal records, media, activity, compliance, product-information and inventory destinations visible to that role.
4. For inventory, use only the neutral merchandise fixtures. Add a receipt or adjustment with a clear synthetic reason; inspect the append-only movement history.
5. Try another placeholder's direct branch URL in a separate test session. It must be denied unless that branch is explicitly assigned.
6. Sign out from the account control. This local role preview is not production authentication or an employment policy.

## Head-office testing journey

1. Sign in as `headoffice@ngunikush.test`; select the head-office workspace from `/workspace` if it is not the default.
2. Visit `/head-office/branches`, open each generic branch detail, and review settings without adding real business information.
3. Review organisation settings, staff, roles and permissions, approvals, compliance, audit history, reporting, internal content, product information, neutral inventory, media, Visual Studio, `/head-office/hero-carousel`, and `/head-office/simulation-orders`.
4. Use only synthetic or client-approved local test material. Internal approvals are workflow states and do not establish legal status or public/commercial authorization.
5. Confirm a branch-only identity cannot open head-office pages or read cross-branch data through API requests.
6. Open `/head-office/simulation-deliveries` and move a paid test order through dispatch, a failed attempt, retry and delivery (or ready for collection and collected). Manual-EFT orders start only after `/head-office/simulation-payments` verifies the payment. All of this is simulated; nothing is shipped.

## Administrator testing journey

1. Sign in with `admin@ngunikush.test` and open `/admin` (also reachable from the local workspace switcher where present).
2. Use **Local accounts** to create or inspect synthetic staff accounts, change active/disabled status, assign provisional roles and assign branch memberships. Existing sessions are invalidated when an account is disabled.
3. Use **Role assignments and permission grants** to configure non-system provisional roles. The bootstrap system-administrator role is reserved and cannot be assigned or edited. Avoid granting more access than a test requires.
4. Review **System configuration** for app/schema versions, migration status, storage usage and disabled commercial gates. This section omits environment values, paths and secret material.
5. Review **Development dataset** counts. Run **Verify / seed fixtures** only when missing development records need to be restored; it is idempotent and never clears user-created local records.
6. Review **Administration audit history** for account, permission and security events. Sensitive event payloads are not displayed.
7. The system administrator is intentionally isolated from head-office business data. Sign out and use the separately authorized head-office account for that workspace.

## Known limitations

- Everything here is local development data, local SQLite persistence and replaceable development identity. It is not production identity, a shared multi-user deployment, a hosted backup, or production-ready administration.
- Supabase/PostgreSQL, container runtimes, hosting, GitHub synchronization, payment services and external storage are deferred and not required for local work.
- Branches, merchandise, pricing, stock, accounts and reporting are synthetic placeholders. No actual business catalogue, product price, stock record, legal permission or policy is confirmed.
- Commercial cannabis catalogue, purchases, payments, order acceptance, promotions, delivery, collection and fulfilment remain disabled. Neutral simulated orders are isolated test records only.
- Local account passwords are not recoverable. Newly generated credentials are retrieved once from the protected local vault; do not store them in this repository.
- The client has not supplied all production role, privacy, retention, legal/compliance, pricing, tax, fulfilment, and operational policies. See [`OPEN_CLIENT_DECISIONS.md`](OPEN_CLIENT_DECISIONS.md).
- Accessibility, illustrative-image performance, development indicator polish, hydration warning, and protected PDF/Visual Studio accessibility/performance checks remain in [`ENGINEERING_BACKLOG.md`](ENGINEERING_BACKLOG.md).
- Playwright screenshots, when captured, are written under the ignored `.local/verification/` paths and remain on this machine.
- Native Chrome page zoom at 200% has not been manually verified. This remains an explicit accessibility check and is not covered by responsive viewport emulation.
