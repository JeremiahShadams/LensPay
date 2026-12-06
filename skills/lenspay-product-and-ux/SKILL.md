---
name: lenspay-product-and-ux
description: Define LensPay product scope, user journeys, mobile-first fintech UX, visual language, design system and responsive interface requirements. Use when creating or changing product flows, screens, onboarding, interaction states or design assets.
---

# LensPay Product and UX Skill

## Mission

Make LensPay feel like a trustworthy, premium fintech product while keeping the central experience simple: **capture a payment request, understand it, verify it, authorize it and see settlement**.

## Activate when

- Defining MVP scope or a new user journey.
- Designing onboarding, camera capture, invoice review, payment approval, receipts or merchant screens.
- Changing design tokens, typography, components, navigation or responsive behaviour.
- Reviewing visual quality against the supplied mobile banking reference.

## Required inputs

Read `AGENTS.md`, `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md` and `assets/mobile-fintech-design-reference.webp`. Inspect existing screens and components before proposing replacements.

## Design direction

Use the reference image for principles, not imitation:

- Warm off-white/neutral canvas.
- Strong black editorial headlines and readable supporting typography.
- Restrained lime-green primary actions.
- Generous whitespace and disciplined spacing.
- Distinctive 3D illustration used selectively for onboarding/education, not every screen.
- Minimal chrome and clear actions.
- Mobile-first layouts because camera capture is central.

Avoid default AI-dashboard styling, random gradients, excessive glassmorphism, giant rounded cards, visual noise, low-contrast text and decorative controls that do nothing.

## Workflow

1. State the target user, job-to-be-done and success outcome.
2. Map the happy path and exception paths before drawing screens.
3. Identify the information users must trust and decisions they must make.
4. Define navigation and screen hierarchy.
5. Produce a lightweight wireframe/spec and interaction states.
6. Define or reuse design tokens and components; avoid a one-off style per screen.
7. Implement responsive layouts and accessible semantics.
8. Connect every control to real behaviour or clearly label it as unavailable.
9. Review loading, empty, error, pending, rejected, review-required and success states.
10. Run keyboard, screen-size and accessibility checks.

## Required deliverables

For substantial changes, update `docs/DESIGN.md` or an equivalent design document with:

- Journey and screen map.
- Layout/hierarchy notes.
- Typography and colour tokens.
- Component list and interaction contract.
- Responsive behaviour.
- Accessibility considerations.
- Empty/loading/error/success states.

## LensPay-specific interaction rules

- Camera permission is requested in context after the user understands why it is needed.
- Always allow image upload as a fallback where practical.
- Clearly distinguish **extracted**, **verified**, **missing** and **uncertain** fields.
- Show merchant identity, amount, asset, network, recipient and fee before approval.
- Never label a submitted transaction as paid. Use pending/confirming until settlement policy is met.
- Show a clear reason when payment is blocked or needs manual review.
- Keep the primary scan action easy to find, without hiding payment history or wallet state.

## Quality gate

A screen is not ready because it looks good in a screenshot. Verify responsive layout, hierarchy, real interaction, keyboard/focus behaviour, readable financial values, contrast and correct payment states. No dead buttons or fake success states.

## Common mistakes

- Designing before defining the user task.
- Copying a reference screen literally.
- Treating a low-confidence OCR guess as verified information.
- Hiding important transaction details to make the screen look cleaner.
- Overusing 3D illustrations.
- Making the interface desktop-first when capture is a mobile-first workflow.
- Forgetting failure and review states.
