# Customer Presentation and Managed Hero Carousel

## Scope

The customer home uses the provisional Nguni_Kush logo, a compact responsive customer header, a branch chooser, a neutral merchandise preview and the local informational carousel. `/merchandise` remains the full synthetic catalogue. Branch selection leads to `/branches/[branchId]`; it records preview context and does not represent branch availability.

The store interior visual is retained as a clearly captioned reference image. It does not represent a verified Nguni_Kush location. Carousel illustrations are original, neutral local development assets.

## Carousel workflow

Head-office staff with the relevant local permissions manage slides at `/head-office/hero-carousel`. A slide can be drafted, edited, selected from organisation-scoped protected media, reordered, submitted for internal review, approved or returned, enabled or disabled, published or unpublished, and archived or restored. Review assignment and separate media review are required before slide review. The reviewer cannot approve their own submission, and the slide reviewer cannot authorize public display of that same slide.

Only the allow-listed informational destinations (`branches`, `about`, `contact`, and `faq`) can be selected. A public slide must have internal slide approval, separate approved media, explicit publication, and enabled status. Development fixture slides are visibly watermarked and are used only in development preview. They are not approved public content.

## Data and security

Migration `012_hero_carousel.sql` adds slide, append-only revision, and review-event tables plus the head-office permissions. SQLite remains behind the existing data-access boundary. Slide and review mutations are available only through development-only management routes and the centralized identity/permission guard. Public image delivery is limited to media attached to an explicitly public slide; management image delivery requires authorization.

The carousel is informational presentation only. It does not publish products, offers, regulated content, or commercial advertising. All regulated commercial capability gates remain disabled.

## Local verification

The local Playwright journey checks customer navigation, branch details, image loading, carousel controls, and the authorized head-office manager. Browser screenshots are written under ignored `.local/verification/` test output; they are not committed.

## Limitations

The logo and imagery are provisional demonstration assets. Branch identities remain placeholders. Client-supplied public copy, locations, product imagery, rights, and publication policy have not been verified. Internal review does not establish legal approval or production readiness.
