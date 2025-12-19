import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { getBitbucketClient } from '../api/bitbucket';
import { getJiraClient } from '../api/jira';
import { generateSheetEntry } from './llm';
import { formatDate, isWithinDay } from './date-utils';
import { logger } from '../utils/logger';
import { getConfig } from '../config/env';
import type { PRWithDiff, JiraIssue, BitbucketCommit } from '../api/types';

interface FetchedData {
  prs: PRWithDiff[];
  issues: JiraIssue[];
  commits: BitbucketCommit[];
}

function filterByDate<T>(items: T[], targetDate: Date, getDate: (item: T) => string): T[] {
  return items.filter(item => {
    const itemDate = new Date(getDate(item));
    return isWithinDay(itemDate, targetDate);
  });
}

export async function fetchDataForSheets(fromDate: Date, toDate: Date): Promise<FetchedData> {
  logger.info('Fetching data for sheet generation...');

  const bitbucket = getBitbucketClient();
  const jira = getJiraClient();

  const [prsRaw, issues, commits] = await Promise.all([
    bitbucket.getAllMyPullRequests(),
    jira.getAllMyIssues(fromDate, toDate),
    bitbucket.getAllMyCommits(),
  ]);

  const prs = await bitbucket.getPRsWithDiffs(prsRaw);

  logger.info(`Fetched ${prs.length} PRs with diffs, ${issues.length} issues, ${commits.length} commits`);

  return { prs, issues, commits };
}

function generateMarkdown(date: string, done: string[], pending: string[]): string {
  let md = `# Sheet Entry\n\n`;
  md += `## Date: ${date}\n\n`;

  md += `### Done\n\n`;
  if (done.length === 0) {
    md += `_No completed items for this date._\n\n`;
  } else {
    for (const item of done) {
      md += `- ${item}\n`;
    }
    md += '\n';
  }

  md += `### Pending\n\n`;
  if (pending.length === 0) {
    md += `_No pending items for this date._\n\n`;
  } else {
    for (const item of pending) {
      md += `- ${item}\n`;
    }
    md += '\n';
  }

  return md;
}

export async function generateSheetForDate(
  data: FetchedData,
  targetDate: Date
): Promise<string> {
  const dateStr = formatDate(targetDate);
  logger.info(`Generating sheet entry for ${dateStr}...`);

  const prs = filterByDate(data.prs, targetDate, pr => pr.updated_on);
  const issues = filterByDate(data.issues, targetDate, issue => issue.fields.updated);
  const commits = filterByDate(data.commits, targetDate, commit => commit.date);

  logger.info(`Filtered: ${prs.length} PRs, ${issues.length} issues, ${commits.length} commits for ${dateStr}`);

  if (prs.length === 0 && issues.length === 0 && commits.length === 0) {
    logger.warn(`No activity found for ${dateStr}`);
    return generateMarkdown(dateStr, [], []);
  }

  const { done, pending } = await generateSheetEntry({
    date: dateStr,
    prs,
    issues,
    commits,
  });

  return generateMarkdown(dateStr, done, pending);
}

export async function saveSheet(date: string, content: string): Promise<string> {
  const config = getConfig();
  const outputDir = join(config.OUTPUT_DIR, '..', 'sheet_entries');

  await mkdir(outputDir, { recursive: true });

  const filepath = join(outputDir, `${date}.md`);
  await writeFile(filepath, content, 'utf-8');

  logger.success(`Sheet saved to: ${filepath}`);
  return filepath;
}
