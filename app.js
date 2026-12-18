'use strict';

const path = require('path');
const Fastify = require('fastify');
const { maakSchema } = require('./lib/loopschema');

/**
 * @param {{ trustProxy?: boolean, logger?: any }} [opties]
 */
async function maakApp(opties = {}) {
  const app = Fastify({ logger: opties.logger ?? false, trustProxy: !!opties.trustProxy, bodyLimit: 16 * 1024 });

  await app.register(require('@fastify/static'), { root: path.join(__dirname, 'public') });
  // De rekenkern wordt ook in de browser gebruikt.
  await app.register(require('@fastify/static'), { root: path.join(__dirname, 'lib'), prefix: '/lib/', decorateReply: false });

  app.addHook('onSend', async (req, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'same-origin');
    reply.header('Content-Security-Policy', "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:");
  });

  app.setErrorHandler((err, req, reply) => {
    if (err.statusCode && err.statusCode < 500) {
      return reply.code(err.statusCode).send({ fout: 'Ongeldige invoer.' });
    }
    req.log.error(err);
    if (!opties.logger) console.error(err);
    reply.code(500).send({ fout: 'Er ging iets mis op de server.' });
  });
  app.setNotFoundHandler((req, reply) => reply.code(404).send({ fout: 'Niet gevonden.' }));

  const invoer = {
    type: 'object',
    required: ['paren'],
    additionalProperties: false,
    properties: {
      paren: { type: 'integer', minimum: 4, maximum: 40 },
      spelvorm: { type: 'string', enum: ['auto', 'mitchell', 'howell', 'lenen'], default: 'auto' },
      sets: { type: 'integer', minimum: 0, maximum: 20, default: 0 },
      spellenPerRonde: { type: 'integer', minimum: 1, maximum: 8, default: 3 },
      rondes: { type: 'integer', minimum: 0, maximum: 39, default: 0 },
      spellen: { type: 'string', enum: ['rondgaan', 'gekopieerd'], default: 'rondgaan' },
      vasteParen: { type: 'integer', minimum: 0, maximum: 20, default: 0 },
      extraKopieen: { type: 'integer', minimum: 0, maximum: 60, default: 0 },
    },
  };

  // GET /api/schema?paren=14&vasteParen=2  of  POST /api/schema met dezelfde velden als JSON.
  app.get('/api/schema', { schema: { querystring: invoer } }, async (req) => maakSchema(req.query));
  app.post('/api/schema', { schema: { body: invoer } }, async (req) => maakSchema(req.body));

  return app;
}

module.exports = { maakApp };
