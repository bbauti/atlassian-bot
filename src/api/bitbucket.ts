import type {
  BitbucketCommit,
  BitbucketPR,
  BitbucketPaginatedResponse,
  BitbucketDiffStat,
  PRWithDiff,
} from './types';
import { getConfig } from '../config/env';
import { logger } from '../utils/logger';

const BITBUCKET_API_BASE = 'https://api.bitbucket.org/2.0';
const MAX_PAGE_LENGTH = 100;

class BitbucketClient {
  private email: string;
  private workspace: string;
  private userUuid: string;
  private repos: string[];
  private authHeader: string;

  constructor() {
    const config = getConfig();
    this.email = config.BITBUCKET_EMAIL;
    this.workspace = config.BITBUCKET_WORKSPACE;
    this.userUuid = config.BITBUCKET_USER_UUID;
    this.repos = config.BITBUCKET_REPOS.split(',').map(r => r.trim());
    this.authHeader = `Basic ${btoa(`${config.BITBUCKET_EMAIL}:${config.BITBUCKET_API_TOKEN}`)}`;
  }

  private async fetch<T>(url: string): Promise<T> {
    logger.debug(`Fetching: ${url}`);
    
    const response = await fetch(url, {
      headers: {
        Authorization: this.authHeader,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Bitbucket API error: ${response.status} ${response.statusText}\n${errorText}`);
    }

    return response.json() as Promise<T>;
  }

  async getAllMyPullRequests(): Promise<BitbucketPR[]> {
    logger.info('Fetching pull requests...');
    
    const encodedUuid = encodeURIComponent(this.userUuid);
    const url = `${BITBUCKET_API_BASE}/workspaces/${this.workspace}/pullrequests/${encodedUuid}?pagelen=50`;
    
    try {
      const data = await this.fetch<BitbucketPaginatedResponse<BitbucketPR>>(url);
      logger.info(`Found ${data.values.length} pull requests`);
      return data.values;
    } catch (error) {
      logger.error('Failed to fetch pull requests', error);
      return [];
    }
  }

  private async getMyCommitsFromRepo(repoSlug: string): Promise<BitbucketCommit[]> {
    const url = `${BITBUCKET_API_BASE}/repositories/${this.workspace}/${repoSlug}/commits?pagelen=${MAX_PAGE_LENGTH}`;
    
    try {
      const data = await this.fetch<BitbucketPaginatedResponse<BitbucketCommit>>(url);
      
      const myCommits = data.values.filter(commit => {
        const authorUuid = commit.author?.user?.uuid;
        const authorEmail = commit.author?.raw?.toLowerCase() || '';
        return authorUuid === this.userUuid || authorEmail.includes(this.email.toLowerCase());
      });
      
      if (myCommits.length > 0) {
        logger.info(`Found ${myCommits.length} commits in ${repoSlug}`);
      }
      
      return myCommits;
    } catch (error) {
      logger.error(`Failed to fetch commits from ${repoSlug}`, error);
      return [];
    }
  }

  async getAllMyCommits(): Promise<BitbucketCommit[]> {
    logger.info(`Fetching commits from ${this.repos.length} repositories...`);
    
    const commitPromises = this.repos.map(repo => this.getMyCommitsFromRepo(repo));
    const results = await Promise.allSettled(commitPromises);
    
    const allCommits: BitbucketCommit[] = [];
    for (const result of results) {
      if (result.status === 'fulfilled') {
        allCommits.push(...result.value);
      }
    }

    logger.info(`Found ${allCommits.length} total commits`);
    return allCommits;
  }

  async getPRDiff(repoFullName: string, prId: number): Promise<string> {
    const url = `${BITBUCKET_API_BASE}/repositories/${repoFullName}/pullrequests/${prId}/diff`;
    
    try {
      const response = await fetch(url, {
        headers: {
          Authorization: this.authHeader,
          Accept: 'text/plain',
        },
      });

      if (!response.ok) {
        return '';
      }

      return await response.text();
    } catch {
      return '';
    }
  }

  async getPRDiffStat(repoFullName: string, prId: number): Promise<BitbucketDiffStat> {
    const url = `${BITBUCKET_API_BASE}/repositories/${repoFullName}/pullrequests/${prId}/diffstat`;
    
    try {
      interface DiffStatValue {
        lines_added: number;
        lines_removed: number;
      }
      const data = await this.fetch<BitbucketPaginatedResponse<DiffStatValue>>(url);
      
      let linesAdded = 0;
      let linesRemoved = 0;
      
      for (const file of data.values) {
        linesAdded += file.lines_added || 0;
        linesRemoved += file.lines_removed || 0;
      }

      return {
        linesAdded,
        linesRemoved,
        filesChanged: data.values.length,
      };
    } catch {
      return { linesAdded: 0, linesRemoved: 0, filesChanged: 0 };
    }
  }

  async getPRsWithDiffs(prs: BitbucketPR[]): Promise<PRWithDiff[]> {
    logger.info(`Fetching diffs for ${prs.length} pull requests...`);
    
    const prsWithDiffs: PRWithDiff[] = [];
    
    for (const pr of prs) {
      const repoFullName = pr.source.repository.full_name;
      const [diff, diffStats] = await Promise.all([
        this.getPRDiff(repoFullName, pr.id),
        this.getPRDiffStat(repoFullName, pr.id),
      ]);
      
      prsWithDiffs.push({ ...pr, diff, diffStats });
    }
    
    return prsWithDiffs;
  }
}

let _bitbucketClientInstance: BitbucketClient | null = null;

export function getBitbucketClient(): BitbucketClient {
  if (!_bitbucketClientInstance) {
    _bitbucketClientInstance = new BitbucketClient();
  }
  return _bitbucketClientInstance;
}
