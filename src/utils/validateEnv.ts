import { logger } from './logger';

interface IVariables {
  name: string
  value: string | undefined
}

const envVariables: IVariables[] = [
  { name: 'DISCORD_TOKEN', value: process.env.DISCORD_TOKEN },
  { name: 'MONGODB_URI', value: process.env.MONGODB_URI },
  { name: 'HEROKU_OAUTH', value: process.env.HEROKU_OAUTH },
  { name: 'BUG_REPORTS_CHANNEL_ID', value: process.env.BUG_REPORTS_CHANNEL_ID },
  { name: 'FEEDBACK_CHANNEL_ID', value: process.env.FEEDBACK_CHANNEL_ID },
  { name: 'ERROR_LOGS_CHANNEL_ID', value: process.env.ERROR_LOGS_CHANNEL_ID }
];

/** Validate the environment variables. */
export function validateEnv(): boolean {
  let missing = false;

  for (const variable of envVariables) {
    if (!variable.value) {
      logger.warn(`ENV: "${variable.name}" werd niet opgegeven in het .env bestand. Dit kan nodig zijn voor sommige commando's.`);
      missing = true;
    }
  }

  return !missing;
}