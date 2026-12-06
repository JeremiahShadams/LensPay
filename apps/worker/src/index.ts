export interface WorkerConfig {
  databaseUrl: string;
  redisUrl: string;
}

export function createWorker(config: WorkerConfig) {
  let running = false;

  async function start() {
    if (running) return;
    running = true;
    // eslint-disable-next-line no-console
    console.log('[lenspay-worker] idle — ready to process jobs');
  }

  async function stop() {
    running = false;
  }

  async function health() {
    return { status: 'ready', running, service: 'lenspay-worker' };
  }

  return { start, stop, health };
}

const worker = createWorker({
  databaseUrl: process.env.DATABASE_URL ?? '',
  redisUrl: process.env.REDIS_URL ?? '',
});

worker.start().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[lenspay-worker] failed to start', err);
  process.exit(1);
});

export default worker;
