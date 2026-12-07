# Open client decisions

These items need client input before the relevant module is designed or enabled. They are intentionally not filled with invented defaults.

## Development decisions and release boundaries

The client approved a local development direction for application-shell work. These approved development assumptions permit interface and non-operational fixture work; they do not settle production policy.

### Approved development assumptions

- Continue the existing Next.js App Router, React, TypeScript application and replaceable data-access boundary.
- On 4 December 2026, the client directly requested a visual reset across the customer and management experiences, using the supplied Nguni_Kush mark provisionally and a restrained palette influenced by its forest, olive, brass and cream tones. This approves the current local visual direction only; it does not establish final brand identity, image rights, public claims, or production policy.
- Use one provisional organisation and four generic development branch placeholders. Their names and locations are not business facts.
- Keep customer, branch-management, and head-office experiences separate. Branch switching is preview context only and is not authentication or authorization.
- Make settings configurable in future modules instead of hardcoding business policy. Content workflows are draft-first.
- Keep regulated capabilities fail-closed; use only local development staff identities/access records and non-operational fixtures. Implement no real commercial transactions, client employee records, or regulated publication.
- Use local fixtures only; no Docker, Supabase, external service, hosted database, GitHub, or hosting is required.
- Use Node.js built-in SQLite for the local organisation/branch edit slice. Its file, four generic placeholders, and local-only audit events are development state, not a production data decision.
- Mission 08 adds a development-only local identity and access-control slice on SQLite. Its administrator bootstrap, provisional roles/permissions, staff entries, passwords, sessions, and audit events are local test/development data and do not settle production identity or employment policy.
- Mission 09 adds local-only internal governance records, configurable categories, private filesystem evidence, internal review transitions, audit history, and in-app notifications through SQLite migration 005. Categories and records are not seeded with invented client information. Internal acceptance is not evidence of legal authorization and does not activate commercial capabilities.
- Mission 09 development defaults include a 15 MiB maximum upload size and a 30-day date-notification horizon. They are technical local defaults, not client-approved retention, evidence, or compliance policy.
- Mission 11 approves local implementation of internal-only product information records, configurable classifications, internal review, and branch reference associations. These are development defaults with neutral records only; internal acceptance is not public approval.
- Mission 12 approves a local-only Visual Studio extension to the existing media store: configurable internal asset collections, metadata/provenance, technical image constraints, non-destructive Canvas derivatives, version relationships, exact-byte duplicate detection, and internal review. These development workflows do not approve images for public or commercial use.
- The “Corporate brand materials” collection is an empty provisional container only. It does not establish client-approved logo files, colors, typography, imagery, claims, or usage rights. The supplied Nguni_Kush logo remains provisional; any concept artwork remains unverified.
- Mission 13B adds a local-only `customer-preview` no-permission role and a proposed local identity matrix in `docs/MISSION_13B_IMPLEMENTATION.md`. This mapping is for developer testing only. It does not approve customer-account policy, auditor scope, system administration, or production role assignments.
- Mission 13B migration 011 limits the one-time local system administrator to identity and role administration. It does not grant head-office business scope; a separate head-office role is required.
- Mission 13B.3 adds forty neutral synthetic merchandise records, individually illustrated for local demonstrations, and branch-scoped zero-initialized inventory rows. These records are not client products, stock, prices, or an approved operational inventory model.

### Unresolved production requirements

- Legal entities, actual branch identities and locations, and their operating/accounting relationships.
- Production authentication provider, MFA, account recovery, role definitions and permissions, branch membership governance, head-office grants, and approval authority. The Mission 08 local-only implementation is not a decision on these production requirements.
- Privacy, customer data, consent, retention, deletion, audit access, and export rules.
- Configurable settings inventory, who may change each setting, review/effective-date rules, and branch inheritance/override behavior.
- Definitions and permissions for reports, records, staff directory fields, media rights, and audit history.
- Final brand identity, approved public copy, accessibility targets, and language support.

### Module-specific implementation dependencies

- Management screens may be built as read-only or draft-only local interfaces with explicit empty fixture states.
- Production staff records, internal records, approval actions, compliance evidence, and reports require client-approved semantics, data-access operations, permissions, validation, audit behavior, retention, privacy rules, and acceptance criteria. Mission 09 provides only replaceable local development contracts and workflows; production semantics and authorization remain open.
- Local governance workflows are development-only. Their configurable categories, record model, reviewer role defaults, state transitions, file-type/size checks, and date notifications demonstrate technical paths; the client must approve real categories, required evidence, reviewer authority, timelines, record retention, notifications, and applicable legal mappings before production use.
- Public catalogue and branch listings remain subject to the categorized dependencies in [the catalogue proposal](CATALOGUE_ARCHITECTURE_PROPOSAL.md), including product/listing ownership, public review, media rights, and branch rules. Mission 11's internal PIM does not depend on or resolve these client choices.
- Customer branch details must not project internal branch settings into public pages until the client defines which fields are public and grants an explicit publication/review workflow. Mission 13B keeps address, contacts and operating hours private when no such public authorization field exists.
- Mission 13B's inventory route and interface are neutral local technical fixtures only. The stock-movement policy, count approval, unit of measure, lot/expiry tracking, transfer rules and production branch access model remain unresolved. These screens cannot be reused as actual regulated stock or distribution functionality without a separately approved design.
- A local account demo is not customer identity. The proposed five demo names and provisional role mapping may be used only on a private disposable local database; production identities, account lifecycles, MFA, recovery and identity-provider choice remain open.
- The informational carousel, neutral 40-record catalogue fixture and isolated simulated-order lifecycle requested in Mission 13B are implemented locally and covered by the current regression suite. This does not constitute client approval of carousel copy/images, product content, a commercial catalogue, or a real order lifecycle. Real business publication and sales remain blocked by the production requirements and commercial activation blockers below.
- Future production use of digital assets depends on client-supplied asset ownership/license evidence, approved corporate brand standards, media retention/replacement rules, reviewer authority, image disclosure rules, and any accessibility/performance requirements. A technical image check or internal acceptance is not rights verification or legal approval.
- Mission 12's supported browser-image formats, local byte/dimension/pixel ceilings, PNG derivative output, and empty starter collection are configurable development defaults; change them only through the existing technical settings interface or client-confirmed requirements as applicable.
- Production identity and cross-branch behavior require server-enforced authorization tests; preview context is not a substitute.

### Commercial activation blockers

- No purchases, checkout, order acceptance, payment capture/refund, fulfilment, commercial promotions, inventory movements, or regulated product publication may be activated from these previews.
- Any future enablement requires client-supplied and verified applicable permissions and legal requirements, documented branch/entity scope and review date, named approval authority, and explicit approval of each affected feature gate. Engineering must not infer legal sufficiency.
- A compliance record, uploaded evidence file, internal review decision, branch administrative status, or permission grant is not verified legal authorization and must never switch a regulated capability on.

These open items do not block local shell development. They block only the specific persistent, protected, production, or regulated behavior that depends on them.

## Must resolve before regulated commercial workflows

1. Which jurisdictions and legal entities govern the business and each branch?
2. What current permissions/evidence authorize each proposed activity, which branches/entities do they cover, who verifies them, and when must they be reviewed?
3. What product information, age/eligibility controls, advertising limits, record-keeping duties, and customer disclosures apply?
4. Which specific workflows may be enabled after that review, and who has authority to approve each gate?
5. Which providers and infrastructure are approved for any payment, fulfilment, or customer communication function?

Until answered and verified, affected commercial features remain disabled.

## Organisation and branch operations

- What are the four branch names, addresses, time zones, operating hours, and contacts?
- Are branches locations in one legal entity, or are they separate legal/accounting entities?
- Which tasks are local to each branch; which are controlled by head office?
- Which users can act at multiple branches, and who grants/revokes branch membership?
- Is offline work required during network outages? Which operations and for how long?

## Product, inventory, and orders

- What are the product categories and required fields? Which data is shared versus branch-specific?
- Are lots, batches, expiry, source, or other traceability fields required?
- What are the allowed inventory movements and approval steps? Can stock go negative?
- What order statuses, reservation behavior, cancellation rules, fulfilment modes, and notification requirements apply?
- What is the approved image and copy process, including rights and review? Is “Visual Studio” an acceptable internal name?

## Catalogue decisions by implementation impact

The proposal in [Catalogue architecture and UX proposal](CATALOGUE_ARCHITECTURE_PROPOSAL.md) recommends a shared product master plus independently governed branch listings. The recommendation is not an approved schema or permission to publish.

### Blocking before public catalogue or branch listings are implemented

- Define allowed public product fields, required attributes, copy ownership, translations, category governance, and whether products may be visible as informational content before commercial permission is verified.
- Decide which fields are shared and whether branch listings may override copy, imagery, or merchandising.
- Define product and listing review roles, transitions, separation of duties, reviewer authority, rejection/change-request reasons, and audit requirements.
- Define branch-listing availability and its source, and its relationship to the separately governed inventory module.
- Define each branch's pricing authority, currency, precision, tax treatment, effective dates, discount interaction, and approvals before operational pricing is implemented.
- Define image rights evidence, accepted sources, access/storage, retention, approval/rejection, AI-generated-image disclosure and use, replacement, and withdrawal behavior.
- Confirm staff identity, branch membership, head-office grants, and role permissions before protected catalogue data or mutations are exposed to staff.

### Configurable defaults that need confirmation before release

- Draft-first and unpublished by default; no automatic publication.
- No inherited branch price, availability, inventory quantity, or merchandising.
- Versioned edits with an expected-version check; no destructive overwrite of source media.
- Conservative media file/size/dimension limits and a configurable draft autosave interval.
- A proposed prohibition on self-approval for sensitive changes, subject to the approved role and review model.

These are proposed safe defaults, not confirmed business policy. None should enable a regulated workflow.

### Provisional choices

- “Visual Studio” as an internal workspace name.
- Navigation labels, desktop/mobile composition, provisional design tokens, and internal provenance labels, provided the distinction between original photography, edited derivatives, and AI illustration remains clear.

### Client-supplied catalogue information

- Actual branch identities and entity relationships; approved products, names, descriptive copy, categories, attributes, product-to-branch assignments, prices, availability and inventory rules.
- Product/media rights and consent evidence; named reviewers/approvers; and legal/compliance evidence, branch scope, restrictions and review dates. Engineering must not infer or fabricate these facts.

## Money and reporting

- What currencies, price precision, tax treatment, rounding, discount, refund, and payment rules apply?
- Which payment methods/providers are approved, if any? What settlement/reconciliation evidence is needed?
- What are the definitions, time boundaries, and permissions for branch and consolidated reports?
- Which accounting exports, audit evidence, and retention periods are required?

## Identity, privacy, and governance

- Which production roles and granular permissions are required for customers, branch operators, managers, reviewers, auditors, head office, and system administration? Mission 08's six roles and permission IDs are provisional development defaults only.
- Who is authorized to perform the first local administrator bootstrap in each developer's local database, and how should a shared team development environment be initialized?
- What are the approved production identity provider, MFA/session policy, account recovery, password policy, account provisioning/deprovisioning, and emergency access process?
- Which employee fields may be stored, who may view them, and what retention/deletion rules apply to staff records and access history?
- Who may grant/revoke branch membership and head-office scope, may staff hold multiple scopes, and what separation-of-duties rules apply to role/permission changes?
- What customer personal data is necessary, what consent/eligibility is required, and how do correction/deletion requests work?
- What authentication methods, MFA requirements, and account recovery process are expected?
- Who may see/export audit events, what must be redacted, and how long are they kept?
- What languages, accessibility expectations, support contacts, and privacy notices are required?

## Brand and experience

- Supply approved logo/identity files, colors, typefaces, imagery, and copy tone when available.
- Confirm customer storefront priorities and branch selection behavior.
- Confirm what staff need on mobile versus desktop and which head-office actions need approval workflows.

## Hosting and operations (later, separate approval)

- Which GitHub organization/account and branch protection model should be used?
- Which hosting region/provider and Supabase project regions meet client and legal needs?
- What uptime, backup, restore, monitoring, incident, and release approval requirements apply?
- Who owns production credentials and access reviews?
