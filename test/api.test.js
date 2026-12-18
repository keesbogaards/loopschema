'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { maakApp } = require('../app');

let app;
before(async () => {
  app = await maakApp();
});
after(async () => {
  await app?.close();
});

test('GET /api/schema geeft een schema terug', async () => {
  const res = await app.inject({ method: 'GET', url: '/api/schema?paren=14&vasteParen=2&extraKopieen=2' });
  assert.equal(res.statusCode, 200);
  const s = res.json();
  assert.equal(s.spelvorm, 'Mitchell');
  assert.equal(s.tafels, 7);
  assert.equal(s.vasteParen.length, 2);
  assert.ok(s.gecontroleerd);
});

test('POST /api/schema werkt met JSON', async () => {
  const res = await app.inject({ method: 'POST', url: '/api/schema', payload: { paren: 8, spelvorm: 'howell' } });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().spelvorm, 'Howell');
});

test('ongeldige invoer geeft 400', async () => {
  for (const url of ['/api/schema', '/api/schema?paren=2', '/api/schema?paren=10&spelvorm=x']) {
    const res = await app.inject({ method: 'GET', url });
    assert.equal(res.statusCode, 400, url);
    assert.equal(res.json().fout, 'Ongeldige invoer.');
  }
});

test('de pagina en de rekenkern worden geserveerd met beveiligingsheaders', async () => {
  const pagina = await app.inject({ method: 'GET', url: '/' });
  assert.equal(pagina.statusCode, 200);
  assert.match(pagina.body, /Loopschema/);
  assert.match(pagina.headers['content-security-policy'], /script-src 'self'/);
  assert.doesNotMatch(pagina.body, /style="/);
  const lib = await app.inject({ method: 'GET', url: '/lib/loopschema.js' });
  assert.equal(lib.statusCode, 200);
  assert.match(lib.body, /maakSchema/);
});

test('onbekende adressen geven 404', async () => {
  const res = await app.inject({ method: 'GET', url: '/bestaat-niet' });
  assert.equal(res.statusCode, 404);
});
