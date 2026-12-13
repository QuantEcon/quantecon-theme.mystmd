(tools/github-actions)=
# GitHub Actions workflows

This page documents QuantEcon's GitHub Actions workflow configurations.

(tools:github-actions:preview)=
## Documentation preview workflow

This manual's repository includes an automated CI workflow that provides documentation previews for pull requests.

### How it works

When you create or update a Pull Request, the `ci.yml` workflow automatically:

1. **Builds** the documentation using mystmd and the QuantEcon manual theme, with the same environment as production
2. **Deploys** a preview to `https://manual.quantecon.org/pr-{number}/`
3. **Comments** on the PR with a direct link to the preview
4. **Updates** the preview when you push new commits to the PR
5. **Cleans up** the preview directory when the PR is closed or merged

The cleanup process includes:
- **Two paths**: A PR merged into `main` is cleaned up by `publish.yml`, in the same job that deploys the live site. Every other closed PR (unmerged, or merged into another branch) is cleaned up by `ci.yml`
- **Serialised gh-pages writes**: All jobs that push to `gh-pages` (preview deploys, cleanup, and the main publish) share one concurrency group, so a concurrent deploy cannot resurrect a deleted preview
- **Verification**: Fetches `origin/gh-pages` after pushing and fails the job if the preview directory is still present
- **Error Handling**: Gracefully handles cases where directories are already removed

### Benefits

- **Visual Feedback**: See exactly how your changes will look before merging
- **Review Process**: Reviewers can easily access the rendered documentation
- **Quality Assurance**: Catch formatting issues and broken links early
- **No Manual Setup**: Everything is automated - just create a PR

### Preview URLs

Previews are accessible at `https://manual.quantecon.org/pr-{number}/`, where `{number}` is your
PR number (e.g. `pr-45` for pull request #45).

### Workflow configuration

The CI workflow is defined in `.github/workflows/ci.yml` and includes:

- **Environment Setup**: Uses the same conda environment as production (`environment.yml`)
- **Build Process**: Runs `myst build --html --execute --strict` in `manual/`, and fails the build on any warning or error mystmd writes
- **Old Addresses**: Runs `.github/scripts/finish-site.mjs`, which keeps each page's old `.html` address working and copies `_redirects/` and `_scripts/` into the site
- **Safe Deployment**: Uses subdirectory deployment to avoid conflicts with the main site
- **Smart Comments**: Creates new preview comments for each build with commit SHA
- **Robust Cleanup**: Removes the preview directory when a PR is closed, with:
  - Rebase-and-retry logic for push operations, failing the job if the push never lands
  - Verification against `origin/gh-pages` (not the local working tree)
  - Graceful handling of edge cases

```{note}
The preview workflow is completely safe and won't interfere with the main documentation site.
It uses subdirectory deployment and preserves all existing content and configuration.

When the main branch publishes to gh-pages, the `publish.yml` workflow is configured with 
`keep_files: true` to preserve existing PR preview directories, so active previews remain 
accessible even after main branch deployments.

Because `peaceiris/actions-gh-pages` pushes from a snapshot of `gh-pages` taken when its
job starts, all jobs that write to the branch are serialised through a shared `gh-pages`
concurrency group — without it, overlapping runs silently undo each other's commits
(this is how deleted previews were resurrected; see issue `#121`).
```

### When the live site is behind `main`

A concurrency group keeps only one waiting job. If a newer job joins the queue, the job already
waiting is cancelled. A cancelled publish leaves the live site behind `main`, and nothing fails loudly:
the run shows as *cancelled* on the commit.

`publish.yml` is arranged to make this unlikely. It builds outside the lock and holds the lock only for
the few seconds of the deploy, and it removes the previews of closed pull requests itself, so a merge
queues one job instead of two.

If it does happen, publish `main` again by hand: go to **Actions**, choose
**Build & Publish to GH Pages**, and click **Run workflow** on `main`. Or:

```bash
gh workflow run publish.yml --ref main
```

Two guards apply to every run:

- **Only `main` is published.** A manual run started on another branch does nothing.
- **Only the newest commit is deployed.** A run that reaches the deploy step after `main` has moved on
  skips the deploy, so that an older build cannot replace a newer site. For the same reason,
  re-running an old cancelled run deploys nothing once `main` has moved. Use **Run workflow** instead.

## GPU-enabled workflows

For lecture repositories that require GPU computation, QuantEcon uses specialized workflows. 

Our GPU-based workflows are now built using [RunsOn](https://runs-on.com).

(tools:github-actions:build-images)=
## Build images

There are two types of build image:

1. Our own custom AMI, which is preloaded with CUDA, cuDNN and LaTeX
2. The AMI provided by RunsOn, which includes Docker support. This is used by `collab.yml` workflows or any containerized workflow.

The benefit of using our own custom AMI is that we can choose the CUDA and cuDNN versions and ensure we are able to use the latest versions to support lectures on JAX and GPU computing. 

It is best to install only system-wide software such as GPU frameworks, toolkits and drivers. 

When setting up a custom AMI we should install the NVIDIA support:

1. [NVIDIA CUDA framework](https://developer.nvidia.com/cuda-downloads)
2. [NVIDIA drivers](https://developer.nvidia.com/cuda-downloads)
3. [NVIDIA cuDNN](https://developer.nvidia.com/cudnn-downloads)

using the latest versions and then LaTeX:

```bash
sudo apt-get -qq update
sudo apt-get install -y     \
texlive-latex-recommended \
texlive-latex-extra       \
texlive-fonts-recommended \
texlive-fonts-extra       \
texlive-xetex             \
latexmk                   \
xindy                     \
dvipng                    \
cm-super 
```

Leave Anaconda and local installs to the GitHub Actions workflow. 

While this incurs a small setup cost in terms of execution time, it provides flexibility in upgrading the Python and Anaconda software stack. 

In addition to Anaconda, you should install GPU-enabled Python packages in the GitHub Action as a setup step.
The current standard across the GPU lecture repositories (e.g. `lecture-jax`, `lecture-python-programming`) is:

```yaml
  - name: Install JAX and Numpyro
    shell: bash -l {0}
    run: |
        pip install -U "jax[cuda13]"
        pip install numpyro
        python scripts/test-jax-install.py
```

```{note}
The `jax[cuda13]` selector installs JAX against the CUDA 13 wheels and is matched to the CUDA / driver
version baked into the custom AMI (see below). Bump this selector when the AMI is rebuilt against a newer
CUDA release.
```

If a lecture also requires `PyTorch` / `Pyro`, add them as a separate install step:

```yaml
  - name: Install PyTorch and Pyro
    shell: bash -l {0}
    run: |
        pip install --pre torch torchvision torchaudio --index-url https://download.pytorch.org/whl/nightly/cu130
        pip install pyro-ppl
```

```{warning}
PyTorch typically lags JAX in terms of compatibility with NVIDIA drivers. It is best to install the nightly
versions to ensure the best compatibility, and to match the CUDA index URL (`cu130`, `cu13x`, ...) to the
CUDA version on the AMI.

You can check the latest on [the PyTorch site](https://pytorch.org) with the installation table.
```

## Standard lecture workflows

A typical QuantEcon lecture repository (e.g. [lecture-python.myst](https://github.com/QuantEcon/lecture-python.myst))
ships the following workflows in `.github/workflows/`:

| Workflow | Trigger | Purpose |
|---|---|---|
| `ci.yml` | Pull requests | Build the lecture and generate a preview for review |
| `cache.yml` | Push to `main` (and schedule) | Execute the full project and save the `_build` execution cache as a workflow artifact |
| `publish.yml` | Push of a `publish*` tag | Build and deploy the live site (see {ref}`Publishing lectures <publish/automatic>`). The `QuantEcon/actions` {ref}`template <tools:templates:workflows>` publishes on push to `main` by default; the lecture repositories set the trigger to a `publish*` tag instead, so that a publish is a deliberate release |
| `linkcheck.yml` | Schedule / manual | Validate internal and external links |
| `collab.yml` | Manual / containerized | Build inside a Docker container on a RunsOn runner (used for `collab` and container workflows) |

PR and `publish` builds restore the `_build` artifact produced by `cache.yml`, so unchanged lectures are
not re-executed. See {ref}`Setting up a cache for GitHub Actions <config:publishing:cache>` for the configuration detail.

(tools:github-actions:quantecon-actions)=
## QuantEcon Actions: reusable build and publish library

```{note}
This is the **target architecture** for QuantEcon lecture CI/CD. New repositories should adopt it and
existing repositories are being migrated over time. See the
{ref}`lecture deployment table <publish/gh-pages-repos>` for the current per-repo status.
```

The [QuantEcon/actions](https://github.com/QuantEcon/actions) repository provides a set of **reusable composite
GitHub Actions** that standardize and speed up lecture builds. Rather than each repository carrying a long,
hand-maintained `publish.yml`, the build is composed from small, independently versioned actions (released
on the `v0` tag line — see [releases](https://github.com/QuantEcon/actions/releases) for the current
version). [lecture-dp](https://github.com/QuantEcon/lecture-dp) is the reference implementation.

The design rests on three pillars:

1. **Containerised environment** — a pre-built Docker image
   `ghcr.io/quantecon/quantecon-build:latest` (Ubuntu 24.04, TeX Live, and a Conda environment pinned to the
   Anaconda 2026.07 package versions, with the Jupyter Book tooling), published to the GitHub Container
   Registry. It is rebuilt when its definition changes, and moves to `latest` only after it passes its smoke
   test. This removes the
   2–3 minute LaTeX install from every run. The container is built from the
   [`containers/`](https://github.com/QuantEcon/actions/tree/main/containers) definitions in the same repo.
2. **Modular actions** — small composable steps with clear responsibilities (see table below).
3. **Two-layer caching** — the container image (environment) plus the Jupyter `_build` cache (execution),
   so only changed lectures are re-executed.

### How the build environment is resolved

Which file governs a repository's build depends on the mode `setup-environment` runs in:

- **Container mode** — when the job runs inside `ghcr.io/quantecon/quantecon-build` (or the full
  `ghcr.io/quantecon/quantecon` image), the **container supplies the base environment**. If the workflow
  passes an `environment-update:` input, the named file is applied as a *delta* on top via
  `conda env update` (~30–60 seconds); if not, the pre-installed packages are used as-is and the
  repository's `environment.yml` is **not consulted**.
- **Standard mode** — on `ubuntu-latest` or any non-container runner, the full conda environment is
  created from the repository's `environment.yml` (cached on its hash), with optional LaTeX install.

So under the container-first architecture a repository's environment file is either a delta or a full
specification — to know which file governs a given build, check whether the workflow sets `container:`
and which input (`environment-update:` vs `environment:`) it passes. The container definitions live in
[`containers/`](https://github.com/QuantEcon/actions/tree/main/containers), and the
[`setup-environment` README](https://github.com/QuantEcon/actions/tree/main/setup-environment) documents
the full input set.

### Available actions

| Action | Role |
|---|---|
| `setup-environment` | Flexible environment setup (optional Conda / LaTeX / ML libs); container-aware |
| `setup-latex` | Install TeX Live (or other apt packages) on a standard runner, caching the downloaded packages |
| `build-lectures` | Build Jupyter Book (HTML, PDF, notebooks) with unified error handling and asset assembly |
| `build-jupyter-cache` | Weekly execution-cache generation on `main` (validates all builders pass before saving) |
| `restore-jupyter-cache` | Read-only cache restore for PR builds (never writes, so PRs can't corrupt the cache) |
| `publish-gh-pages` | Deploy to GitHub Pages using **native artifact deployment** (no `gh-pages` branch); optional custom domain and release assets |
| `preview-netlify` | Deploy PR previews to Netlify with smart PR comments |
| `preview-cloudflare` | Deploy PR previews to Cloudflare Pages (`pr-N.project.pages.dev`) |
| `preview-workers` | Upload a PR preview to an existing Cloudflare Worker, at a URL that stays the same for every push |
| `deploy-cloudflare` | Publish a built site to an existing Cloudflare Worker, and check that it is private or public as intended |
| `restore-gh-pages` | Restore a site that `publish-gh-pages` attached to a release, after checking its checksum (used by the `restore.yml` template) |

```{important}
`publish-gh-pages` deploys via the native GitHub Pages artifact pipeline (`actions/deploy-pages`), so
repositories on this path **do not** have a `gh-pages` branch. The local `ghp-import` fallback documented in
{ref}`Building locally and pushing to GitHub Pages <publish/local>` does not apply to them.
```

### Minimal publish workflow

A migrated `publish.yml` reduces to roughly:

```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    container:
      image: ghcr.io/quantecon/quantecon-build:latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: quantecon/actions/restore-jupyter-cache@v0
      - uses: quantecon/actions/build-lectures@v0
        id: build
        with:
          builder: 'html'
  deploy:
    needs: build
    runs-on: ubuntu-latest
    permissions: { contents: write, pages: write, id-token: write }
    steps:
      - uses: quantecon/actions/publish-gh-pages@v0
        with:
          build-dir: _build/html
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

```{seealso}
The [getting started guide](https://github.com/QuantEcon/actions/blob/main/docs/user/getting-started.md) and
[architecture overview](https://github.com/QuantEcon/actions/blob/main/docs/dev/ARCHITECTURE.md) in the
`QuantEcon/actions` repository document the full set of inputs and the step-by-step process for converting
a repository.
```

## Repository backup workflow

QuantEcon backs up its GitHub repositories to AWS S3 every week, from the
[workflow-backups](https://github.com/QuantEcon/workflow-backups) repository.

See {ref}`Repository backups <tools/backups>` for what is backed up, how authentication is set up, and how to restore.

## Activity and news reports

QuantEcon runs scheduled workflows that summarize organization activity and draft content for
review — weekly/monthly status reports and draft news posts for quantecon.org. These are
*semi-automated* (human-in-the-loop) and managed in the [reports-activity](https://github.com/QuantEcon/reports-activity)
repository (private). See {ref}`Activity reports <tools/reports>` for details.


