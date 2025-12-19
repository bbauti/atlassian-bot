// Bitbucket Types
export interface BitbucketCommit {
  hash: string;
  message: string;
  date: string;
  author: {
    raw: string;
    user?: {
      display_name: string;
      uuid: string;
    };
  };
  links: {
    html: {
      href: string;
    };
  };
  repository: {
    name: string;
  };
}

export interface BitbucketPR {
  id: number;
  title: string;
  description: string;
  state: 'OPEN' | 'MERGED' | 'DECLINED' | 'SUPERSEDED';
  created_on: string;
  updated_on: string;
  author: {
    display_name: string;
    uuid?: string;
  };
  links: {
    html: {
      href: string;
    };
    diff?: {
      href: string;
    };
  };
  source: {
    branch: {
      name: string;
    };
    repository: {
      name: string;
      full_name: string;
    };
  };
  destination: {
    branch: {
      name: string;
    };
  };
}

export interface BitbucketDiffStat {
  linesAdded: number;
  linesRemoved: number;
  filesChanged: number;
}

export interface PRWithDiff extends BitbucketPR {
  diff?: string;
  diffStats?: BitbucketDiffStat;
}

export interface BitbucketRepository {
  slug: string;
  name: string;
  full_name: string;
}

export interface BitbucketPaginatedResponse<T> {
  values: T[];
  next?: string;
  page?: number;
  pagelen?: number;
  size?: number;
}

// Jira Types
export interface JiraIssue {
  key: string;
  id: string;
  self: string;
  fields: {
    summary: string;
    description?: {
      content?: Array<{
        content?: Array<{
          text?: string;
        }>;
      }>;
    };
    status: {
      name: string;
      statusCategory?: {
        key: string;
        name: string;
      };
    };
    updated: string;
    created: string;
    issuetype: {
      name: string;
      iconUrl?: string;
    };
    priority?: {
      name: string;
    };
    assignee?: {
      displayName: string;
      emailAddress: string;
    };
  };
}

export interface JiraSearchResponse {
  issues: JiraIssue[];
  startAt: number;
  maxResults: number;
  total: number;
}

// Aggregated Report Data
export interface DailyReport {
  date: string;
  commits: BitbucketCommit[];
  pullRequests: BitbucketPR[];
  jiraTasks: JiraIssue[];
  statistics: {
    totalCommits: number;
    totalPRs: number;
    totalTasks: number;
    prsByState: Record<string, number>;
    tasksByStatus: Record<string, number>;
  };
}
