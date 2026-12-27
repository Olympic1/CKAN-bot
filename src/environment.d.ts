declare global {
  namespace NodeJS {
    interface ProcessEnv {
      NODE_ENV: 'development' | 'production'

      DISCORD_TOKEN?: string
      MONGODB_URI?: string
      HEROKU_OAUTH?: string

      BUG_REPORTS_CHANNEL_ID?: string
      FEEDBACK_CHANNEL_ID?: string
      ERROR_LOGS_CHANNEL_ID?: string
    }
  }
}

export {};