<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Servicio Express access release gate

Keep https://servicio-express-eta.vercel.app/ as the official shared URL. Verify its deployment mapping and served version after releasing; a READY build is not access acceptance. Read ACCESO-Y-PRESENTACIONES.md before changing authentication or release behavior.

Credential forms must declare an explicit POST method and safe server action. Do not rely only on JavaScript preventDefault. Verify Enter/native submission with JavaScript disabled as well as the enhanced flow; never put credentials in URL queries. Preserve same-origin writes, HttpOnly/Secure cookies, account roles and existing data. Check session, reload, external-link entry and logout with a real agreed demo account without creating/deleting business records. Do not claim browser-profile or Safari certification from mocked browser regressions alone.

This repository is Servicio Express only. ROJAS is paused by the user; its own documented access/browser issues must be reviewed first when that project is explicitly resumed. Do not change ROJAS while working here.

## Relational governance (mandatory for subsequent changes)

Preserve UUID keys and immutable company-prefixed business codes. Every new table must be classified in architecture/relational-governance.json and have a primary key. Business relationships use tenant-scoped foreign keys; do not add free-text master links or unnormalized repeated line items. Compatibility JSON is an ingress/snapshot format; normalized details must be synchronized atomically by the database and independently protected from edits. New company tables must install se_install_company_policy and be included in backup/restore or explicitly documented as rebuildable. Never put owner database credentials in the runtime: se_app_runtime must remain non-owner, NOBYPASSRLS, NOCREATEDB and NOCREATEROLE. Scope must be transaction-local, never session-global on a pooled connection. Identity/governance registry is deliberately separate from company datasets. Every permission change requires updating the database permission catalog and role defaults. Every migration must account for partial loads, full clones and prior encrypted archives. Treat failures as rollback conditions; never silently detach a reference.

For the authorized 2026-12-15 restructuring, the user limits verification to three directed acceptance passes. Record those passes explicitly; do not trigger redundant full unit/browser suites for this release. Keep normal future CI behavior, and run the structural contract check on every build.
