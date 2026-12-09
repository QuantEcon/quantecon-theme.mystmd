# GitHub Repository Conventions

```{seealso}
**Related QEPs** — [QEP-3: Repository Naming and Types](https://quantecon.github.io/qeps/qep-0003-repository-naming-and-types) · **v4**
```

How a QuantEcon repository is named is decided by QEP-3.

The QEP holds the naming grammar, the registry of type prefixes (with each type's visibility and lifecycle), the exemptions and the reserved names.

This page does not repeat those tables, so that it cannot drift from them. It is the how-to: a checklist for naming a new repository, help with choosing between types, and what the operational types look like inside.

## Naming a new repository

1. **Follow QEP-3.** Every repository created since the QEP was accepted must comply with it.
2. **Pick the type from the QEP's type registry.** The prefix says what the repository is *for*. If two types seem to fit, use the questions below.
3. **Check the name against the QEP's naming grammar.** Lowercase, with no character that needs the `shift` key: dashes, never underscores. A dash joins the type prefix to the name, and a dot is used only for a variant of the same content, such as `.notebooks` or a language edition.
4. **Check the exemptions.** A published software package keeps the name it is registered under, and a fork keeps its upstream name. Neither takes a prefix.
5. **Do not invent a prefix.** If no type fits, propose an amendment to QEP-3 in [QuantEcon/qeps](https://github.com/QuantEcon/qeps) before creating the repository.

```{note}
Older repositories are renamed one at a time, when they are next maintained, and never in bulk.
Until then you will meet names that QEP-3 no longer allows: `status-*` (now `dashboard-*`), `workflow-*` (now `task-*` or `reporter-*`), and the dotted forms `project.{name}`, `audit.{yyyy-mm}.{topic}` and `benchmark.{topic}`.
Do not copy them for a new repository.
```

## Choosing a type: four questions

These questions separate the operational types that are easiest to confuse: `project-*`, `workspace-*`, `dashboard-*`, `task-*`, `reporter-*` and `action-*`. For `compliance-*` and every other type, use the type registry and boundary rules in QEP-3.

When a new piece of work needs a repo (or an existing artifact needs a home), ask:

1. **Does it live and die with a goal?** Work organized around a goal — an initiative that ends, or a program that runs long → `project-*`. Work tied to a domain, repo family or routine that persists regardless of any particular goal → `dashboard-*`, `workspace-*`, `task-*`, `reporter-*`, or `action-*`.
2. **Who writes most of the commits?** Humans writing narrative, plans and decisions → `project-*` or `workspace-*`. A scheduled collector or bot → `dashboard-*`, `task-*` or `reporter-*`.
3. **Who is the audience?** The team (candid notes, unannounced plans) → private (`project-*`, `workspace-*`). Anyone, linkable from public pages → public (`action-*`, and most `dashboard-*`). A dashboard over facts that must not travel → `team`, open only to the GitHub team `dashboards`.
4. **If the repo were deleted, what is lost?** Decisions and rationale that exist nowhere else → `project-*`. State that a collector can recompute (minus history) → `dashboard-*`.

## `project-*` vs `dashboard-*`

These two are the easiest to confuse, because every project wants a dashboard. The split rule:

> **`dashboard-*` holds the numbers; `project-*` holds the narrative.**

A `project-*` repo answers *"what are we doing and why?"* — roadmap, decision register, research findings, dated reports. A `dashboard-*` repo answers *"what is true right now?"* — coverage, freshness, configuration, health — collected by automation on a cadence.

Three reasons to keep them separate rather than putting the dashboard inside the project repo:

- **Lifecycle.** A project ends (or goes dormant); the domain it worked on still needs monitoring in maintenance mode. The dashboard is precisely the artifact that must survive the project's archival.
- **Commit traffic.** A nightly collector writes data commits that would drown a project repo's decision history. Machine-written and human-written repos age differently.
- **Visibility.** Project repos are private (candid planning); dashboards are typically public facts computed from public state and linkable from anywhere. The few that are not are `team`, behind a sign-in.

**Graduation rule.** Dashboards typically start life *inside* a `project-*` repo as hand-maintained tables — that is fine for incubation. Once the numbers are collected automatically on a cadence, they graduate to a `dashboard-*` repo. The project repo keeps a narrative layer (interpretation, phase context, campaign notes) that links to the live dashboard rather than duplicating its numbers.

**Worked example.** The translation program: [project-translation](https://github.com/QuantEcon/project-translation) (private) holds the i18n roadmap, decision register, research and dated program reports; [status-translations](https://github.com/QuantEcon/status-translations) (public, to be renamed `dashboard-translations`) holds the collector, the versioned data (`data/latest.json` + append-only `data/history/`) and the Pages dashboard tracking coverage and freshness per language edition. Whether the i18n project is one day archived or runs on indefinitely as a program, `status-translations` continues independently as the maintenance dashboard.

**Not project management.** `dashboard-*` repos measure the *product* (the state of the world); they do not track the *work*. Work tracking — issues, phases, on-track/at-risk — lives in GitHub Issues/Projects (see [meta#332](https://github.com/QuantEcon/meta/issues/332)). Directory duty sits with the hub at [dashboards.quantecon.org](https://dashboards.quantecon.org), built from the reserved [dashboards](https://github.com/QuantEcon/dashboards) repository; the manual's [Dashboards](../stats/dashboards.md) page points there.

## `project-*` vs `workspace-*`

Both are private, human-authored, and can operate across multiple repos — so this is the easiest pair to blur. The test is what the repo is *organized around*:

> **A `project-*` repo is organized around a goal; a `workspace-*` repo is organized around a fleet.**

Remove the goal and a project repo is pointless, even though its member repos still exist. Remove the repo family and a workspace is pointless, even if every current initiative is still running. A project can change *which repos it touches* without changing identity; a workspace can change *what work flows through it* without changing identity — but never its family.

Lifecycle differences follow from this rather than defining it: goals end (initiatives) or run long (programs), so `project-*` repos are archived when — and only when — their goal is achieved or absorbed; fleets persist, so a workspace never archives while its family lives.

**Overlap is allowed, with a boundary rule.** A project repo *may* carry a minimal command bench (a manifest plus sync) for the repos it is changing — the bench serves the goal, and dies with the project. But the moment the bench becomes the point, or a second initiative wants to use the same bench, it belongs in a `workspace-*`: the workspace is the *shared* operating layer that inherits goals from many projects (and from routine maintenance) rather than owning one.

**When a family is workspace-ready.** A `workspace-*` earns its existence when the member repos are mature: membership is stable, the repos are structurally homogeneous, coordination tasks recur mechanically, and development happens *upstream* of the family (e.g. the lecture repos are mature delivery surfaces consuming changes from `quantecon-book-theme`, `mystmd` and `actions`; `workspace-lectures` coordinates the downstream effects). A family still being actively designed is better served by the owning project repo until it stabilizes.

## Projects

A `project-*` repo is the durable, human-authored record of an initiative or program that spans multiple repositories: no single code repo can hold the program-level picture, so the project repo is that picture. It holds **no production code** — engines, actions and content live in their own repos.

**Anatomy** (reference model: `project-translation`):

| Path | Role |
|------|------|
| `README.md` | purpose, repo map, the program at a glance, related repos |
| `ROADMAP.md` | the phased plan |
| `NEXT-STEPS.md` | immediate actions and the **decision register** (date, decision, why / alternatives) |
| `research/` | dated, verified point-in-time findings (audits, inventories) |
| `reports/` | dated program status reports |
| `status/` or notes dirs | narrative status layer — interpretation and context, linking to the live `dashboard-*` site for numbers |
| `CLAUDE.md` / `AGENTS.md` | session orientation for AI-assisted work |

**Lifecycle.** Projects are goal-scoped: the repo lives and dies with its goal, not with any repo family. Some goals are *initiatives* with phases and an intended end state; others are *programs* that run indefinitely (a translation program coordinates language editions for as long as they exist). Archive the repo when — and only when — the goal is achieved or absorbed into routine maintenance: its decision register remains the historical record, while any dashboard it incubated lives on as a `dashboard-*` repo and any command bench it carried is retired or promoted to a `workspace-*`.

## Dashboards

A `dashboard-*` repo is a **living reporter**: data store + collector + static dashboard, named for the *domain it measures* (not for the project that created it), because it keeps running long after any project ends.

**Anatomy** (reference models: `status-translations`, `status-projects`):

| Path | Role |
|------|------|
| `collector/` | the script that computes the numbers, plus `config.json` for editorial facts the collector cannot compute (titles, phase labels, pipeline notes) |
| `data/latest.json` | the current snapshot — the versioned **data contract** that the site and any external consumer read |
| `data/history/` | dated snapshots, append-only — trend views come free later |
| `data/qe.dashboard.json` | the manifest: slug, visibility, collection time and freshness thresholds. The build step publishes it at the site root, `/qe.dashboard.json`, where the hub reads it |
| `site/` | the dashboard: static, dependency-free pages, built with the family's shared kit and deployed to the dashboard's own Cloudflare Worker. Dashboards created before the kit stay on GitHub Pages until they move, and a team dashboard never uses Pages |
| `.github/workflows/` | `collect` (cron → commit fresh data) and `publish` (assemble `site/` + `data/` with the build step, then deploy) |

**Principles**

- **Domain-scoped, not project-scoped.** The repo monitors a thing QuantEcon maintains (lecture builds, translations); it is not a project deliverable and does not close with a project.
- **Public or team, declared by the repository.** Most dashboards compute every fact from public GitHub state and publish so anyone can link to them. A dashboard over facts that must not travel (private repositories, costs) is `team`: served behind Cloudflare Access to members of the GitHub team `dashboards`.
- **Machine-written.** Commit history is dominated by the collector; humans touch only the collector, config and site.
- **Data, not narrative.** Numbers plus minimal labels. Interpretation, decisions and plans belong in the owning `project-*` repo or `meta`.
- **Self-contained and relocatable.** The static site plus the versioned data contract means the dashboard can move by moving files and updating one URL: its entry in the hub's `dashboards.yml`.
- **Shared tooling is not a dashboard.** The family's kit and build step live in the reserved `dashboards` repository; a template or action that serves dashboards takes its own type (`template-dashboard`, an action), never the `dashboard-` prefix, which would read as a dashboard *of* that tool.
- **Canonical counting rules live here.** When a dashboard repo and hand-maintained project notes disagree on a metric, the dashboard repo's documented rule is canonical for reporting.

## Workspaces

A `workspace-*` repo is distinct from `project-*`: a `project-*` repo plans and tracks an initiative, whereas a `workspace-*` repo operates across an existing family of repositories (clone-all, run commands across the set, coordinate multi-repo changes).

**Scope and lifecycle.** A workspace is scoped to the *repo family*, not to any initiative — hence `workspace-{collection}`, never `workspace-{project}`. It serves two kinds of work equally: routine maintenance sweeps (dependency bumps, config normalization) and the execution of project rollouts (the project decides a change; the workspace is where the multi-repo branch/edit/PR cycle actually happens). Like a `dashboard-*` repo, it outlives every project that passes through it: it persists as long as the collection does. See *`project-*` vs `workspace-*`* in the decision guide above for the goal-vs-fleet test and the conditions under which a family is workspace-ready.

**Graduation rule.** The workspace is also where cross-repo procedures are rehearsed by hand; once a procedure becomes routine and mechanical, it graduates into `task-*`, `reporter-*` or `action-*` automation — the same incubation relationship `project-*` has to `dashboard-*` repos.

**Anatomy.** A workspace holds tooling and configuration only — it never vendors lecture/book content:

| Path | Role |
|------|------|
| `manifest.yml` | the member repos, in [`tsrc`](https://your-tools.github.io/tsrc/ref/manifest-config/) schema — the source of truth for "which repos are in the family" |
| `bin/` | the runner (`sync`, `foreach`, `tidy`, `doctor`) |
| `Makefile` | task entrypoints (`make sync` / `status` / `pull` / `tidy` / `foreach`) |
| `.claude/` | workspace-scoped Claude Code rules + workspace-only skills |
| `docs/` | ADRs recording design decisions |
| `repos/` | the clone target — **gitignored; member content is never committed here** |

**How they work.** `make sync` clones every repo named in `manifest.yml` into `repos/`; each cloned repo keeps its own remote, history, and PRs (the workspace never vendors content). `bin/foreach` runs a command across the whole set. A coordinated change is *the same branch in each repo → edit → commit per repo → one PR per repo* — there is no aggregate PR — tracked as a workspace issue that links up to the relevant `meta` issue. `make tidy` returns every repo to a clean, up-to-date default branch.

## Automation

QEP-3 names an automation repository for what it does, never for how it runs or what starts it.

- **`reporter-*` reads.** It observes the state of the organization or the web and writes reports or digests. It needs read access only, plus the right to comment.
- **`task-*` writes.** It does a recurring chore that changes something, such as taking backups or archiving repositories.
- **`action-*` is a building block.** Other repositories reference it in their own workflows (`uses: QuantEcon/action-x@v1`).

The read/write split is deliberate: the list of repositories then shows which automations can change things, which is where a security review should look first.

Small shared actions and reusable workflows for lecture builds live together in the reserved [actions](https://github.com/QuantEcon/actions) repository.

## Reserved names

A few repositories have an organization-wide role and take no prefix, such as `meta`, `qeps`, `manual`, `actions` and `dashboards`. QEP-3 lists them all.

Two are easy to misread:

- `projects` is a private record of decisions across software projects. It is not related to the `project-*` prefix.
- `dashboards` is the directory of every dashboard, at [dashboards.quantecon.org](https://dashboards.quantecon.org). It links to dashboards and hosts none.
