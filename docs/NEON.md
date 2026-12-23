# Neon — agent tooling (Cursor)

This repo uses **Lakebase Postgres on Neon** for production/staging (`DATABASE_URL` on Vercel). Agent setup follows [Neon’s agent skill](https://neon.com/.well-known/agent-skills/neon/SKILL.md).

## Installed for this project

| Component | Location |
| --- | --- |
| **Agent skills** | `.cursor/skills/` (`neon`, `neon-postgres`, `neon-postgres-branches`, …) |
| **Neon CLI** | Root devDependency: `npx neon` (see `package.json`) |
| **Neon MCP** | User Cursor config: `~/.cursor/mcp.json` → server `Neon` → `https://mcp.neon.tech/mcp` (OAuth; sign in on first use) |

Existing MCP servers (e.g. **ux-pilot**) are unchanged in `mcp.json`.

## CLI requirements

Neon CLI **8.x** needs **Node ≥ 20.19** (or 22.12+). On older Node, `npx neon projects list` and `neon skills` may fail; upgrade Node or use the **Neon MCP** tools in Cursor after OAuth.

## Ternigo project (Neon)

| Item | Value |
| --- | --- |
| Project | **Ternigo** (`curly-rice-66718349`) |
| Region | `aws-us-east-2` |
| Branch **production** | `br-shiny-poetry-b5l6rdnp` (default) |
| Branch **staging** | `br-super-butterfly-b58q8jns` (copy of production at create time) |

Staging `DATABASE_URL` is on Vercel project `ternigo-api-staging` (from pooled connection string). Local copy: `backend/.env.staging` (gitignored).

Console: [staging branch](https://console.neon.tech/app/projects/curly-rice-66718349/branches/br-super-butterfly-b58q8jns)

## Linking this repo to Neon (optional)

Production DB is already on Neon; linking does **not** replace Vercel env. To use branch workflows locally without overwriting secrets:

```bash
npx neon link --project-id <your-neon-project-id> -y --no-env-pull
npx neon checkout staging --create --no-env-pull   # staging branch for Vercel staging
```

Use `neon-postgres-branches` skill for branch strategy. Push staging `DATABASE_URL` via `scripts/setup-staging-vercel-env.sh`.

## Refresh skills

When Node is new enough:

```bash
npx neon skills update -y
```

Or re-copy from [neondatabase/agent-skills](https://github.com/neondatabase/agent-skills) into `.cursor/skills/`.
