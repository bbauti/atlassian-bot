import {
  format,
  parse,
  startOfDay,
  endOfDay,
  eachDayOfInterval,
  isValid,
  parseISO
} from 'date-fns';

export function parseDate(dateString: string): Date {
  const parsed = parse(dateString, 'yyyy-MM-dd', new Date());

  if (!isValid(parsed)) {
    throw new Error(`Invalid date format: ${dateString}. Expected format: YYYY-MM-DD`);
  }

  return parsed;
}

export function formatDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function formatDateTime(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm:ss");
}

export function getStartOfDay(date: Date): Date {
  return startOfDay(date);
}

export function getEndOfDay(date: Date): Date {
  return endOfDay(date);
}

export function generateDateRange(from: Date, to: Date): Date[] {
  return eachDayOfInterval({ start: from, end: to });
}

export function isWithinDay(date: Date, targetDay: Date): boolean {
  const start = getStartOfDay(targetDay);
  const end = getEndOfDay(targetDay);
  return date >= start && date <= end;
}

export function getTodayFormatted(): string {
  return formatDate(new Date());
}

export function parseDateSafe(dateString: string): Date | null {
  try {
    const parsed = parseISO(dateString);
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
