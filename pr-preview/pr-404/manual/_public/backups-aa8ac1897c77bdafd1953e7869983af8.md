(tools/backups)=
# Repository Backups

QuantEcon uses an automated backup system to protect our GitHub repositories. The backup workflow runs weekly and stores complete repository mirrors to AWS S3 for disaster recovery.

## Backup repository

The backup infrastructure is managed in:

**[QuantEcon/workflow-backups](https://github.com/QuantEcon/workflow-backups)**

This repository contains:
- The backup automation scripts (Python)
- Configuration for which repositories to back up
- GitHub Actions workflow that runs weekly

## What gets backed up

The backup creates complete git mirrors including:
- All branches
- All tags
- Full commit history
- GitHub issue metadata (optional)

## Viewing the backup configuration

To see which repositories are currently being backed up, check the [`config.yml`](https://github.com/QuantEcon/workflow-backups/blob/main/config.yml) file in the workflow-backups repository.

The configuration supports:
- **Exact repository names**: Specific repos listed by name
- **Regex patterns**: Match multiple repos (e.g., `lecture-.*` backs up all lecture repositories)
- **Exclusions**: Repos or patterns to skip

Example configuration structure:

```yaml
backup:
  organization: "QuantEcon"
  repositories:
    - "my-important-repo"
  patterns:
    - "lecture-.*"
  exclude_repositories:
    - "testing-repo"
```

## Backup schedule

Backups run automatically every week (Sunday at 2 AM UTC) via GitHub Actions.

To run one by hand:

1. Go to the [workflow-backups Actions page](https://github.com/QuantEcon/workflow-backups/actions)
2. Select the "Repository Backup" workflow
3. Click "Run workflow"

## Authentication setup

The backup workflow requires two types of authentication:

### AWS authentication (OIDC)

AWS access uses OIDC authentication (no long-lived credentials):

1. An IAM Identity Provider is configured for GitHub Actions
2. An IAM Role with S3 permissions is created
3. The role ARN is stored as a repository secret: `AWS_ROLE_ARN`

### GitHub token for private repositories

```{important}
**Fine-Grained Personal Access Token (PAT) Setup**

For backing up private repositories, a Fine-Grained PAT must be created with **READ-ONLY** permissions:

1. Go to GitHub Settings → Developer settings → Personal access tokens → Fine-grained tokens
2. Click "Generate new token"
3. Set the following:
   - **Token name**: `quantecon-backup-readonly` (or similar descriptive name)
   - **Expiration**: Set an appropriate expiration (recommend 90 days or custom)
   - **Resource owner**: Select the QuantEcon organization
   - **Repository access**: Select "All repositories" or specific repositories to back up
   - **Permissions**: Set **Repository permissions** to:
     - **Contents**: Read-only
     - **Metadata**: Read-only (automatically selected)
   - All other permissions should remain at "No access"
4. Generate the token and store it as the `REPO_BACKUP_TOKEN` secret in the workflow-backups repository

**Security Note**: The token should have minimal READ-ONLY permissions. Never grant write access for backup operations.
```

For **public repositories only**, the default `GITHUB_TOKEN` works automatically with no additional setup.

## Backup storage structure

Backups are stored in S3 with the following structure:

```
s3://bucket-name/
├── lecture-python/
│   ├── lecture-python-20251127.tar.gz
│   ├── lecture-python-20251120.tar.gz
│   └── lecture-python-20251113.tar.gz
└── QuantEcon.py/
    └── QuantEcon.py-20251127.tar.gz
```

Each backup is a complete git mirror including all branches, tags, and full commit history.

## Restoring from a backup

To restore a repository from backup:

```bash
# 1. Download the backup from S3
aws s3 cp s3://bucket-name/repo-name/repo-name-20251127.tar.gz .

# 2. Extract the archive (contains a bare git mirror)
tar -xzf repo-name-20251127.tar.gz

# 3. Clone from the bare repo to create a working repository
git clone repo-name restored-repo

# 4. Verify the restoration
cd restored-repo
git branch -a   # View all branches
git tag         # View all tags
```

## More information

For detailed setup instructions, CLI options, and restore procedures, see the [workflow-backups README](https://github.com/QuantEcon/workflow-backups#readme).
