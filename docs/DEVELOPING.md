# Developing the Daxtech fork

Maintainer notes for `daxtechsupport/connectwise-manage-mcp`, branch `daxtech`. Runtime usage rules live in the Hermes `connectwise-manage` skill; this file covers building, testing and shipping the server.

## Access model
- One named CW API key pair per technician, for access and write attribution. Never a shared API member. Writes made with a tech's key are attributed to them (verified on notes).
- Keys live only in each tech's Hermes `.env` (`CW_MANAGE_PUBLIC_KEY`, `CW_MANAGE_PRIVATE_KEY`, plus `CW_MANAGE_COMPANY_ID`, `CW_MANAGE_CLIENT_ID`). Keep them out of chat and logs.
- `CW_MANAGE_URL=https://cwm.daxtech.ca` in the `.env`. A bare hostname fails URL parsing.

## Repo layout
- `origin` = the fork, `upstream` = WYRE-AI. Hermes server `connectwise` runs `dist/index.js` over stdio.
- The fork adds: time-entry placement/deduct/billable on create, `cw_update_project_ticket`, `cw_update_ticket_note`, `cw_delete_schedule_entry`, `cw_delete_ticket` (refuses tickets with time entries), and `fields=` plus compact JSON on time and schedule search.
- On Windows with native Git, clone using a relative destination from the parent folder.

## Update from upstream
1. `git pull upstream main` into `daxtech`.
2. `npm run build`, then `npm test` (vitest).
3. Push, then restart the Hermes Desktop gateway.

## Tests
- Known upstream failure: `worker.test.ts` "graceful error for a credential-requiring tool when unconfigured" fails on upstream main too; ignore it.
- Adding a tool: upstream tests hard-code the tool count (`tool-annotations`, `ticket-configurations`, `update-contact` tests), the read/write/destructive totals, and list every destructive tool in `tool-annotations.test.ts`. Update those or the suite fails.

## Proving tools before a gateway restart
- `node scripts/mcpcall.mjs '[{"name":"cw_get_ticket","arguments":{"id":123}}]'` runs the same build over stdio and reads CW_* from the Hermes `.env` without printing them (`MAXC` caps output).
- Live write proofs go on the current General Time ticket, or 173667 (internal "Claude Skill Training", Daniel is the contact), and are deleted or reverted afterward.

## Hermes allowlist
- Keep `mcp_servers.connectwise.tools.include` explicit. `cw_delete_time_entry` stays out. `cw_delete_ticket` is on the maintainer's allowlist only until it is proven in daily use; then add it to the team allowlist in a publish. Preserve existing entries when changing it; allowlist changes ship to the team only through the skill publish step.
- `hermes mcp test connectwise` verifies transport and discovery, not permissions or Desktop visibility. After an allowlist change, restart the Desktop gateway, then verify discovery and a scoped read in Desktop before relying on the tools.
