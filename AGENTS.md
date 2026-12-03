<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Imported game architecture
- Preserve imported physics and gameplay modules as JavaScript with unchecked legacy JSX; keep new routes and integrations typed to avoid changing the original game engine during migration.
- Mount the imported WebGL experience lazily inside ClientOnly so browser-only rendering and local guest saves never run during SSR.
- Use Lovable Cloud for authenticated driver profiles and rankings; retain the existing external Socket.IO service because its persistent race loop cannot run in a stateless Worker.
- Keep legacy guest saves local for offline play, but sync signed-in profiles through Cloud access policies.
- Never authorize administrators from a callsign or browser bypass; private roles are authoritative, and the external server's authorization must be verified separately.
- Keep limited-edition claims closed until existing event and claim exports are imported to avoid resetting the shared supply.

## AI game guide
- Derive guide facts from the browser-safe game catalog, Advent rules, and shared event constants, not a separate price list, so answers track gameplay changes.
- Run AI Gateway inference in authenticated server functions and consume the SDK stream to completion; never expose credentials or automatically replay inference failures.
- Store explicitly forwarded guide questions in Cloud with player-scoped reads and administrator-only replies; game UI visibility is not an authorization boundary.
