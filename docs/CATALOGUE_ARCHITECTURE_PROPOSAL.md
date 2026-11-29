# Catalogue architecture and UX proposal

**Status:** Public catalogue and branch listing proposal remains pending client approval. The Mission 11 approval covers an internal product-information subset only.
**Scope:** This proposal describes future shared/branch listings, approvals, and imagery. The internal PIM model currently implemented under Mission 11 does not approve these public/commercial capabilities and does not enable public activity, order-taking, stock movement, or payment.
**Mission label:** this uses the user's current “Mission 04” designation. Existing historical Mission 04 entries elsewhere in this repository describe the earlier illustrative product-detail slice.

## 1. Existing application review

### Verified current implementation

- The public surface is a Next.js App Router storefront. Its interactive surface is `StorefrontExperience`; the server route loads its data before rendering it.
- The storefront data port is in `src/features/storefront/application/storefront-data-source.ts`. The feature owns the contracts; `src/data/development/development-storefront-data-source.ts` is the current in-memory adapter; `src/server/storefront.ts` is the composition point.
- Development data is in `src/data/development/storefront-fixtures.ts`. It contains four generic placeholder branches, generic demo categories, and five illustrative sample records that reference client-supplied concept images. No fixture is a verified product or listing.
- Branch catalogues currently have only a `branchId` and an empty `listings` array. A known placeholder gets its own empty snapshot; an unknown branch returns `null`. A catalogue listing identity has only a `productId` and currently has no price, availability, stock, or visibility state.
- The concept-image sample gallery is separate from branch catalogue data. The browser preview says the branch catalogue has no entries and the samples are not branch listings.
- Vitest component tests cover the branch selector through Testing Library. Playwright is configured for desktop and mobile, but the E2E directory previously had no browser journey. Playwright's package is present. The machine also has a system Chrome binary; Playwright-managed browser discovery did not find its expected browser metadata.
- Supabase, PostgreSQL, hosted services, and production credentials are not used by the active app. The proposal keeps all implementation local and behind the existing replaceable data boundary.

### Current implementation limitations

The current selector is public preview context only; it does not prove a person's branch membership or authorize protected reads. The existing sample cards are illustrative gallery content, not product master records. No catalogue management UI, durable writes, authentication, approval workflow, product taxonomy, or media asset workflow exists.

## 2. Recommended catalogue model

**Recommendation:** use two related aggregates: a shared organization-level product master and independent branch listings. Keep inventory as a separate branch-scoped module with a relationship to a listing or sellable product identity once the inventory rules are confirmed.

The separation supports one shared identity and content record while allowing each branch to make independently governed listing, price, visibility, merchandising, and availability decisions. A shared master edit must not silently overwrite a branch's listing decisions.

### Shared product master

The master is the canonical identity and reusable descriptive content for an item. Candidate responsibilities:

- Opaque product identifier and organization scope.
- Client-approved descriptive fields and localization, if needed.
- References to shared categories and typed attribute values.
- References to immutable media assets and the selected approved asset versions.
- Master review state, version, and attributable review history.
- Creation/update metadata and archive state.

The shared master should not store branch-specific price, availability, stock count, visibility, local promotion, or local sorting. Shared fields should be limited to content every branch is meant to reuse. Whether branches may override any descriptive field is an open policy decision; the default recommendation is no override until the client defines review and synchronization rules.

### Branch listing

A listing represents a branch's relationship to a shared master. Candidate responsibilities:

- Listing identifier, `branchId`, shared `productId`, and version.
- Branch-specific lifecycle and public visibility state.
- Optional branch-specific price data, once currency, tax, effective-date and rounding rules are confirmed.
- A relationship to inventory records or a sellable stock identity; never a browser-authored stock count.
- Availability only after its meaning and source are defined. Availability must not be inferred from a listing being visible or a stock value being positive.
- Branch-specific merchandising fields permitted by client policy, such as ordering or a reviewed local image selection.
- Attribution, review, and audit references.

Each branch's listing has its own values and lifecycle. No data model or UI should imply that price, availability, stock, or merchandising is identical across branches.

### Proposed domain shape (illustrative, not an approved schema)

These names show boundaries, not a database migration or a final list of fields:

```ts
type ProductId = string;
type BranchId = string;
type CategoryId = string;
type MediaAssetId = string;

type ProductReviewState =
  | "draft"
  | "submitted"
  | "changes_requested"
  | "approved"
  | "rejected";

interface SharedProduct {
  id: ProductId;
  organizationId: string;
  version: number;
  content: ProductContent; // client must define allowed fields and copy
  categories: readonly CategoryId[];
  attributes: readonly ProductAttributeValue[]; // definitions/types are unresolved
  media: readonly ProductMediaReference[];
  review: ProductReview;
  updatedAt: string; // UTC instant; actor and audit details are server-owned
}

interface BranchProductListing {
  id: string;
  branchId: BranchId;
  productId: ProductId;
  version: number;
  publication: "unpublished" | "published" | "withdrawn";
  branchContent?: BranchListingContent; // omit until overrides are approved
  pricing?: BranchPrice; // shape blocked on currency/tax/price decisions
  availability?: BranchAvailability; // semantics/source blocked on client decision
  inventoryReference?: string; // relationship only; inventory module owns quantity
  merchandising?: BranchMerchandising; // fields and marketing rules unresolved
  review: ListingReview;
}

interface ProductMediaReference {
  assetId: MediaAssetId;
  role: "primary" | "gallery" | "packaging" | "illustrative";
  approvedVersion: number;
}
```

`ProductContent`, `ProductAttributeValue`, `BranchPrice`, `BranchAvailability`, `BranchListingContent`, `BranchMerchandising`, and the review records intentionally have no concrete field definitions in this proposal. Their shape depends on client-supplied requirements. A generic JSON field should not become a way to bypass schema validation or review.

Recommended workflow rule: a branch listing cannot become publicly visible unless the shared master is approved, that branch's listing is approved, required media/copy checks are complete, and the applicable server-side publication/compliance gate permits it. A shared master revision after approval should create a reviewable new version and should not silently replace the previously approved version used by live listings. Whether a master revision suspends, preserves, or marks listings stale is a client decision; fail-safe recommendation is to mark affected listings “review required” and prevent publishing the changed version until reviewed.

## 3. Data-access contracts and module boundaries

When approved for implementation, put domain and application contracts under `src/features/catalogue/`. Keep provider-specific reads/writes under `src/data/<adapter>/` and select the adapter from `src/server/`. Do not import a database SDK from the catalogue feature or React components.

Candidate application operations:

```ts
interface CatalogueDataSource {
  listSharedProducts(query: ProductListQuery, scope: CatalogueScope): Promise<ProductPage>;
  getSharedProduct(id: ProductId, scope: CatalogueScope): Promise<SharedProduct | null>;
  getBranchListing(branchId: BranchId, productId: ProductId, scope: CatalogueScope): Promise<BranchProductListing | null>;
  saveProductDraft(input: SaveProductDraft, scope: CatalogueScope): Promise<SharedProduct>;
  submitProductForReview(id: ProductId, expectedVersion: number, scope: CatalogueScope): Promise<SharedProduct>;
  saveBranchListing(input: SaveBranchListing, scope: CatalogueScope): Promise<BranchProductListing>;
  submitListingForReview(id: string, expectedVersion: number, scope: CatalogueScope): Promise<BranchProductListing>;
  listCategories(scope: CatalogueScope): Promise<readonly Category[]>;
}
```

This is a discussion contract, not an instruction to implement these exact methods. The trusted `scope` must be resolved server-side from an authenticated principal, membership and explicit grants. It must never be accepted from an untrusted browser as proof of access. Head-office cross-branch operations should have a separately named, audited use case. Branch staff operations must validate both the existing record's branch and the requested new branch. Expected versions are recommended on writes to prevent unnoticed lost updates.

Approval operations should be use cases with explicit actor authorization, a required decision/reason where defined, state-transition validation, and an audit event in the same transaction as the state change. Do not expose “approve” as an unprotected adapter CRUD method. Avoid a catalog-wide generic save that can mutate master and branch listing data together without separate validation.

## 4. Catalogue management UX proposal

### Navigation and workspace framing

Use an authenticated operations workspace, separate from the public storefront. The current project has no identity system, so all screens below are planned and must not be presented as accessible staff functionality yet. The desktop experience can use a persistent left rail and compact global header; on mobile, use a compact top bar, a clear branch/workspace context, and a single-column flow with fixed, safe-area-aware action controls. Branch context is a scope indicator, not authorization; the server still resolves grants.

### Catalogue overview

**Desktop layout:** title and scope selector/context; search; filter chips for master review state, category and branch listing state; a table with identity, category, master status, branch listing coverage/status and last update; row opening into a product workspace. Coverage summaries must be derived from real records, never fabricated counters. Head office may see cross-branch coverage only through an explicitly authorized query. A branch user sees only authorized branch data.

**Mobile layout:** search and status filters at the top; each result becomes a compact card showing product identity, review state in text plus icon/color, and branch context; details open a full-screen editor. Filters remain keyboard-accessible, and the active scope is visible without relying on color alone.

**States:** loading skeleton, first-use empty state with the one permitted next action, no-results state with a clear filter reset, recoverable load error, and denied-scope state that does not reveal the existence of protected records.

### Create product

Use a staged draft flow: (1) identity and approved descriptive copy fields, (2) category/attribute values, (3) image and provenance selection, (4) review summary and save/submit action. Exact fields and validation are client-dependent. Saving a draft must not publish it. The summary shows which branches may be affected after approval only if the caller is authorized to see that information. Mobile uses a step-by-step full-screen form with persistent draft save; desktop uses a focused form pane and summary panel.

### Edit product

Show a versioned master record, current review state, last change attribution, and the impact on linked listings for authorized users. Editing an approved product creates a new draft revision; it must not mutate approved/live content in place. Present a field-level diff before re-submission. Do not imply an edit is live until the required review completes. On mobile, use a single-column editor and a clear unsaved-changes guard; on desktop, use editor plus diff/preview panel.

### Manage categories and attributes

Use a head-office-controlled taxonomy workspace only if the client assigns that responsibility. Show hierarchy or flat grouping according to client preference, category status, attribute definitions and usage. Attribute definitions need type, allowed values/range, requiredness, and version/effectivity rules. Category deletion should not orphan products; recommend archive/deprecate with a migration path rather than hard deletion. Branch users should not create global categories unless explicitly granted. No category labels or attribute values are seeded here.

### Upload and review media

Use an asset library with visible provenance class: **original product photograph**, **edited derivative**, or **AI-generated illustration**. Show a source thumbnail, permitted target usage, upload owner, rights evidence state, edit lineage, current approval state, dimensions, and accessibility text when supplied. Provide a side-by-side original/derivative comparison and a product-context preview. Do not silently convert an illustration into a product photograph or infer factual product attributes from pixels or package text.

### Assign products to branches

From an approved shared product, choose one or more branches that the current user is authorized to manage. Each selection creates or opens a distinct listing draft; it does not copy branch price, availability or stock from another branch. Head office may use a consolidated assignment matrix only after explicit authorization. Branch staff see their own branch scope. Empty, denied and duplicate-assignment states must be distinct and actionable.

### Manage branch-specific listing

Show shared product content read-only by default, with branch-specific fields in a separate section. Show price only after pricing rules are approved; show availability only with an approved source/definition; show inventory as a separate linked record or calculated view owned by Inventory. Merchandising controls remain limited to fields that pass the approved content policy. Mobile uses progressive disclosure and a sticky save-draft action; desktop uses two columns for shared identity context and branch listing controls. No quantity or price is inferred from another branch.

### Submit for head-office approval

Show a readiness checklist, field/media validation, outstanding evidence/review items, and an explicit submit action. Submission captures a version snapshot. Reviewers see the submitted version, side-by-side changes, source media, and relevant lineage. Approve, request changes, or reject only if the permission matrix permits it. The actual decision set, separation-of-duties rules, required reasons, and SLAs are open. On mobile, reviewer actions remain at the bottom with the decision description fully visible; on desktop, compare content and review trail side by side.

### Publish and unpublish

Publication is a separate branch-level action after required master and listing approval. Show branch scope, exact approved version, customer-facing preview, and any gate/validation preventing publication. Unpublish/withdraw must be attributable, auditable, and fail closed; its effect on existing orders or records is a later domain decision. Do not add schedule publishing, campaign copy, or commercial promotion controls until their rules are approved. An unpublish action should require a reason if the client chooses that policy.

## 5. Product image workflow proposal (“Visual Studio”)

The name remains provisional. Treat each uploaded or generated file as an immutable asset version; editing creates a derived asset with a parent reference. Keep asset bytes private to an authorized workflow until approval and publication rules are agreed.

### Provenance classes

1. **Original product photograph:** a camera/original capture supplied by the client or an authorized photographer. Preserve the received original without destructive changes. Record the uploader, capture/source details if provided, rights/consent evidence reference and date, checksum, media type and dimensions. Do not infer these details when absent.
2. **Edited derivative:** a crop, color adjustment, background cleanup, retouch, resize or other edit derived from an original or a prior derivative. Record parent asset/version and an edit manifest/tool/version where practical. Preserve the original and use a new immutable version for every derivative.
3. **AI-generated illustration:** a synthetic visual that is not evidence of the actual product. Store as a separate provenance type with generating tool/model and prompt/reference disclosure where permitted, creator, parent/reference assets, and review state. Visibly identify it as an illustration in staff review and, if ever published, in its user-facing context as required by approved policy. No AI generation feature is part of this proposal's implementation.

Do not allow an asset marked AI-generated to become “original product photograph” through a metadata edit. Changing provenance requires a new reviewed record and attributable evidence. Packaging text inside imagery is not a trusted source of product data.

### Review, approval and replacement

- Upload creates a quarantined draft asset with provenance and rights metadata incomplete until checked; it is not publicly accessible.
- Reviewer checks rights/authorization, image quality, intended use, product identity match where claimed, accessibility text, and policy restrictions supplied by client/legal review.
- Approval applies to an immutable asset version for a defined use/context; approval of one crop or use does not automatically approve all derivatives or all branches.
- Rejection or requested changes records actor, time, reason, and asset version. Re-editing creates a new version and repeats review.
- Replacement uploads a new version; it does not overwrite historical bytes or rewrite past audit evidence. A reviewer approves the replacement before a listing references it. Switching the active reference should be an atomic, audited operation. Preserve the previous reference for rollback/history where retention rules allow.
- Withdrawal removes the asset from new publication/use, with an explicit response plan for already published references. The client must define whether content is immediately hidden, whether prior snapshots are retained, and how legal holds/retention work.

Local prototypes can use temporary local fixtures only and must retain visible provenance disclosures. Do not implement file upload persistence or an AI service until the required access, storage, data-retention, and rights decisions are made.

## 6. Authorization, audit and compliance invariants

- The public branch picker is only customer preview context. It is not an operator membership token.
- Deny staff access by default. Derive scope from server-side identity, explicit branch membership, and separate head-office grants; never trust a browser-supplied role or branch ID.
- Check authorization for reads, mutations, media download/replacement, review decisions, publication, exports and any preview route. Review cross-branch response bodies and not-found behavior for information leakage.
- Keep master product content distinct from branch-owned listings. Enforce branch ownership server-side and in a future database adapter/RLS policy if one is selected.
- Audit create/edit, submit, approve/reject, assignment, branch listing changes, publication, image provenance/review/replacement, permission changes, and gate changes. Include actor, time, action, target/version, scope and safe reason/reference. Do not include credentials or unnecessary personal data.
- Keep commercial feature gates disabled. Approval of catalogue content is not legal permission to transact, advertise, fulfill, or accept an order.

## 7. Decisions and client information

### Blocks catalogue implementation

- Allowed public product fields/copy and required product attributes; localization and accessibility content, if required.
- Category ownership, category hierarchy, attribute model, and change governance.
- Whether branch listing copy/media overrides shared product content are allowed.
- Product and branch-listing approval roles, transitions, separation-of-duties, rejection reasons and audit requirements.
- Branch listing meaning of availability and its source; exact relationship to inventory.
- Pricing currency, precision, tax, effective dates, discounts and price approval; no price field should be implemented as operational before these are settled.
- Which branches/entities may publish which product information and what legal/compliance review is required. The commercial and advertising gates remain disabled regardless of UI approval state.
- Media rights evidence, permitted storage/access, retention, publication use, review owner, AI disclosure policy, and replacement/withdrawal treatment.
- Authentication, branch membership, head-office grants and role matrix before staff screens expose protected data or mutations.

### Can use configurable defaults after product approval

- Opaque IDs; UTC timestamps; page-size and basic sort defaults; asset max dimensions/file formats; upload size caps; review reminders; and draft autosave interval may be configuration, not business policy. Security limits and safe defaults should be conservative.
- Proposed default: save as unpublished draft; no automatic publish; no inherited branch price/availability/stock; no destructive media replacement; no self-approval for sensitive changes unless client explicitly approves a role model; optimistic version checks on edits.
- These are recommendations. Confirm thresholds and exceptions before release; they must not be silently hard-coded as client policy.

### Can remain provisional

- “Visual Studio” name, screen navigation labels, provisional colors/type/brand art, and early desktop/mobile interaction prototypes.
- Internal asset provenance vocabulary may be refined, but the distinction between a real product photograph, edited derivative and AI illustration must be retained.

### Must come from the client

- Actual branch names/IDs and legal/entity relationships; actual product names, approved copy, categories, attributes, photos and product-to-branch assignments.
- Prices, currency, stock, availability, business rules, claims, operating policy, permissions/evidence, reviewer identities and applicable publication restrictions.
- Rights/consent documentation for each image and the required legal/compliance evidence and approver.

## 8. Risks and trade-offs

| Risk | Proposal response | Remaining decision |
|---|---|---|
| Shared content changes affect multiple branches | Version masters and show linked-listing impact; review new versions | Whether listings become stale or retain old approved snapshot |
| Branches need local flexibility but create content drift | Separate local listing contract; prohibit overrides by default | Which fields can differ by branch |
| Availability could be confused with stock | Separate availability source from inventory movement/balance | Client definition, data source and update frequency |
| Price copied across branches causes financial errors | Store price on branch listing; never inherit implicitly | Currency/tax/precision, price authority and approvals |
| Approval status becomes a proxy for legal permission | Keep content review and regulated feature gates separate | Which legal checks apply to each public field and branch |
| AI or edited imagery is mistaken for product evidence | Immutable provenance and visible source labels | AI disclosure, public use, rights and retention policy |
| Head-office convenience broadens access too far | Explicit cross-branch grant and audit | Role catalog, grant authority and reporting scope |

## 9. Approval gate and next implementation sequence

No catalogue management UI, schema migration, asset upload integration, approval mutation, publication flow, or production product fixture is implemented by this proposal. Following product approval and answers to blocking decisions, recommended implementation order is:

1. Approve product/listing boundaries, minimal shared fields, permissions, and content workflow.
2. Define domain types and validation tests, then a deterministic local-only adapter with empty state or explicitly synthetic fixtures.
3. Build read-only catalogue overview and product detail with branch-scope tests.
4. Add draft create/edit and category governance only after their policies are agreed.
5. Add asset provenance/review workflow and branch listing editing.
6. Add approval and publication with authorization, audit, and fail-closed compliance checks.
7. Only later, separately approve local persistence and any backend/provider choice.

## 10. Browser investigation and E2E result

The earlier browser-control attempt changed or displayed a native `<select>` value without reliably driving the hydrated React event handler. A deterministic Playwright test was added; it selects a known placeholder branch and asserts the selected value, branch status, branch catalogue heading and empty state on desktop and mobile. After isolating the E2E server output, both desktop and mobile projects passed.

The first test run reproduced a real verification issue: both projects observed the native select value change while the React UI stayed unselected. Browser console output showed failed Next.js HMR WebSocket handshakes and missing development assets. The E2E config was reusing the storefront's existing port 3000 server, while a production build had also run against the same `.next` directory. This caused the stale development server to serve SSR HTML without a functioning client bundle; the React selector therefore never hydrated. This was not a defect in the select handler itself.

The E2E config now starts its own local Next dev server on port 3100 by default (override with `PLAYWRIGHT_PORT`) and writes to the isolated, ignored `.next-e2e` directory. This allows it to run beside the user-facing preview on port 3000 without sharing Next's dev lock or build artifacts. It can use the already-installed system Chrome only when `PLAYWRIGHT_USE_SYSTEM_CHROME=1`; the default remains Playwright-managed Chromium. Verified result: desktop Chrome passed; mobile Chrome passed (2 total).
