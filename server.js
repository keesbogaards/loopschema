'use strict';

const path = require('path');
const { maakApp } = require('./app');

try {
  process.loadEnvFile(path.join(__dirname, '.env'));
} catch {
  /* geen .env */
}

const PORT = Number(process.env.PORT) || 3001;
const productie = process.env.NODE_ENV === 'production';

async function start() {
  const app = await maakApp({
    trustProxy: process.env.TRUST_PROXY === 'true',
    logger: productie ? { level: 'warn' } : false,
  });

  await app.listen({ port: PORT, host: process.env.HOST || '0.0.0.0' });
  console.log(`Loopschema draait op http://localhost:${PORT}`);

  const stop = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

start().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
