import { Command } from 'commander';
import { parseDate, generateDateRange, getTodayFormatted } from '../services/date-utils';

export interface CLIOptions {
  dates: Date[];
}

export function parseArguments(): CLIOptions {
  const program = new Command();

  program
    .name('atlassian-bot')
    .description('Generate daily activity reports from Bitbucket and Jira')
    .version('1.0.0')
    .option('--date <date>', 'Generate report for a specific date (YYYY-MM-DD)')
    .option('--from <date>', 'Start date for range (YYYY-MM-DD)')
    .option('--to <date>', 'End date for range (YYYY-MM-DD)')
    .parse();

  const options = program.opts();

  // Validate and process options
  let dates: Date[];

  if (options.date) {
    // Single date mode
    if (options.from || options.to) {
      console.error('Error: Cannot use --date with --from or --to');
      process.exit(1);
    }

    try {
      const date = parseDate(options.date);
      dates = [date];
    } catch (error) {
      console.error(`Error: ${error instanceof Error ? error.message : 'Invalid date format'}`);
      process.exit(1);
    }
  } else if (options.from || options.to) {
    // Date range mode
    if (!options.from || !options.to) {
      console.error('Error: Both --from and --to are required for date range');
      process.exit(1);
    }

    try {
      const fromDate = parseDate(options.from);
      const toDate = parseDate(options.to);

      if (fromDate > toDate) {
        console.error('Error: --from date must be before or equal to --to date');
        process.exit(1);
      }

      dates = generateDateRange(fromDate, toDate);
    } catch (error) {
      console.error(`Error: ${error instanceof Error ? error.message : 'Invalid date format'}`);
      process.exit(1);
    }
  } else {
    // Default: today
    const today = getTodayFormatted();
    try {
      dates = [parseDate(today)];
    } catch (error) {
      console.error('Error: Failed to parse today\'s date');
      process.exit(1);
    }
  }

  return { dates };
}
