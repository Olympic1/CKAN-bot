const levels = ['debug', 'info', 'warn', 'error'] as const;

export type LogLevel = typeof levels[number];
export type Logger = Record<LogLevel, (message: string, error?: unknown) => void>;

export function isLogLevel(value: string): value is LogLevel {
  return (levels as readonly string[]).includes(value);
}

export function createLogger(minimum: LogLevel): Logger {
  const log = (level: LogLevel) => (message: string, error?: unknown) => {
    if (levels.indexOf(level) < levels.indexOf(minimum)) return;

    const line = `${new Date().toISOString()} [${level.toUpperCase()}] ${message}`;
    if (error === undefined) console[level](line);
    else console[level](line, error);
  };

  return { debug: log('debug'), info: log('info'), warn: log('warn'), error: log('error') };
}
