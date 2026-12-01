# Agent cards

Every agent on the FlightDeck floor is described by one **agent card**: a small JSON file that says
what the agent does, which lane it works in, what it may touch, what it costs and how it reads back.
When a team member finishes their agent, they send its card (and, if they like, a link to their
agent's own page). The pipeline owner imports it in **Hangar → Import a card**, FlightDeck checks it,
and the agent joins the crew as a **Draft**.

A card never makes an agent live on its own. Every new agent goes Draft → Trial (replays 20–30
finished requests in a sandbox) → Shadow (suggests on live work, side by side) → Live.

## Quick start

1. Copy [`agent-cards/template.json`](agent-cards/template.json) and fill it in for your agent.
2. In FlightDeck, switch to **Sam D’Souza (Pipeline owner)**, open **Hangar → Import a card**,
   and paste the JSON or upload the file.
3. Fix anything the checker lists (it names the field and says what is wrong), then press **Import**.
4. Open the new agent from **Crew**. Its **Card** tab can download the card again at any time.

You can also download the card of any agent already on the floor from its **Card** tab and use it
as a starting point.

## Fields

| Field | What to put | Rules the checker applies |
|---|---|---|
| `agent.id` | Short id, lowercase with dashes, eg `ux-reviewer` | Must be new on the floor |
| `agent.name` | The name people will see | 2+ characters |
| `agent.mission` | One plain sentence: what it does | 10+ characters |
| `agent.lane` | `business`, `build`, `test`, `uat` or `platform` | Decides what it can see (walls) |
| `agent.phase` | 1, 2 or 3 (when it joins the roadmap) | |
| `agent.owner` | Who looks after it | Required |
| `agent.icon`, `agent.color` | A lucide icon name and a hex colour | Colour like `#10B981` |
| `agent.artifactUrl` | Link to your agent's own page (optional) | Full https link |
| `brain.provider` | `bedrock-india`, `ai-api` (needs security sign-off) or `none` (plain rules) | |
| `brain.model`, `brain.tier` | Model name; `fast`, `balanced` or `deep` | Test-lane checkers should not use a builder's exact model |
| `work.starts` | What starts it | At least one |
| `work.reads`, `work.writes`, `work.handsTo` | Inputs, outputs, who gets its work next | |
| `work.never` | What it must never do | At least one |
| `crew.uses` | Ids of existing subagents it uses (eg `pii-shield`, `kg-navigator`) | Unknown ids are skipped with a warning; walls are checked |
| `crew.brings` | New subagents that come with it | Same fields as a subagent; exclusive by default |
| `contextPack` | What its context pack holds (graph node types, documents) | |
| `commands` | Ids from the command catalogue (Rules → Command catalogue) | Unknown commands are blocked and go to L3 |
| `budget.dailyCeiling`, `budget.perJobCap` | Rupees | Above ₹1,000 a day asks Finance |
| `readback.inputs`, `readback.outputs` | What its readback must name | |
| `evals` | `readbackMatch`, `firstPass` (0–1) and `pastRequestsReplayed` from your trial | Seeds its trust score |

## POA manifests

The developers' POA registers its executor agents with TOML manifests (`agents/*.toml`, schema `AgentManifest`).
The import page reads them as they are and maps them onto a card: `supported_task_types` and `capabilities` decide
the lane, `permissions` become catalogue commands (`read_repo` → `read_code`, `write_worktree` → `push_branch`),
`reliability` seeds the trust score, and the adapter is noted on the brain. Secrets must be references
(`auth_ref = "env:NAME"`); a pasted token is refused. Example: [agent-cards/poa-manifest.example.toml](agent-cards/poa-manifest.example.toml).

## Wall rules the checker enforces

- A test-lane agent can't use the Coding Engine: the test lane never writes product code.
- A lane-private subagent (not wall-safe) never serves an agent in another lane. Example: the
  Hidden Test Writer never serves the Coding agent.
- Subagents hold no memory of their own; they work from the caller's context pack.
- Approval levels come from the command catalogue, never from the agent: an agent's trust score
  can help an owner decide which auto-fix switches to turn on, but it never lowers a level.

## Ids of shared subagents (Phase 1)

`pii-shield`, `kg-navigator`, `notifier`, `plain-writer`, `dup-finder`, `cost-meter`
(shared by everyone); `brd-check`, `code-mapper`, `sql-reader`, `scan-explainer`, `test-runner`,
`bug-repro`, `uat-guide` (restricted); `mockup-maker`, `coding-engine`, `branch-keeper`,
`release-scribe`, `rollback-keeper`, `portal-filer`, `hidden-test-writer` (exclusive).

## Baking cards into the demo

Imported agents live in the browser's saved demo. To make a team's agent part of the scenario for
everyone, add it to `src/data/agents.ts` (or convert the card with `parseAgentCard` in a test) and
rebuild.
