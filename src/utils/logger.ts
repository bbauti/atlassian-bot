export const logger = {
  info: (message: string) => {
    console.log(`[INFO] ${message}`);
  },

  success: (message: string) => {
    console.log(`[SUCCESS] ${message}`);
  },

  error: (message: string, error?: unknown) => {
    console.error(`[ERROR] ${message}`);
    if (error) {
      if (error instanceof Error) {
        console.error(`  ${error.message}`);
        if (error.stack) {
          console.error(error.stack);
        }
      } else {
        console.error(error);
      }
    }
  },

  warn: (message: string) => {
    console.warn(`[WARN] ${message}`);
  },

  debug: (message: string, data?: unknown) => {
    if (process.env.DEBUG) {
      console.log(`[DEBUG] ${message}`);
      if (data) {
        console.log(JSON.stringify(data, null, 2));
      }
    }
  },
};
