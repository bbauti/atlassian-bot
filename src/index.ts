#!/usr/bin/env bun

import { loadEnv } from './config/env';
import { logger } from './utils/logger';
import { parseArguments } from './cli/parser';
import { fetchAllData, aggregateDataForDate } from './services/data-aggregator';
import { generateReport } from './services/report-generator';
import { formatDate } from './services/date-utils';

async function main() {
  try {
    logger.info('Loading configuration...');
    loadEnv();

    const { dates } = parseArguments();
    const fromDate = dates[0];
    const toDate = dates[dates.length - 1];

    logger.info(`Processing ${dates.length} date(s) from ${formatDate(fromDate)} to ${formatDate(toDate)}...`);

    const data = await fetchAllData(fromDate, toDate);

    for (let i = 0; i < dates.length; i++) {
      const date = dates[i];
      const dateStr = formatDate(date);

      logger.info(`\n[${i + 1}/${dates.length}] Generating report for ${dateStr}...`);

      const report = aggregateDataForDate(data, date);
      const filepath = await generateReport(report);

      logger.success(`Report saved: ${filepath}`);
    }

    logger.success(`\nAll ${dates.length} reports generated successfully!`);
  } catch (error) {
    logger.error('Fatal error', error);
    process.exit(1);
  }
}

main();
