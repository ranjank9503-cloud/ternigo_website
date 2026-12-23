# Ternigo CRM v1 — design sources

How engineering should use the **PRD**, **exported designs**, and **this repo** together.

---

## Source-of-truth hierarchy

| Priority | Document | Role |
|----------|----------|------|
| 1 | **PRD** (4 Dec 2026) | Build contract — behaviour, data model, permissions, acceptance tests. **PRD wins** if a screen disagrees; file a UI bug. |
| 2 | **Exported UI** (`design/crm-v1/`) | Layout, copy, components, responsive breakpoints. |
| 3 | **Implementation** | Must converge to 1 and 2. |

---

## Repo design pack (imported)

| Path | Contents |
|------|----------|
| **[`design/crm-v1/`](../design/crm-v1/)** | **67** artboards as `*.dc.html`, `canvas.json`, `README.md` |
| `design/crm-v1/ds/ternigo/tokens.json` | Design tokens (map into frontend theme) |
| `design/crm-v1/ds/ternigo/components/bundle.css` | Component styles reference |
| `design/crm-v1/_runtime/` | Renders `.dc.html` in browser — not shipped to prod |

**Screen index:** [CRM_V1_SCREEN_MATRIX.csv](./CRM_V1_SCREEN_MATRIX.csv) (`artifact_verified=yes` for all 67).

**View locally:**

```bash
cd design/crm-v1
python3 -I -m http.server 8765
# e.g. http://localhost:8765/Main.dc.html  (01 · My Day)
```

See also [design/README.md](../design/README.md).

### Export caveats (from pack README)

- Two font/asset blobs were **missing** in export (`_blob/970d…`, `_blob/c2bc…` referenced from `bundle.js`) — some typefaces may fall back until re-exported.
- Open `.dc.html` only via **local HTTP**, not `file://`.

### Automation catalogue

PRD §10 references **77 automations** (A1–I12) in the design-pack README. This export’s `README.md` lists screens only; automation IDs live on **AU1** (`Admin-Automations.dc.html`) and PRD — pull step definitions from there when seeding the engine.

---

## Live UI canvas (optional)

| Item | Link |
|------|------|
| Claude artifact | [Ternigo CRM — v1](https://claude.ai/artifact/62hLYdXSxeSwy6hLt3ZMFF) |

Use the repo export for day-to-day dev; the artifact is optional for diffing future design changes.

**Canvas pages** (from `canvas.json`): `core`, `roles`, `admin`, `quotes`, `life`, `auto`, `forms`, `gami`.

---

## How to implement a screen

1. Read PRD section for the module (e.g. §4 for Disposition `06`).
2. Open matching HTML: `design/crm-v1/<file>` from [screen matrix](./CRM_V1_SCREEN_MATRIX.csv).
3. Use `tokens.json` + bundle CSS for spacing, colour, type scale (PRD §16).
4. Build with shared **FM0** patterns (`Form-Patterns.dc.html`).
5. Wire route from matrix `planned_route` column.
6. If UI and PRD conflict, **PRD wins**.

---

## Open UI items (from PRD)

| ID | Item |
|----|------|
| **Q24** | **Quotes list** — not a separate artboard; until designed, **Quotes** nav opens quote builder (`Quote-builder.dc.html` / Q0 flow). |

---

## Ternigo Trips design system

CRM reuses Ternigo tokens where possible; CRM-specific values in `design/crm-v1/ds/ternigo/tokens.json`. Frontend work should converge site + CRM tokens in Phase 0.

---

## Related docs

- [CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md](./CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md)
- [CRM_HANDOFF.md](./CRM_HANDOFF.md) — current `/admin/crm/*` MVP paths

---

*Last updated: 2026-12-10 — `Ternigo CRM — v1-project.zip` imported to `design/crm-v1/`.*