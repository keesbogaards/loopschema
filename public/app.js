'use strict';

// Bediening van het loopschema-scherm. Het rekenwerk zit in /lib/loopschema.js (window.Loopschema).
(function () {
  const L = window.Loopschema;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const getal = (id, lo, hi, d) => {
    const v = parseFloat($(id).value);
    return Number.isNaN(v) ? d : Math.min(hi, Math.max(lo, v));
  };
  const hm = (m) => {
    m = Math.round(m);
    return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  };

  let s, namen, tijden;
  const vast = () => new Map(s.vasteParen.map((v) => [v.paar, v.tafel]));
  const lab = L.label;
  const nm = (p) => namen[s.paarVolgorde.indexOf(p)] || '';
  const bd = (set) => L.spellen(set, s.spellenPerRonde);
  const bdc = (g) => bd(g.set) + (g.kopie ? ' ' + g.kopie : '') + (g.deeltMet ? ` <small class="deel">deelt met tafel ${g.deeltMet}</small>` : '');
  const naar = (g, i) => {
    if (g.daarna == null) return i < s.rondes.length - 1 && !s.gekopieerd && s.spelvorm !== 'Vaste sets' ? '<span class="stay">niet meer nodig</span>' : '—';
    if (g.daarna === 'blijft') return '<span class="stay">blijven liggen</span>';
    const t = g.daarna === 'bijleg' ? 'bijlegtafel' : 'tafel ' + g.daarna;
    const later = g.daarnaRonde > i + 2 ? ` <small>(voor ronde ${g.daarnaRonde})</small>` : '';
    return `<b class="mv">→ ${t}</b>${later}`;
  };

  function bouw() {
    s = L.maakSchema({
      paren: getal('pairs', 4, 40, 14),
      spelvorm: $('mode').value,
      spellenPerRonde: getal('bpr', 1, 8, 3),
      rondes: getal('rounds', 0, 39, 0),
      sets: getal('sets', 0, 20, 0),
      spellen: $('boards').value === 'copy' ? 'gekopieerd' : 'rondgaan',
      vasteParen: getal('stat', 0, 20, 2),
      extraKopieen: getal('extra', 0, 60, 0),
    });
    namen = $('names').value.split('\n').map((x) => x.trim());
    const [h, m] = ($('start').value || '19:30').split(':').map(Number);
    const perRonde = s.spellenPerRonde * getal('mins', 4, 12, 7.5);
    const start = h * 60 + m;
    tijden = s.rondes.map((_, i) => start + i * perRonde);
    const einde = start + s.rondes.length * perRonde;
    const vp = vast();

    // Samenvatting
    $('sum').innerHTML = [
      [s.spelvorm, 'spelvorm'], [s.tafels, 'tafels'], [s.rondes.length, 'rondes'],
      [s.aantalSpellen, s.gekopieerd ? `spellen (× ${s.tafels} kopieën)` : 'spellen nodig'],
      [vp.size, 'vaste paren'], [hm(einde), 'verwacht einde'],
    ].map(([b, t]) => `<div class="stat"><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('') +
      `<ul class="notes">${s.meldingen.map((n) => `<li>${esc(n)}</li>`).join('')}` +
      `<li class="${s.gecontroleerd ? 'ok' : 'bad'}">${s.gecontroleerd ? 'Gecontroleerd: geen paar speelt een spel of tegenstander dubbel.' : 'Let op: dit schema bevat een dubbele ontmoeting.'}</li></ul>`;

    // Wat levert een extra kopie op?
    const gekozen = Math.min(Math.round(getal('extra', 0, 60, 0)), s.kopieCurve.length - 1);
    if (s.gekopieerd || s.kopieCurve.length < 2) {
      $('curve').innerHTML = '';
    } else {
      $('curve').innerHTML = '<h3>Wat levert een extra kopie op?</h3><div class="cv">' +
        s.kopieCurve.map((x) => `<div class="${x.kopieen === gekozen ? 'on' : ''}"><span>${x.kopieen}</span><i></i><em>${x.verplaatsingen}</em></div>`).join('') +
        `</div><p class="hint2">Links het aantal extra gekopieerde sets, rechts hoe vaak er dan nog een stapel spellen verplaatst wordt (gewone ${esc(s.spelvorm)}: ${s.verplaatsingenStandaard}).</p>`;
      // Breedtes via JavaScript: de Content-Security-Policy staat geen style-attributen in HTML toe.
      $('curve').querySelectorAll('.cv i').forEach((el, i) => {
        const v = s.kopieCurve[i].verplaatsingen;
        el.style.width = (s.verplaatsingenStandaard ? Math.max(2, (v / s.verplaatsingenStandaard) * 100) : 0) + '%';
      });
    }

    $('ovlead').textContent = (vp.size ? 'Vaste paren blijven aan hun eigen tafel zitten. ' : '') +
      (s.spelvorm === 'Vaste sets' ? 'De spellen blijven de hele avond op hun tafel liggen; de paren lopen naar de spellen toe. ' : s.gekopieerd ? 'Alle tafels spelen per ronde dezelfde spellen, dus er gaan geen spellen rond. ' : 'De spellen blijven zoveel mogelijk op tafel liggen; de andere paren lopen naar de spellen toe. ') +
      'Iedereen kijkt op zijn gidsbriefje waar hij de volgende ronde zit.';

    // Rondeoverzicht
    const tafels = [...new Set(s.rondes[0].filter((g) => g.tafel != null).map((g) => g.tafel))].sort((a, b) => a - b);
    const rustKolom = s.spelvorm === 'Howell' && s.rondes[0].some((g) => g.tafel == null);
    let ov = `<thead><tr><th>Ronde</th><th>Tijd</th>${tafels.map((t) => `<th>Tafel ${t}</th>`).join('')}` +
      `${rustKolom ? '<th>Rust</th>' : ''}${s.bijleg ? '<th>Niet in spel</th>' : ''}</tr></thead><tbody>`;
    s.rondes.forEach((rij, i) => {
      ov += `<tr><td class="r"><b>${i + 1}</b></td><td class="r">${hm(tijden[i])}</td>`;
      for (const t of tafels) {
        const g = rij.find((x) => x.tafel === t);
        ov += g.rust
          ? `<td><span class="rest">${esc(lab(g.ns))} rust</span><small>${bd(g.set)}</small></td>`
          : `<td><b>${esc(lab(g.ns))} – ${esc(lab(g.ow))}</b><small>${bdc(g)}</small></td>`;
      }
      if (rustKolom) {
        const g = rij.find((x) => x.tafel == null);
        const fantoom = 'P' + (s.paarVolgorde.length + 1);
        ov += `<td><span class="rest">${esc(lab(g.ns === fantoom ? g.ow : g.ns))}</span></td>`;
      }
      if (s.bijleg) ov += `<td><small>${s.bijleg[i].map(bd).join('<br>') || '—'}</small></td>`;
      ov += '</tr>';
    });
    $('ov').innerHTML = ov + '</tbody>';

    // Rondeoverzicht voor smalle schermen: een kaartje per ronde
    $('ovm').innerHTML = s.rondes.map((rij, i) => {
      const regels = tafels.map((t) => {
        const g = rij.find((x) => x.tafel === t);
        return g.rust
          ? `<li><b>Tafel ${t}</b><span class="rest">${esc(lab(g.ns))} rust</span><small>${bd(g.set)}</small></li>`
          : `<li><b>Tafel ${t}</b><span>${esc(lab(g.ns))} – ${esc(lab(g.ow))}</span><small>${bdc(g)}</small></li>`;
      });
      if (rustKolom) {
        const g = rij.find((x) => x.tafel == null);
        const fantoom = 'P' + (s.paarVolgorde.length + 1);
        regels.push(`<li><b>Rust</b><span class="rest">${esc(lab(g.ns === fantoom ? g.ow : g.ns))}</span><small></small></li>`);
      }
      if (s.bijleg && s.bijleg[i].length) regels.push(`<li><b>Niet in spel</b><span></span><small>${s.bijleg[i].map(bd).join('<br>')}</small></li>`);
      return `<div class="rcard"><h4>Ronde ${i + 1}<span>${hm(tijden[i])}</span></h4><ul>${regels.join('')}</ul></div>`;
    }).join('');

    // Tafelkaarten
    $('tc').innerHTML = tafels.map((t) => {
      const hier = [...vp].filter(([, x]) => x === t).map(([p]) => esc(lab(p)) + ' blijft hier zitten').join('') +
        (s.lenendeTafels && t <= s.lenendeTafels ? `${vp.size ? '<br>' : ''}leent elke ronde een set` : '');
      const rijen = s.rondes.map((rij, i) => {
        const g = rij.find((x) => x.tafel === t);
        const ns = g.rust && s.spelvorm === 'Howell' ? '—' : lab(g.ns);
        return `<tr><td>${i + 1}</td><td>${esc(ns)}</td><td>${g.rust ? '<span class="rest">rust</span>' : esc(lab(g.ow))}</td><td>${bdc(g)}</td><td>${naar(g, i)}</td></tr>`;
      }).join('');
      return `<div class="card"><h3>Tafel ${t}<span>${hier || esc(s.spelvorm)}</span></h3><table><thead><tr><th>Rd</th><th>NZ</th><th>OW</th><th>Spellen</th><th>Daarna naar</th></tr></thead><tbody>${rijen}</tbody></table></div>`;
    }).join('');

    // Gidsbriefjes per paar
    $('pc').innerHTML = s.paarVolgorde.map((p) => {
      const sub = esc(nm(p)) + (vp.has(p) ? `${nm(p) ? '<br>' : ''}blijft zitten aan tafel ${vp.get(p)}` : '');
      const rijen = s.rondes.map((rij, i) => {
        const g = rij.find((x) => x.ns === p || x.ow === p);
        if (!g || g.rust || g.tafel == null) return `<tr><td>${i + 1}</td><td>${hm(tijden[i])}</td><td colspan="4"><span class="rest">Rust</span></td></tr>`;
        const ns = g.ns === p;
        return `<tr><td>${i + 1}</td><td>${hm(tijden[i])}</td><td><b>${g.tafel}</b></td><td>${ns ? 'NZ' : 'OW'}</td><td>${esc(lab(ns ? g.ow : g.ns))}</td><td>${bdc(g)}</td></tr>`;
      }).join('');
      return `<div class="card"><h3>${esc(lab(p))}<span>${sub}</span></h3><table><thead><tr><th>Rd</th><th>Tijd</th><th>Tafel</th><th>Zit</th><th>Tegen</th><th>Spellen</th></tr></thead><tbody>${rijen}</tbody></table></div>`;
    }).join('');
  }

  $('f').addEventListener('submit', (e) => e.preventDefault());
  $('f').addEventListener('input', bouw);
  $('copy').addEventListener('click', async () => {
    const tekst = [...$('ov').rows].map((r) => [...r.cells].map((c) => c.innerText.replace(/\n+/g, ' · ')).join('\t')).join('\n');
    try {
      await navigator.clipboard.writeText(tekst);
      $('cmsg').textContent = 'Gekopieerd — plak in Excel of Word.';
    } catch {
      $('cmsg').textContent = 'Kopiëren lukte niet in deze browser.';
    }
  });
  bouw();
})();
