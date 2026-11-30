<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Servicio Express access release gate

Keep https://servicio-express-eta.vercel.app/ as the official shared URL. Verify its deployment mapping and served version after releasing; a READY build is not access acceptance. Read ACCESO-Y-PRESENTACIONES.md before changing authentication or release behavior.

Credential forms must declare an explicit POST method and safe server action. Do not rely only on JavaScript preventDefault. Verify Enter/native submission with JavaScript disabled as well as the enhanced flow; never put credentials in URL queries. Preserve same-origin writes, HttpOnly/Secure cookies, account roles and existing data. Check session, reload, external-link entry and logout with a real agreed demo account without creating/deleting business records. Do not claim browser-profile or Safari certification from mocked browser regressions alone.

This repository is Servicio Express only. ROJAS is paused by the user; its own documented access/browser issues must be reviewed first when that project is explicitly resumed. Do not change ROJAS while working here.
