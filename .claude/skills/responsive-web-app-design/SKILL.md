---
name: responsive-web-app-design
description: Design and implement responsive web and mobile app interfaces across phone, tablet, and desktop viewports. Use when building mobile-first layouts, adaptive navigation, breakpoints, fluid grids, container queries, touch-friendly UI, or fixing layout overflow across screen sizes.
---
# responsive-web-app-design

Build and review responsive web and app layouts that adapt cleanly across mobile (390px), tablet (768px), and desktop (1280px to 1440px) without horizontal overflow or cramped touch targets.

## Steps

1. Start mobile-first (360px to 390px), layering wider breakpoints (`sm`, `md`, `lg`, `xl`) progressively.
2. Prefer fluid containers (`width: 100%`, `max-width`, `minmax()`, `@container` queries) over fixed pixel widths.
3. Scale typography with `clamp()`, wrap wide tables in `overflow-x: auto` or stacked mobile cards, and keep body text at least 14px to 16px.
4. Keep touch targets at least 44x44px, use `100dvh` instead of `100vh`, and respect `env(safe-area-inset-bottom)`.
5. Verify zero horizontal overflow (`scrollWidth <= clientWidth`) across phone, tablet, and desktop widths.
