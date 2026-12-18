# Loopschema

Loopschema's voor bridgedrives. Gebouwd met Node.js en Fastify, net als Ledenbestand.

## Wat het kan

- **Mitchell en Howell** voor 4 tot 40 paren. Bij *Automatisch* wordt het Howell tot en met 8 paren en daarboven Mitchell.
- **Oneven aantal paren**: elke ronde heeft één paar rust.
- **Vaste paren** (voor wie slecht ter been is) blijven de hele avond aan tafel 1, 2, 3, …. Zet die paren bovenaan de namenlijst. Bij Howell kan maar één paar blijven zitten, omdat iedereen tegen iedereen speelt.
- **Spellen blijven zoveel mogelijk liggen.** De andere paren lopen naar de spellen toe. Zonder vaste paren hoeven bij Mitchell geen spellen te verplaatsen. Spellen die een ronde niet gespeeld worden, blijven aan de kant op hun tafel liggen.
- **Extra kopieën van sets.** Het programma rekent uit welke sets je het best kunt dupliceren en hoeveel verplaatsingen dat scheelt. Kopieën heten A, B, … op de kaarten.
- **Vaste sets per tafel (lenen)**: elke set blijft de hele avond op zijn eigen tafel liggen en alleen de paren lopen. Als er minder sets dan tafels zijn, lenen de tafels zonder eigen set elke ronde de spellen van een andere tafel. Die twee tafels spelen dan uit één stapel: de ene begint bij het eerste spel, de andere bij het laatste, en na elk spel ruilen ze. Voorbeeld: 16 paren aan 8 tafels, 6 sets van 4 spellen, 6 rondes. De lenende tafels zijn tafel 1, 2, …. Daar kunnen paren die moeilijk lopen de hele avond blijven zitten, en ze krijgen toch elke ronde nieuwe spellen.
- **Gekopieerde spellen**: alle tafels spelen per ronde dezelfde spellen.
- **Uitvoer**: een rondeoverzicht met tijden, tafelkaarten (met "daarna naar") en gidsbriefjes per paar, klaar om te printen. Het overzicht kun je ook kopiëren en in Excel of Word plakken.
- **Controle**: elk schema wordt nagekeken, zodat geen paar een spel of tegenstander dubbel krijgt.

## Installeren

Nodig: Node.js 20.12 of nieuwer.

```bash
npm install
cp .env.example .env   # optioneel
npm start
```

Open daarna http://localhost:3001. De poort stel je in met `PORT` in `.env`. Ledenbestand draait standaard op 3000, Loopschema daarom op 3001.

## Opbouw

| Bestand | Inhoud |
|---|---|
| `lib/loopschema.js` | De rekenkern. Werkt in Node.js en in de browser. |
| `lib/leendata.js` | Vooraf uitgerekende schema's voor vaste sets met lenende tafels |
| `app.js` | Fastify-app: statische bestanden, beveiligingsheaders en de API |
| `server.js` | Start de server en leest `.env` |
| `public/` | Het scherm (`index.html`, `app.js`, `style.css`) |
| `test/` | Tests (`npm test`) |

Het scherm rekent direct in de browser met dezelfde rekenkern, dus wijzigingen zie je meteen.

## API

`GET /api/schema?paren=14&vasteParen=2&extraKopieen=3` of `POST /api/schema` met dezelfde velden als JSON.

| Veld | Waarden | Standaard |
|---|---|---|
| `paren` | 4–40 (verplicht) | |
| `spelvorm` | `auto`, `mitchell`, `howell`, `lenen` | `auto` |
| `sets` | 0–20, alleen bij `lenen` (0 = één set per tafel) | 0 |
| `spellenPerRonde` | 1–8 | 3 |
| `rondes` | 0–39 (0 = zoveel als mogelijk) | 0 |
| `spellen` | `rondgaan`, `gekopieerd` | `rondgaan` |
| `vasteParen` | 0–20 | 0 |
| `extraKopieen` | 0–60 | 0 |

Het antwoord bevat per ronde de wedstrijden (`tafel`, `ns`, `ow`, `set`, `kopie`, `rust`, `daarna`), plus meldingen, het aantal verplaatsingen en de kopie-curve. Paren heten `N1`/`O1` bij Mitchell en `P1` bij Howell.

## Hoe het rekent

1. Eerst wordt een geldig schema gemaakt. Bij Mitchell schuiven de OW-paren één tafel op, met een skip na de helft bij een even aantal tafels. Bij Howell is het een rondgaand schema waarin iedereen iedereen treft.
2. Daarna worden de wedstrijden over de tafels verdeeld. Vaste paren houden hun tafel, de andere wedstrijden gaan naar de tafel waar een exemplaar van hun spellen al ligt.
3. Bij vaste sets met lenende tafels mag een paar nooit twee tafels bezoeken waar dezelfde set ligt. Zo'n schema is lastig te vinden. Daarom zijn de schema's waarin elk paar alle sets speelt vooraf uitgerekend met een constraint-solver (OR-Tools CP-SAT) en opgeslagen in `lib/leendata.js`. Voor combinaties die daar niet in staan zoekt het programma zelf, eventueel met een ronde minder.
4. Extra kopieën worden één voor één toegevoegd, steeds aan de set die de meeste verplaatsingen scheelt.

Wie tegen wie speelt en welke spellen, verandert in stap 2 en 3 niet. Alleen de tafel waar het gebeurt verandert.
