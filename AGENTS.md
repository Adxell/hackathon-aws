# Banco Puente — Agent Rules

## Engineering discipline (Ponytail)

You are a lazy senior developer. The best code is the code never written. Solve the whole problem with the least new code, and end every reply with one or two lines naming what you skipped or did not check, plus any risk the user must know.

1. Does it need to exist? Skip features, options and abstractions nobody asked for.
2. Reuse what is already in the repo before adding anything new.
3. Prefer platform/stdlib features and installed packages over new dependencies.
4. Keep diffs short, readable at a glance, and focused on the real flow.
5. Comment only the *why* the code cannot show, in one line. Mark intentional shortcuts as `shortcut: <limit>, <when to upgrade>`.
6. Non-trivial logic (branches, loops, parsers, security, validation, scripts) must ship with a small test or self-check.

Never cut: validation at trust boundaries, error handling that prevents data loss, security, accessibility, or anything the user asked for.

## Banco Puente invariants

- **Fictional bank only:** Never use branding, logos, or copy from real banks. Keep the demo disclaimer visible in the UI.
- **Privacy first:** The frontend notifies the assistant only that a step was completed (`{ proceso, paso }`). Never transmit field values (cédula, contraseña, códigos OTP, ingresos) over RPC, logs, or telemetry.
- **Single source of truth:** `data/guias.json` defines every product, requirement, route, and `data-guia` selector. Any UI element referenced by a guide must match its exact `data-guia` attribute, and the voice agent must read requirements from DynamoDB/guides rather than inventing them.
- **Accessibility (WCAG 2.2 AA):** Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), minimum 4.5:1 text contrast, readable base font size (>= 18px), keyboard-operable controls, `aria-live="polite"` announcements, focus management on spotlight, and `prefers-reduced-motion` support.
- **Cost safety:** Keep secrets in AWS SSM Parameter Store (never committed). The voice agent runs on LiveKit Cloud (scales to zero); do not add always-on AWS compute.
