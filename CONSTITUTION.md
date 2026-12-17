# 3eFs Deli Meals — Project Constitution

> This document is the supreme law of the codebase. It governs every change, addition, and refactor. It is updated after every instance of work to capture lessons learned and harden project rules.

---

## Article I — Core Principles

### I.1. No Regression (Supreme Rule)
No change shall remove, break, or degrade existing functionality, classes, IDs, data attributes, event listeners, or CSS selectors that are already in use. All enhancements must be **additive**. If an existing feature must be altered, it requires explicit justification and a migration path.

### I.2. Build on What Exists
Do not rewrite working code from scratch. Extend, wrap, or layer on top of existing structures. Preserve original class names, HTML structure, and JavaScript function signatures.

### I.3. Progressive Enhancement
The site must work without JavaScript (basic navigation, menu viewing, cart display via `styles.nojs.css`). JavaScript enhances but is never required for core access.

### I.4. Accessibility First (WCAG 2.1 AA)
Every interactive element must have:
- Keyboard operability
- ARIA labels where native HTML is insufficient
- Focus-visible indicators (3px orange outline)
- `aria-hidden="true"` on decorative SVG icons
- `skip-link` to main content

### I.5. Security by Default
- Content Security Policy (CSP) in `<meta http-equiv>`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- All user-facing output escaped via `escapeHtml()`
- Form validation (email regex, required fields) before submission

### I.6. Performance
- Lazy-loading images (`loading="lazy"`)
- `fetchpriority="high"` on hero image
- `decoding="async"` on offscreen images
- Font `display=swap`
- Service worker cache-first for static assets
- Debounced search (250ms)

### I.7. Responsive by Default
Mobile-first breakpoints:
- `max-width: 640px` — mobile
- `max-width: 900px` — tablet
- `min-width: 1440px` — desktop

---

## Article II — File & Naming Conventions

### II.1. File Structure
```
/root
  index.html          — Single-page application shell
  script.js           — All application logic (vanilla JS, no build step)
  styles.css          — All styling (CSS custom properties, no preprocessor)
  styles.nojs.css     — Fallback styles when JS is unavailable
  manifest.json       — PWA install manifest
  sw.js               — Service worker for offline support
  robots.txt          — Search engine directives
  sitemap.xml         — SEO sitemap
  CONSTITUTION.md     — This document (supreme law)
  assets/
    3efs-deli-meals-logo.jpg  — Brand logo (untouched)
    favicon.svg           — PWA icon & favicon
```

### II.2. CSS Class Naming
- BEM-ish: `.component`, `.component__element`, `.component--modifier`
- Utility classes: `.reveal`, `.is-open`, `.is-active`, `.is-visible`, `.hidden`
- Theme overrides: `html.dark .component`

### II.3. JavaScript Conventions
- `const` for DOM references (all caps for configuration keys)
- `let` only for mutable state (`cart`, `favorites`, `activeCategory`)
- Event delegation for dynamic content (cart lines, add buttons)
- Data attributes (`data-id`, `data-category`, `data-action`) for JS hooks
- No framework dependencies

### II.4. HTML Conventions
- Semantic elements: `<main>`, `<section>`, `<article>`, `<nav>`, `<footer>`, `<aside>`
- `aria-label`, `aria-expanded`, `aria-pressed`, `aria-hidden`, `aria-live`
- `inert` on cart drawer when closed
- `hidden` attribute for conditional visibility
- JSON-LD structured data at end of `<body>`

---

## Article III — The No-Regression Guardrail (Article I.1 Enforced)

### III.1. What May Not Change Without Justification
| Element | Protected Attribute | Reason |
|---|---|---|
| `.menu-card` | `data-category`, `data-name` | Menu filtering depends on these |
| `.add-button` | `data-id`, `data-name`, `data-price`, `data-image` | Cart logic depends on these |
| `.menu-tab` | `data-category`, `aria-pressed` | Tab filtering depends on these |
| `.bag-button` | `.bag-count` child | Cart count display depends on this |
| `.cart-drawer` | `role="dialog"`, `aria-modal` | Accessibility depends on this |
| `script.js` init calls | `filterMenu(); renderCart(); updateFavoriteButtons();` | App boot depends on these |
| CSS custom properties | `--ink`, `--orange`, `--blue`, `--paper` | Theme system depends on these |

### III.2. What May Be Added Freely
- New CSS classes (with `--modifier` or `__element` suffix)
- New JavaScript functions (non-conflicting names)
- New HTML sections (with unique `id`)
- New DOM references in `script.js` (with `const` declarations)

### III.3. Change Process
1. Read the existing code completely before editing
2. Identify every class, ID, and data attribute that existing JS/CSS depends on
3. Make changes additive only
4. Verify existing functionality still works after change
5. Update this Constitution with any new rules learned

---

## Article IV — Update Log (Living Document)

This section is appended to after every work session.

### v1.0 — Initial Constitution (2026-12-16)
- Established core principles: No Regression, Build on Existing, Progressive Enhancement, Accessibility First, Security by Default, Performance, Responsive
- Defined file structure and naming conventions
- Created No-Regression Guardrail with protected elements table
- Defined change process

### v1.1 — Fix: Reveal animation not triggering on page load (2026-12-16)
**Problem:** Menu cards and other `.reveal` elements were invisible on initial page load because `opacity: 0` was set but the IntersectionObserver callback did not fire immediately for elements already in the viewport.

**Fix:** Added `isElementInViewport()` helper and an immediate visibility check in `initRevealAnimations()` that marks already-visible elements as `is-visible` on load, before setting up the observer for off-screen elements.

**Files changed:** `script.js` — `initRevealAnimations()` function

**Rule added:** All `.reveal` elements must be immediately visible on page load if they are in the viewport; IntersectionObserver is secondary for scroll-triggered reveals.

### v1.2 — Fix: Theme toggle icon invisible in dark mode (2026-12-16)
**Problem:** The theme toggle button showed a white square or invisible icon in dark mode because `.theme-toggle` had no explicit `color`, `background`, or `border`, causing `currentColor` (used by SVG `stroke`) to not contrast against the dark background.

**Fix:** Added explicit styling to `.theme-toggle`: `color: var(--ink)`, `background: var(--paper-deep)`, `border: 1px solid var(--line)`, fixed width/height, flex centering, and hover states. Added `html.dark .theme-toggle` overrides with dark background and light border. SVG `stroke: currentColor` now reliably contrasts in both themes.

**Files changed:** `styles.css` — `.theme-toggle` rule block

**Rule added:** Every themed interactive button must explicitly declare `color`, `background`, and `border` using CSS custom properties that respond to `html.dark`, so `currentColor` strokes always contrast.

### v1.3 — Fix: Menu cards invisible when filtering by category (2026-12-16)
**Problem:** When clicking category tabs (Burgers, Sides, Drinks), the filter reported correct counts (e.g., "2 items shown in burgers") but the visible cards were empty/invisible. The `.reveal` class sets `opacity: 0`, and cards that were filtered into view didn't always have the `.is-visible` class, so they remained at `opacity: 0`.

**Fix:** 
1. Modified `filterMenu()` in `script.js` to add `.is-visible` class to any card that becomes visible (`shouldShow`), ensuring full opacity when shown.
2. Added CSS rule `.menu-card:not([hidden]) { opacity: 1; transform: none; }` as a safety net so any non-hidden card always displays fully.

**Files changed:** `script.js` — `filterMenu()` function; `styles.css` — `.menu-card` rule block

**Rule added:** Any element toggled visible via `hidden` attribute must also be guaranteed visible via CSS `:not([hidden])` or JS class addition, so reveal animations never leave filtered-in elements invisible.

### v1.4 — Feature: Appetizing hero food carousel (2026-12-16)
**Change:** Replaced the single hero image with a 12-photo food carousel, including accessible previous/next and direct-selection controls, optional rotation pause, and automatic rotation that stops for reduced-motion preferences, pointer hover, or keyboard focus.

**Files changed:** `index.html` — hero carousel slides and controls; `styles.css` — responsive slide and control styling; `script.js` — carousel behavior; `sw.js` — refreshed static asset cache version.

**Rule added:** Carousels must remain usable without JavaScript, expose keyboard-accessible controls and slide descriptions, and respect reduced-motion preferences.

### v1.5 — Feature: WhatsApp cart checkout (2026-12-16)
**Change:** Replaced the disabled checkout placeholder with a WhatsApp order link that reflects current cart quantities, pickup/delivery selection, fees, and total. Updated the order note with customer next steps.

**Files changed:** `index.html` — WhatsApp checkout action; `script.js` — cart-specific order message; `styles.css` — removed disabled checkout styling; `sw.js` — refreshed static asset cache version.

**Rule added:** External checkout messages must be derived from the current cart state and clearly tell customers that sending the message is required to place the request.

### v1.6 — Fix: Reveal interactive menu when JavaScript starts (2026-12-16)
**Problem:** The document retained its initial `no-js` class after the deferred script loaded, so `.no-js .reveal { display: none; }` kept menu cards hidden and prevented customers from adding items.

**Fix:** Remove the `no-js` class as soon as the application script starts, allowing the existing reveal and menu behaviors to work.

**Files changed:** `script.js` — clear the initial no-JavaScript marker.

### v1.7 — Fix: Make pickup/delivery switch operable (2026-12-16)
**Problem:** The decorative delivery switch was absolutely positioned over its containing drawer, intercepting clicks and making the pickup/delivery choice unreliable.

**Fix:** Put the checkbox and decorative track in a positioned wrapper, keep the track non-interactive, and reflect checked/focus states through adjacent-sibling styles.

**Files changed:** `index.html` — group the delivery checkbox with its track; `styles.css` — size and position the switch hit area.

### v1.8 — Feature: Helpful ordering guide between menu and story (2026-12-16)
**Change:** Added a responsive three-step ordering guide that explains bag setup, pickup/delivery totals, and WhatsApp confirmation, with a direct action to review the bag.

**Files changed:** `index.html` — ordering guide section and drawer identifier; `styles.css` — responsive guide layout; `script.js` — review-bag action; `sw.js` — refreshed static asset cache version.

**Rule added:** Ordering instructions should describe the real current flow and provide a direct route to the next action.

### v1.9 — Feature: Region-aware currency and kitchen imagery (2026-12-16)
**Change:** Added automatic browser-region/time-zone currency selection with a manual override, USD-based reference-rate conversion shared by menu prices, cart totals, and WhatsApp orders, and an explicit USD fallback if rates cannot be reached. Replaced the dining-room photo behind the story text with a commercial kitchen photo, and trigger scroll reveals slightly before sections enter view. Fixed dark-mode hover contrast for the “Pick your favourite” action.

**Files changed:** `index.html` — currency control, exchange-rate CSP permission, and kitchen image; `script.js` — currency detection, formatting, persistence, and fallback; `styles.css` — currency control and button contrast; `sw.js` — refreshed static asset cache version.

**Rule added:** Currency conversion must use one base amount and formatter across menu, cart, and checkout; automatic location inference must not request precise device location, and conversion failures must be visible to customers.

### v2.0 — Feature: Typed reservations and clearer contact details (2026-12-16)
**Change:** Added a calendar-or-typed reservation date choice with strict day/month/year parsing, split phone and email into separate icon-led contact cards, placed the supplied kitchen image behind the existing story slogan, and kept reservation confirmation visible after submission.

**Files changed:** `index.html` — date controls, contact cards, and local kitchen image; `script.js` — date-mode synchronization and validation; `styles.css` — date controls and four-card responsive layout; `sw.js` — refreshed cache and local image; `assets/3efs-kitchen.png` — supplied kitchen image.

**Rule added:** Alternative date-entry methods must synchronize to one canonical submitted value and validate real calendar dates; success feedback must remain outside any form hidden on completion; decorative icons must be hidden from assistive technology while contact links remain individually actionable.

### v2.1 — Fix: Replace malformed call icon (2026-12-16)
**Change:** Replaced the malformed phone symbol with a recognizable handset outline matching the site's existing stroke icon style.

**Files changed:** `index.html` — phone SVG symbol; `sw.js` — refreshed static asset cache version.

### v2.2 — Fix: Preserve newsletter button contrast on hover (2026-12-16)
**Change:** Gave the newsletter subscribe button a contrasting orange hover state with dark text so it remains legible against the blue card.

**Files changed:** `styles.css` — newsletter button hover colors; `sw.js` — refreshed static asset cache version.

### v2.3 — Feature: Practical header navigation and expanded footer (2026-12-16)
**Change:** Added a header menu-category dropdown that uses the existing filters, a prominent reservation link, current-section navigation feedback, and mobile menu dismissal on outside click and Escape. Rebuilt the footer with useful site links, menu shortcuts, working call/email actions, location and hours guidance, newsletter access, a live copyright year, and a back-to-top link.

**Files changed:** `index.html` — header menu and resource-rich footer; `script.js` — shared category navigation, mobile menu handling, active-section feedback, and current year; `styles.css` — responsive header and footer layouts; `sw.js` — refreshed static asset cache version.

**Rule added:** Header and footer shortcuts for menu categories must invoke the same menu filter as the main menu tabs; contact and location details should link to working actions or existing on-page information.

### v2.4 — Fix: Make contact requests honest and actionable (2026-12-16)
**Change:** Replaced simulated newsletter and reservation successes with validated, prefilled email requests to the restaurant. Updated the copy to explain that customers must send the email and that reservations are confirmed by the restaurant. Added a Google Maps search link for the listed Makutano location.

**Files changed:** `index.html` — newsletter and reservation guidance, request button, and directions link; `script.js` — email-request handoffs and input validation; `sw.js` — refreshed static asset cache version.

### v2.5 — Edit: Remove quote attribution note (2026-12-16)
**Change:** Removed the disputed-attribution note beneath the food quote, as requested.

**Files changed:** `index.html` — removed the note; `styles.css` — removed its unused style; `sw.js` — refreshed static asset cache version.

### v2.6 — Fix: Improve favicon contrast (2026-12-17)
**Change:** Replaced the favicon's blue gradient background with white while preserving the orange crossed-forks symbol. Added the favicon to the service worker's static asset cache and refreshed its cache version.

**Files changed:** `assets/favicon.svg` — white background; `sw.js` — refreshed cache and precached favicon.

### v2.7 — Feature: Expand and hover-enable the header menu (2026-12-17)
**Change:** Added direct links to every current menu item alongside the category filters. The desktop menu dropdown now opens on hover while retaining click and mobile behavior.

**Files changed:** `index.html` — featured dish links and menu-card targets; `styles.css` — wider dropdown and hover behavior; `sw.js` — refreshed cache version.

### v2.8 — Fix: Align header menu chevron (2026-12-17)
**Change:** Replaced the text-glyph dropdown arrow with a centered SVG chevron that aligns consistently with the Menu label.

**Files changed:** `index.html` — menu chevron SVG; `styles.css` — icon sizing and alignment; `sw.js` — refreshed cache version.

### v2.9 — Feature: Add dedicated site pages (2026-12-17)
**Change:** Added dedicated Menu, About, Reservations, Visit/Contact, and FAQ pages alongside the existing Home page. Shared navigation works with hover, click, keyboard, and mobile input; reservation requests open a prepared email, and all pages are included in the offline cache.

**Files changed:** `menu.html`, `about.html`, `reservations.html`, `visit.html`, and `faq.html` — new pages; `site-nav.js` — shared page navigation and reservation email handoff; `index.html` — links to the new pages; `styles.css` and `styles.nojs.css` — responsive page and navigation styles; `manifest.json` and `sitemap.xml` — updated page destinations and crawlable URLs; `sw.js` — cached the new pages and refreshed its version.

---

## Article V — Amendment Procedure

Amendments to this Constitution are made by:
1. Appending a new version entry to Article IV
2. Stating the rule being added, modified, or removed
3. Providing the justification
4. All future work must comply with the amended version

---

**Signed:** Cline (AI Coding Agent)  
**Effective:** 2026-12-16  
**Status:** Active