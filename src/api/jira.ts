import type { JiraIssue, JiraSearchResponse } from './types';
import { getConfig } from '../config/env';
import { logger } from '../utils/logger';
import { formatDate } from '../services/date-utils';

const MAX_RESULTS = 1000;

class JiraClient {
  private baseUrl: string;
  private email: string;
  private apiToken: string;
  private authHeader: string;

  constructor() {
    const config = getConfig();
    this.baseUrl = config.JIRA_BASE_URL.replace(/\/$/, '');
    this.email = config.JIRA_EMAIL;
    this.apiToken = config.JIRA_API_TOKEN;
    this.authHeader = `Basic ${btoa(`${this.email}:${this.apiToken}`)}`;
  }

  private async fetch<T>(url: string): Promise<T> {
    logger.debug(`Fetching: ${url}`);
    
    const response = await fetch(url, {
      headers: {
        Authorization: this.authHeader,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Jira API error: ${response.status} ${response.statusText}\n${errorText}`);
    }

    return response.json() as Promise<T>;
  }

  async getAllMyIssues(fromDate: Date, toDate: Date): Promise<JiraIssue[]> {
    const fromStr = formatDate(fromDate);
    const toStr = formatDate(new Date(toDate.getTime() + 24 * 60 * 60 * 1000));
    
    const jql = `assignee = "${this.email}" AND updated >= "${fromStr}" AND updated < "${toStr}"`;
    logger.info(`Fetching Jira issues from ${fromStr} to ${formatDate(toDate)}...`);
    logger.debug(`JQL Query: ${jql}`);

    const params = new URLSearchParams({
      jql,
      maxResults: String(MAX_RESULTS),
      fields: 'summary,description,status,updated,created,issuetype,priority,assignee',
    });

    const url = `${this.baseUrl}/rest/api/3/search/jql?${params.toString()}`;

    try {
      const data = await this.fetch<JiraSearchResponse>(url);
      logger.info(`Found ${data.issues.length} Jira issues`);
      return data.issues;
    } catch (error) {
      logger.error('Failed to fetch Jira issues', error);
      return [];
    }
  }
}

let _jiraClientInstance: JiraClient | null = null;

export function getJiraClient(): JiraClient {
  if (!_jiraClientInstance) {
    _jiraClientInstance = new JiraClient();
  }
  return _jiraClientInstance;
}
