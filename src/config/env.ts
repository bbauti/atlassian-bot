import { z } from 'zod';

const envSchema = z.object({
  BITBUCKET_EMAIL: z.string().email('BITBUCKET_EMAIL must be a valid email'),
  BITBUCKET_API_TOKEN: z.string().min(1, 'BITBUCKET_API_TOKEN is required'),
  BITBUCKET_WORKSPACE: z.string().min(1, 'BITBUCKET_WORKSPACE is required'),
  BITBUCKET_USER_UUID: z.string().min(1, 'BITBUCKET_USER_UUID is required'),
  BITBUCKET_REPOS: z.string().min(1, 'BITBUCKET_REPOS is required'),

  JIRA_BASE_URL: z.string().url('JIRA_BASE_URL must be a valid URL'),
  JIRA_EMAIL: z.string().email('JIRA_EMAIL must be a valid email'),
  JIRA_API_TOKEN: z.string().min(1, 'JIRA_API_TOKEN is required'),

  GROQ_API_KEY: z.string().min(1, 'GROQ_API_KEY is required'),

  TIMEZONE: z.string().default('UTC'),
  OUTPUT_DIR: z.string().default('./docs'),
});

export type EnvConfig = z.infer<typeof envSchema>;

let cachedConfig: EnvConfig | null = null;

export function loadEnv(): EnvConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  try {
    const parsed = envSchema.parse(process.env);
    cachedConfig = parsed;
    return parsed;
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('Environment validation failed:');
      error.errors.forEach((err) => {
        console.error(`  - ${err.path.join('.')}: ${err.message}`);
      });
      console.error('\nPlease check your .env file against .env.example');
      process.exit(1);
    }
    throw error;
  }
}

export function getConfig(): EnvConfig {
  if (!cachedConfig) {
    throw new Error('Config not loaded. Call loadEnv() first.');
  }
  return cachedConfig;
}
