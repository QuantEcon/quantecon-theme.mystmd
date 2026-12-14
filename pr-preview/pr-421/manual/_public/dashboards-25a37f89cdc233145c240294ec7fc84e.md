(stats/dashboards)=
# Dashboards

QuantEcon's dashboards are listed at **[dashboards.quantecon.org](https://dashboards.quantecon.org)**, the hub of the dashboard family. This page explains where things live. It no longer keeps its own list, which would only drift from the hub's.

## The hub

The hub is built from one hand-kept file, [`dashboards.yml`](https://github.com/QuantEcon/dashboards/blob/main/dashboards.yml), in [QuantEcon/dashboards](https://github.com/QuantEcon/dashboards). For each dashboard it shows what the dashboard tracks, how often it is collected, who can open it, and, for a public dashboard, how fresh its data is. The same repository holds the family's shared kit (its look, the theme switch, the freshness badge and the bar linking every dashboard to the others) and the build step that ships the kit with each dashboard.

The hub links to dashboards; it does not host them. Each dashboard is its own repository and its own site.

## What a dashboard is

A `dashboard-{domain}` repository (see the [repository types](../styleguide/repos.md)) measures one domain: a collector computes facts from live state on a schedule, commits a versioned JSON data store, and a static site renders it. Repositories created as `status-*` keep that name until each is renamed under QEP-3.

- **Who can see it.** Each repository declares its dashboard `public` or `team`. A team dashboard is served behind Cloudflare Access and opens only for members of the GitHub team `dashboards`. The hub lists both kinds, because its list is public, and marks a team dashboard with a lock.
- **Freshness.** Every page says when its data was collected, so a stale dashboard announces itself instead of quietly misleading. The thresholds follow the collection cadence, so a badge turns orange after about two missed runs: a nightly collector turns orange after 2 days and red after 7, while a dashboard collected twice a day turns orange after 1 and red after 3. Each dashboard publishes its thresholds in a manifest, `qe.dashboard.json`, which the hub reads for its freshness badges.
- **History.** Collectors keep dated snapshots in `data/history/`, so trend views come free once the history accumulates.

The [Lecture Build Status](lectures.md) page on this site complements the dashboards: it reports live build and execution health for each published lecture website.

## Adding a dashboard

Open a pull request on QuantEcon/dashboards that adds the dashboard to `dashboards.yml`. The [conventions](https://github.com/QuantEcon/dashboards/blob/main/docs/conventions.md) there cover naming, visibility, the manifest and the kit.
