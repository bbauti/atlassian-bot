#!/usr/bin/env bun

import { loadEnv } from './config/env';
import { logger } from './utils/logger';
import { parseArguments } from './cli/parser';
import { fetchDataForSheets, generateSheetForDate, saveSheet } from './services/sheet-generator';
import { formatDate } from './services/date-utils';

async function main() {
  try {
    logger.info('Loading configuration...');
    loadEnv();

    const { dates } = parseArguments();
    const fromDate = dates[0];
    const toDate = dates[dates.length - 1];

    logger.info(`Generating sheet entries for ${dates.length} date(s)...`);

    const data = await fetchDataForSheets(fromDate, toDate);

    for (let i = 0; i < dates.length; i++) {
      const date = dates[i];
      const dateStr = formatDate(date);

      logger.info(`\n[${i + 1}/${dates.length}] Processing ${dateStr}...`);

      const content = await generateSheetForDate(data, date);
      await saveSheet(dateStr, content);
    }

    logger.success(`\nAll ${dates.length} sheet entries generated!`);
  } catch (error) {
    logger.error('Fatal error', error);
    process.exit(1);
  }
}

main();
