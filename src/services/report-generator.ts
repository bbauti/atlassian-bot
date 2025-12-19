import type { DailyReport } from '../api/types';
import { getConfig } from '../config/env';
import { logger } from '../utils/logger';
import { mkdir, writeFile } from 'fs/promises';
import { dirname, join } from 'path';

function truncateText(text: string, maxLength: number): string {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

function generateMarkdown(report: DailyReport): string {
  const lines: string[] = [];

  // Header
  lines.push(`# Daily Activity Report - ${report.date}`);
  lines.push('');

  // Summary Statistics
  lines.push('## Summary Statistics');
  lines.push(`- **Total Commits:** ${report.statistics.totalCommits}`);
  lines.push(`- **Total Pull Requests:** ${report.statistics.totalPRs}`);

  if (report.statistics.totalPRs > 0) {
    for (const [state, count] of Object.entries(report.statistics.prsByState)) {
      lines.push(`  - ${state}: ${count}`);
    }
  }

  lines.push(`- **Total Jira Tasks:** ${report.statistics.totalTasks}`);

  if (report.statistics.totalTasks > 0) {
    for (const [status, count] of Object.entries(report.statistics.tasksByStatus)) {
      lines.push(`  - ${status}: ${count}`);
    }
  }

  lines.push('');
  lines.push('---');
  lines.push('');

  // Commits Section
  lines.push(`## Commits (${report.statistics.totalCommits})`);
  lines.push('');

  if (report.commits.length === 0) {
    lines.push('No commits found for this day.');
  } else {
    // Group commits by repository
    const commitsByRepo = new Map<string, typeof report.commits>();

    for (const commit of report.commits) {
      const repoName = commit.repository.name;
      if (!commitsByRepo.has(repoName)) {
        commitsByRepo.set(repoName, []);
      }
      commitsByRepo.get(repoName)!.push(commit);
    }

    // Output commits grouped by repo
    for (const [repoName, commits] of commitsByRepo.entries()) {
      lines.push(`### ${repoName}`);
      for (const commit of commits) {
        const shortHash = commit.hash.substring(0, 7);
        const message = truncateText(commit.message.split('\n')[0], 100);
        lines.push(`- [\`${shortHash}\`](${commit.links.html.href}) - ${message}`);
      }
      lines.push('');
    }
  }

  lines.push('---');
  lines.push('');

  // Pull Requests Section
  lines.push(`## Pull Requests (${report.statistics.totalPRs})`);
  lines.push('');

  if (report.pullRequests.length === 0) {
    lines.push('No pull requests found for this day.');
  } else {
    // Group PRs by state
    const prsByState = new Map<string, typeof report.pullRequests>();

    for (const pr of report.pullRequests) {
      if (!prsByState.has(pr.state)) {
        prsByState.set(pr.state, []);
      }
      prsByState.get(pr.state)!.push(pr);
    }

    // Output PRs grouped by state
    const stateOrder = ['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED'];

    for (const state of stateOrder) {
      const prs = prsByState.get(state);
      if (!prs || prs.length === 0) continue;

      lines.push(`### ${state} PRs`);
      for (const pr of prs) {
        const repoName = pr.source.repository.name;
        lines.push(`- **[${pr.title}](${pr.links.html.href})** - \`${repoName}\` - ${pr.state}`);

        if (pr.description) {
          const description = truncateText(pr.description, 200);
          lines.push(`  > ${description}`);
        }

        lines.push('');
      }
    }
  }

  lines.push('---');
  lines.push('');

  // Jira Tasks Section
  lines.push(`## Jira Tasks (${report.statistics.totalTasks})`);
  lines.push('');

  if (report.jiraTasks.length === 0) {
    lines.push('No Jira tasks found for this day.');
  } else {
    const config = getConfig();
    const jiraBaseUrl = config.JIRA_BASE_URL;

    for (const task of report.jiraTasks) {
      const taskUrl = `${jiraBaseUrl}/browse/${task.key}`;
      const status = task.fields.status.name;
      const summary = task.fields.summary;
      const issueType = task.fields.issuetype.name;

      lines.push(
        `- **[${task.key}](${taskUrl})** - ${summary} - \`${status}\` - _${issueType}_`
      );
    }
  }

  lines.push('');
  lines.push('---');
  lines.push('');

  // Footer
  const timestamp = new Date().toISOString();
  lines.push(`*Report generated on ${timestamp}*`);

  return lines.join('\n');
}

export async function generateReport(report: DailyReport): Promise<string> {
  const config = getConfig();
  const outputDir = config.OUTPUT_DIR;

  // Create output directory if it doesn't exist
  await mkdir(outputDir, { recursive: true });

  // Generate filename
  const filename = `daily-report-${report.date}.md`;
  const filepath = join(outputDir, filename);

  // Generate markdown content
  const markdown = generateMarkdown(report);

  // Write to file
  await writeFile(filepath, markdown, 'utf-8');

  logger.success(`Report saved to: ${filepath}`);

  return filepath;
}
