# Atlassian Bot

A CLI tool to generate daily activity reports from Bitbucket and Jira.

## Features

- Fetch all commits made by you from all repositories in a Bitbucket workspace
- Fetch all pull requests where you are involved (author or participant)
- Fetch all Jira tasks assigned to you that were modified on a specific date
- Generate Markdown reports with statistics and direct links
- Support for single date or date range reporting

## Prerequisites

- [Bun](https://bun.sh) runtime installed
- Bitbucket workspace access with API token
- Jira access with API token

## Installation

1. Clone this repository
2. Install dependencies:

```bash
bun install
```

3. Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

4. Edit `.env` with your credentials:

```env
# Bitbucket Configuration
BITBUCKET_EMAIL=your-email@company.com
BITBUCKET_API_TOKEN=your-api-token
BITBUCKET_WORKSPACE=your-workspace
BITBUCKET_USER_UUID={your-uuid}

# Jira Configuration
JIRA_BASE_URL=https://your-domain.atlassian.net
JIRA_EMAIL=your-email@company.com
JIRA_API_TOKEN=your-api-token

# Optional
TIMEZONE=America/New_York
OUTPUT_DIR=./docs
```

## Getting Credentials

### Bitbucket API Token

1. Go to [Atlassian API Tokens](https://id.atlassian.com/manage-profile/security/api-tokens)
2. Create a new API token with these Bitbucket scopes:
   - `read:repository:bitbucket` - Read repositories
   - `read:pullrequest:bitbucket` - Read pull requests
   - `read:me` - Read user info
3. Copy the generated token to `BITBUCKET_API_TOKEN`
4. Use the same email address in `BITBUCKET_EMAIL` that you used to create the token

### Bitbucket User UUID

1. Go to your Bitbucket profile
2. Look at the URL - it will be: `https://bitbucket.org/{your-uuid}/`
3. Copy the UUID (including curly braces) to `BITBUCKET_USER_UUID`

### Jira API Token

1. Go to [Atlassian API Tokens](https://id.atlassian.com/manage-profile/security/api-tokens)
2. Create a new API token (you can use the same token as Bitbucket)
3. Copy the token to `JIRA_API_TOKEN`

## Usage

### Generate report for today

```bash
bun start
```

### Generate report for a specific date

```bash
bun start --date 2025-12-15
```

### Generate reports for a date range

```bash
bun start --from 2025-12-01 --to 2025-12-15
```

This will generate individual reports for each day in the range.

## Output

Reports are saved to the `./docs` directory (configurable via `OUTPUT_DIR` in `.env`).

Each report is named: `daily-report-YYYY-MM-DD.md`

### Report Structure

- **Summary Statistics**: Total counts of commits, PRs, and tasks
- **Commits**: Grouped by repository with links
- **Pull Requests**: Grouped by state (Open, Merged, Declined)
- **Jira Tasks**: With status and direct links

## Development

### Type checking

```bash
bun run type-check
```

### Watch mode

```bash
bun run dev
```

### Build

```bash
bun run build
```

## Project Structure

```
atlassian-bot/
├── src/
│   ├── index.ts              # Entry point
│   ├── cli/
│   │   └── parser.ts         # CLI argument parsing
│   ├── api/
│   │   ├── bitbucket.ts      # Bitbucket API client
│   │   ├── jira.ts           # Jira API client
│   │   └── types.ts          # TypeScript types
│   ├── services/
│   │   ├── data-aggregator.ts    # Data aggregation
│   │   ├── report-generator.ts   # Markdown generation
│   │   └── date-utils.ts         # Date utilities
│   ├── config/
│   │   └── env.ts            # Environment config
│   └── utils/
│       └── logger.ts         # Logging utilities
├── docs/                     # Generated reports
├── .env.example
├── package.json
└── tsconfig.json
```

## Troubleshooting

### Enable Debug Logging

Run with debug mode to see detailed API requests:

```bash
DEBUG=1 bun start --date 2025-12-19
```

### Authentication Errors

**Bitbucket 401 Unauthorized:**
- Verify your API token is valid and not expired
- Make sure you're using the token itself, not a username/password
- Check that the token has `repository` and `pullrequest` scopes
- Verify your workspace name is correct (case-sensitive)

**Jira Authentication:**
- Check that your Jira API token is valid
- Ensure your email in `.env` matches your Jira account
- Verify the JIRA_BASE_URL is correct

### No Data Found

- Verify the date format is YYYY-MM-DD
- Check that you actually have activity on the specified date
- Ensure your workspace name is correct

### Rate Limiting

The tool includes automatic retry with exponential backoff for rate limiting. If you hit rate limits:

- Reduce the date range
- Wait a few minutes and try again