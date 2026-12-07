# Docs visual baseline

The screenshots in `visual.spec.ts-snapshots/` capture the Docs package's `/parity-demo/` fixture on 7 December 2026. The fixture uses local Salesphere content with hue `145`; it needs neither Sanity data nor a signed-in account. Each test sets its own viewport and interaction state before capture.

The snapshot run uses a pixel difference ratio of `0.002`. It excludes only Astro's injected development toolbar and overlay. The current desktop, mobile, breakpoint, Edit toolbar, attachment dialog, attachment mode, and context-menu captures were visually inspected before refreshing the baseline. This refresh records the current Docs UI after recent layout, typography, and sidebar changes. Review future differences against the intended Docs design before updating snapshots.
