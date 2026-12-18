'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { maakSchema } = require('../lib/loopschema');

const tafelsUniek = (s) => s.rondes.every((rij) => {
  const t = rij.filter((g) => g.tafel != null).map((g) => g.tafel);
  return new Set(t).size === t.length;
});

test('elk aantal paren van 4 t/m 40 geeft een geldig schema', () => {
  for (let paren = 4; paren <= 40; paren++) {
    for (const spelvorm of ['mitchell', 'howell']) {
      const s = maakSchema({ paren, spelvorm });
      assert.ok(s.gecontroleerd, `${spelvorm} ${paren} paren`);
      assert.ok(tafelsUniek(s), `${spelvorm} ${paren} paren: twee wedstrijden aan één tafel`);
    }
  }
});

test('zonder vaste paren blijven bij Mitchell alle spellen liggen', () => {
  const s = maakSchema({ paren: 14, spelvorm: 'mitchell', vasteParen: 0 });
  assert.equal(s.verplaatsingen, 0);
  assert.equal(s.verplaatsingenStandaard, 42);
});

test('vaste paren houden de hele avond hun tafel', () => {
  for (const paren of [10, 14, 15, 20, 27]) {
    const s = maakSchema({ paren, spelvorm: 'mitchell', vasteParen: 3 });
    assert.equal(s.vasteParen.length, 3);
    for (const { paar, tafel } of s.vasteParen) {
      for (const rij of s.rondes) {
        const g = rij.find((x) => x.ns === paar || x.ow === paar);
        if (g && !g.rust) assert.equal(g.tafel, tafel, `${paar} bij ${paren} paren`);
      }
    }
    assert.ok(s.gecontroleerd);
    assert.ok(s.verplaatsingen < s.verplaatsingenStandaard);
  }
});

test('Howell staat maar één vast paar toe', () => {
  const s = maakSchema({ paren: 8, spelvorm: 'howell', vasteParen: 3 });
  assert.equal(s.vasteParen.length, 1);
  assert.ok(s.meldingen.some((m) => m.includes('maar één paar')));
});

test('extra kopieën verminderen het aantal verplaatsingen', () => {
  const zonder = maakSchema({ paren: 14, spelvorm: 'mitchell', vasteParen: 2 });
  const met = maakSchema({ paren: 14, spelvorm: 'mitchell', vasteParen: 2, extraKopieen: 5 });
  assert.ok(met.verplaatsingen < zonder.verplaatsingen);
  assert.equal(met.extraKopieen.reduce((a, b) => a + b.aantal, 0), 5);
  assert.equal(met.aantalSpellen, zonder.aantalSpellen + 5 * 3);
  assert.ok(met.gecontroleerd);
  // De curve daalt steeds
  for (let i = 1; i < zonder.kopieCurve.length; i++) {
    assert.ok(zonder.kopieCurve[i].verplaatsingen < zonder.kopieCurve[i - 1].verplaatsingen);
  }
});

test('oneven aantal paren geeft elke ronde precies één rustend paar', () => {
  for (const spelvorm of ['mitchell', 'howell']) {
    const s = maakSchema({ paren: 13, spelvorm });
    for (const rij of s.rondes) assert.equal(rij.filter((g) => g.rust).length, 1, spelvorm);
  }
});

test('gekopieerde spellen verplaatsen nooit', () => {
  const s = maakSchema({ paren: 16, spellen: 'gekopieerd', vasteParen: 2 });
  assert.equal(s.verplaatsingen, 0);
  assert.ok(s.rondes.flat().every((g) => g.daarna == null));
});

test('vaste sets met lenende tafels: 16 paren, 8 tafels, 6 sets', () => {
  const s = maakSchema({ paren: 16, spelvorm: 'lenen', sets: 6, spellenPerRonde: 4 });
  assert.equal(s.spelvorm, 'Vaste sets');
  assert.equal(s.tafels, 8);
  assert.equal(s.rondes.length, 6);
  assert.equal(s.aantalSpellen, 24);
  assert.ok(s.gecontroleerd);
  // tafel 3 t/m 8 houden hun eigen set
  for (let t = 3; t <= 8; t++) {
    const sets = new Set(s.rondes.map((rij) => rij.find((g) => g.tafel === t).set));
    assert.equal(sets.size, 1, `tafel ${t}`);
  }
  // elke ronde lenen tafel 1 en 2 een set van een andere tafel, en die tafel weet het
  for (const rij of s.rondes) {
    for (const t of [1, 2]) {
      const g = rij.find((x) => x.tafel === t);
      const eigenaar = rij.find((x) => x.tafel === g.deeltMet);
      assert.equal(eigenaar.set, g.set);
      assert.equal(eigenaar.deeltMet, t);
    }
  }
  // elk paar speelt alle 6 sets precies één keer
  for (const p of s.paarVolgorde) {
    const sets = s.rondes.map((rij) => rij.find((g) => g.ns === p || g.ow === p).set);
    assert.equal(new Set(sets).size, 6, p);
  }
});

test('vaste sets: ook andere aantallen geven een geldig schema', () => {
  for (const [paren, sets] of [[12, 5], [14, 6], [15, 6], [18, 8], [20, 8], [24, 10]]) {
    const s = maakSchema({ paren, spelvorm: 'lenen', sets });
    assert.ok(s.gecontroleerd, `${paren} paren, ${sets} sets`);
    assert.ok(s.rondes.length >= 1);
  }
});
