import type { DailyReport, BitbucketCommit, BitbucketPR, JiraIssue } from '../api/types';
import { getBitbucketClient } from '../api/bitbucket';
import { getJiraClient } from '../api/jira';
import { logger } from '../utils/logger';
import { formatDate, isWithinDay } from './date-utils';

interface FetchedData {
  commits: BitbucketCommit[];
  pullRequests: BitbucketPR[];
  jiraIssues: JiraIssue[];
}

function calculateStatistics(report: Omit<DailyReport, 'statistics'>): DailyReport['statistics'] {
  const prsByState: Record<string, number> = {};
  const tasksByStatus: Record<string, number> = {};

  for (const pr of report.pullRequests) {
    prsByState[pr.state] = (prsByState[pr.state] || 0) + 1;
  }

  for (const task of report.jiraTasks) {
    const status = task.fields.status.name;
    tasksByStatus[status] = (tasksByStatus[status] || 0) + 1;
  }

  return {
    totalCommits: report.commits.length,
    totalPRs: report.pullRequests.length,
    totalTasks: report.jiraTasks.length,
    prsByState,
    tasksByStatus,
  };
}

function filterByDate<T>(items: T[], targetDate: Date, getDate: (item: T) => string, type?: string): T[] {
  return items.filter(item => {
    if (type === 'pullrequest') logger.debug(`itemDate 1: ${getDate(item)}`);
    const itemDate = new Date(getDate(item));
    if (type === 'pullrequest') {
      logger.debug(`itemDate 2: ${itemDate}`);
      logger.debug(`targetDate: ${targetDate}`);
      logger.debug(`isWithinDay: ${isWithinDay(itemDate, targetDate)}`);
    }
    return isWithinDay(itemDate, targetDate);
  });
}

export async function fetchAllData(fromDate: Date, toDate: Date): Promise<FetchedData> {
  logger.info(`Fetching all data from ${formatDate(fromDate)} to ${formatDate(toDate)}...`);

  const [commits, pullRequests, jiraIssues] = await Promise.allSettled([
    getBitbucketClient().getAllMyCommits(),
    getBitbucketClient().getAllMyPullRequests(),
    getJiraClient().getAllMyIssues(fromDate, toDate),
  ]);

  return {
    commits: commits.status === 'fulfilled' ? commits.value : [],
    pullRequests: pullRequests.status === 'fulfilled' ? pullRequests.value : [],
    jiraIssues: jiraIssues.status === 'fulfilled' ? jiraIssues.value : [],
  };
}

export function aggregateDataForDate(data: FetchedData, targetDate: Date): DailyReport {
  const dateStr = formatDate(targetDate);


  const commits = filterByDate(data.commits, targetDate, c => c.date);
  console.log('data.pullRequests', data.pullRequests.length)
  const pullRequests = filterByDate(data.pullRequests, targetDate, pr => pr.updated_on, 'pullrequest');
  console.log('filteredPullRequests', pullRequests.length)
  const jiraTasks = filterByDate(data.jiraIssues, targetDate, issue => issue.fields.updated);

  const reportWithoutStats: Omit<DailyReport, 'statistics'> = {
    date: dateStr,
    commits,
    pullRequests,
    jiraTasks,
  };

  const statistics = calculateStatistics(reportWithoutStats);

  logger.success(
    `${dateStr}: ${statistics.totalCommits} commits, ${statistics.totalPRs} PRs, ${statistics.totalTasks} tasks`
  );

  return {
    ...reportWithoutStats,
    statistics,
  };
}
