# Product definition

## Evidence and scope

This product definition incorporates the user-provided “Nguni_Kush Product Definition, Platform Architecture & Ordered Build Prompts” baseline and the approved Missions 01–03. The supplied baseline describes itself as initial and explicitly leaves the legal entity, branch addresses, catalogue, authorisations, provider approval and fulfilment arrangements to be verified. Its Supabase recommendation is superseded for current implementation by the user's later local-first direction: local development is active and Supabase/PostgreSQL remain deferred, optional future backend choices. The supplied text is 570 lines and ends with a suggested table list; it does not contain separate ordered build prompts despite its title.

### Confirmed requirements

- The application is for Nguni_Kush and serves four independently operated branches under one organisation, with a central head-office administration system.
- The supplied product baseline identifies the market as South Africa and the business model as one operation across four physical dispensary locations. It does not establish a legal entity or verified location identities.
- The application is a modular monolith using Next.js App Router, React, and TypeScript. Business modules use replaceable data-access interfaces.
- Branch-level access must be enforced by server-side application logic and the active data adapter. If a database is selected later, its policies must preserve those scopes. Head-office access must be explicit and support consolidated reporting.
- Planned module areas include storefront/branch selection, branch operations, catalogue/listings, inventory, orders, payments, head-office administration, promotions, reporting, accounts/permissions, audit, and image management with a proposed “Visual Studio.”
- Vitest is the planned unit/component test runner; Playwright is the planned end-to-end test framework.
- Local-first development is active; no Docker/container runtime, hosted database, external service, real credential, GitHub remote, or production host is required. Current storefront records are explicitly temporary development fixtures.
- Regulated commercial functions must remain disabled until the applicable permissions and legal requirements have been verified. No legal approval may be assumed or claimed.
- The customer experience should follow the supplied premium botanical reference: restrained deep green, charcoal and warm neutral surfaces, purposeful navigation, image-led product hierarchy, rounded surfaces and responsive app-like behavior. The reference informs styling, not permission to fabricate real product imagery or enable cart/checkout.
- On 4 December 2026, the client directly requested a full customer and workspace visual refresh using the supplied Nguni_Kush logo provisionally, with restrained influence from its forest, olive, brass and cream tones. This supersedes the prior Mission 13B dark customer direction for visual styling only; it does not change module permissions, business facts, data contracts or compliance gates.
- On 24 November 2026, the client supplied six Nguni_Kush visual references and selected the logo artwork for provisional local preview use. The client subsequently requested that the product/packaging images be seeded as local development concept fixtures. They are not verified catalogue records: names, attributes, availability, prices, embedded packaging claims, rights, and publication approval remain unconfirmed and must not be repeated as facts.
- The supplied baseline proposes a customer marketplace, branch operating system and head-office command centre, with branch-specific catalogue/availability, traceable inventory and finance, explicit role permissions, and an internal image-preparation workspace termed “Visual Studio.” These are product scope/plans; they are not implemented business features.

### Assumptions and recommendations (not client decisions)

- Branches are modeled as locations within one organisation and one shared application/database. This is the approved architecture recommendation, not a decision about legal entities or accounting structure.
- Each branch-owned record will carry a branch scope; users will receive explicit branch memberships, while authorized head-office users may receive cross-branch scope.
- A single deployment is preferred initially. Whether particular modules later need separate services is not established.
- The supplied brief calls the proposed image-preparation workspace “Visual Studio”; the detailed workflow and final naming remain to be confirmed before implementation.
- The supplied logo is used provisionally and can be replaced; it is not recorded as final identity approval.
- The supplied brief recommends a PWA and Supabase services. PWA scope is not yet selected; Supabase has been explicitly deferred by the user's subsequent local-first instruction.

### Unanswered questions

- What are the branch names, locations, time zones, contact details, operating hours, and legal/business relationships?
- What products and services exist, and what information may be published for each?
- Which jurisdictions apply? What evidence of permissions, responsible parties, age controls, advertising restrictions, record keeping, retention, and review dates must be supplied?
- Which users and roles exist at each branch and at head office? Can staff work across branches? Who may grant or revoke those permissions?
- What customer account, age/eligibility, privacy, consent, and data deletion rules apply?
- Is branch operation required to continue during internet outages? If so, which tasks may be performed offline and how are conflicts resolved?
- What order lifecycle, availability, reservations, fulfilment methods, cancellation, refund, and customer notification rules are required?
- What inventory counting, adjustments, transfers, wastage, negative-stock, and reconciliation rules apply?
- What currencies, payment methods, tax treatment, pricing rules, discount limits, accounting exports, and financial reporting definitions apply?
- Which payment or delivery providers, if any, are approved and available for the applicable business activity?
- Is the supplied logo approved as the final identity? What product photography, fonts, tone, languages, and accessibility targets should complete the system?
- What reports, metrics, approval flows, audit retention, and exports does head office require?
- Who owns product images and copy? What are the rights, moderation, approval, and retention workflows for the proposed image studio?

## Product users and outcomes

The following user groups are implied by the approved module plan; detailed personas and workflows remain open:

- **Customers:** eventually discover permitted public information and, if enabled after verification, use approved commercial flows.
- **Branch staff:** eventually manage only the tasks and records assigned to their branch.
- **Head-office staff:** eventually administer explicitly granted cross-branch functions and consolidated oversight.
- **Administrators:** manage accounts, roles, configuration, and audit access according to an approved permission model.

The foundation does not implement these outcomes. It establishes a safe architecture and local development base for later, approved modules.

## Mission 06 local organisation and branch management

The head-office profile view and settings form now read/write one provisional local organisation record. The head-office branch directory is searchable and links to editable branch profiles. Branch forms support user-entered name, address, contact details, optional weekly hours, and administrative active/inactive status. Branch workspace settings and head-office detail pages share the same branch record. Successful edits are reflected in head-office summaries, branch workspace context, and active customer branch selection; customer pages receive branch IDs and display names only.

The local SQLite adapter records profile changes in an append-only local audit table. Mission 08 adds a local authenticated actor to new management edits and a separate append-only access audit log. Earlier unauthenticated local audit records are retained as local history. This does not implement production audit retention or official operating hours. Administrative branch active/inactive controls customer branch-picker visibility only and never enables regulated features. All commerce and regulated publication remain disabled.

## Planned modules and boundaries

| Module | Intended responsibility | Current status |
|---|---|---|
| Public storefront and branch selection | Public-facing discovery and branch context; later commercial behavior must pass compliance gates | Local non-commercial preview implemented with placeholder data; real content and commercial behavior inactive |
| Branch operations and dashboards | Branch-scoped operational work and status views | Planned |
| Product catalogue and branch listings | Shared product concepts and branch-specific availability/content | Planned; no products invented |
| Inventory and stock movement | Traceable stock state and movement history | Planned; all policies open |
| Orders and fulfilment | Order lifecycle and permitted fulfilment workflows | Planned; commerce disabled |
| Payments and reconciliation | Payment integration, ledger references, and settlement review | Planned; no provider selected |
| Head-office administration | Explicit cross-branch configuration, staff/access oversight, and reporting | Local organisation/branch and provisional staff/access workflows implemented; client production role model and authoritative reporting remain open |
| Promotions and merchandising | Content presentation and any approved promotion workflows | Planned; regulated marketing disabled |
| Reporting and financial oversight | Branch and consolidated reporting | Planned; metric definitions open |
| User accounts, roles, and permissions | Identity, membership, grants, and revocation | Local development staff, identity, role, permission, membership, session and access-audit slice implemented; production identity and policy open |
| Audit trails | Attributable records of sensitive changes | Local SQLite organization/branch audit and append-only access audit implemented; production retention and governance open |
| Product image management (“Visual Studio,” proposed) | Possible asset preparation, review, and publishing workflow | Proposed; name and workflow unconfirmed |

## Mission 05 application shell

The local application now has three navigable experiences: customer preview, branch management preview, and head-office preview. The management shell includes interface routes for branch overview/settings/staff/records/media/activity/compliance and head-office overview/branch directory/details/settings/roles/approvals/compliance/audit/reporting. All use clearly identified development fixtures and empty states where no approved data exists.

The organization and branch screens and Mission 08 staff/access screens perform local development mutations behind local authentication and server-side permission checks. Mission 09 adds local internal governance records, evidence metadata/files, internal review and notifications behind the same development-only trust boundary. Local authentication is not production-ready. Branch selection remains preview context only. Reporting remains a shell. No real customer or regulated catalogue data is present. No commercial workflow was added.

Modules should communicate through typed application/domain interfaces and database transactions where needed. Do not create separate services or allow one module to bypass another module's authorization rules without an approved architecture decision.

## Compliance feature gates

The initial code contains a hard-disabled registry for regulated commercial capabilities. Future implementations must retain fail-closed behavior across UI, server actions/API, background work, database policies, and external integrations.

At minimum, explicit gates are required for catalogue purchase/checkout, order acceptance, inventory movement, payment capture/refund, fulfilment, and commercial promotions. A mock screen or seeded test is not evidence that a gate may be enabled.

Before a gate can be enabled, the client must provide and approve the applicable permission/legal evidence, covered entity and branches, responsible approver, restrictions, and review date. Engineering records that evidence reference and implements the approved controls; engineering does not determine legal sufficiency. Public informational content also requires client/legal review where applicable. No statement in the application or docs should imply that legal approval has been established.

## Mission 02 foundation scope (historical)

Included: constitution, documentation, Next.js project shell, provisional design tokens, a static non-commercial foundation screen, a fail-closed gate helper, and initial test/build/lint/typecheck configuration.

At that stage, customer accounts, product data, branch data, inventory, ordering, payments, promotions, operational dashboards, admin console, hosted services, real credentials, production hosting, and any claim of production readiness were excluded.

## Mission 03 storefront scope

Implemented: a responsive non-commercial customer storefront preview; four generic placeholder branches; generic sample category filters; illustrative product cards; loading, error, and empty states; a replaceable read-only data-source interface; and a deterministic in-memory fixture adapter. Mission 04 replaces the temporary card disclosure with a dedicated illustrative detail route.

Still excluded: verified product/catalogue records, branch availability, prices, inventory, authentication, financials, inventory operations, purchases, payments, order acceptance, delivery, collection, commercial advertising, hosted services, and production readiness. Later user-supplied concept imagery is separately identified in Mission 05.

## Mission 04 illustrative product details

Implemented: read-only lookup by product identifier through the existing storefront data-access interface; a dedicated `/products/[productId]` deep-link page; an unknown-ID not-found response; and a detail layout that reiterates that content is illustrative and has no price, availability, product claims, or commercial actions. Product imagery was added later as local concept fixtures in Mission 05. Mission 06 adds the primary in-context dialog interaction. The local fixture adapter remains the only configured adapter.

The detail page is interface scaffolding only. It does not define the future catalogue schema, product attributes, permitted public copy, imagery rights, or legal review policy. No commercial gate is enabled and no real item information has been added.

## Mission 07 branch catalogue foundation

Implemented: a branch-scoped read contract, an application lookup routed through the configured data adapter, and server-side composition that supplies per-branch snapshots to the storefront. The development adapter returns a distinct empty catalogue for each of the four generic placeholders, and returns no result for an unknown branch. The UI shows a clear empty state for the selected branch and labels the concept-image gallery as separate from branch listings.

This does not establish actual catalogue membership, product availability, stock, pricing, or branch-specific business rules. No commercial flow is implemented or enabled. Listing identities are reserved as the minimum future contract shape and are not currently populated.

## Catalogue architecture and UX proposal

The client requested a proposal before catalogue-management implementation. The [catalogue architecture and UX proposal](CATALOGUE_ARCHITECTURE_PROPOSAL.md) recommends an organization-level shared product master and independently managed branch listings, with separate inventory relationships and fail-closed public publication. It includes proposed domain/data contracts, responsive management screen designs, image provenance/review/replacement workflows, risks, and client decisions grouped by implementation impact.

Status: proposal only. It adds no approved schema, live product data, price, category, branch assignment, image upload, AI generation, staff permission, approval mutation, publication workflow, or commercial feature. Client review is required before implementation.

## Mission 05 local concept image fixtures

Implemented: five client-supplied product/brand images converted to local WebP files and attached to generic illustrative fixture entries through the existing data boundary. Storefront cards and detail pages show the supplied imagery with a clear “client-supplied concept image · details unverified” disclosure. The fixture names and descriptions remain generic.

These are local interface fixtures only. Embedded packaging text is not verified product data, and these images do not establish identity, authenticity, rights, availability, product claims, legal permission, or approval for publication. No price, inventory, purchase, payment, order acceptance, fulfilment, or commercial advertising behavior is enabled.

## Mission 06 read-only product experience card

Implemented: sample title and detail controls open a native accessible dialog, presented as a full-screen sheet on narrow screens and a centered panel on wider screens. Closing returns to the same storefront state and scroll context. The standalone detail route remains available for direct links. This interaction contains no transaction controls and does not change the local-only, unverified status of the concept images.

## Mission 09 local governance workflow

Implemented for local development: configurable empty compliance categories; organisation- and branch-scoped records; local revisions; date fields; archive/restore; evidence upload with signature/size checks, private retrieval and version history; review assignment, change requests, resubmission and internal decisions; audit history; and persistent in-app notifications. Branch access is checked against current local identity grants and stored scope. Local role grants are provisional.

Internal workflow states do not establish legal compliance or authorization. Evidence is not verified as sufficient, authentic, current, or legally applicable. The 15 MiB file cap and 30-day notice horizon are technical development defaults only. Production evidence, category, authority, reviewer, privacy, retention, and notification rules are open for client/legal decision. No workflow exposes a legal/commercial capability switch.
