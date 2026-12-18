# Loopschema

Loopschema's voor bridgedrives. Gebouwd met Node.js en Fastify, net als Ledenbestand.

## Wat het kan

- **Mitchell en Howell** voor 4 tot 40 paren. Bij *Automatisch* wordt het Howell tot en met 8 paren en daarboven Mitchell.
- **Oneven aantal paren**: elke ronde heeft één paar rust.
- **Vaste paren** (voor wie slecht ter been is) blijven de hele avond aan tafel 1, 2, 3, …. Zet die paren bovenaan de namenlijst. Bij Howell kan maar één paar blijven zitten, omdat iedereen tegen iedereen speelt.
- **Spellen blijven zoveel mogelijk liggen.** De andere paren lopen naar de spellen toe. Zonder vaste paren hoeven bij Mitchell geen spellen te verplaatsen. Spellen die een ronde niet gespeeld worden, blijven aan de kant op hun tafel liggen.
- **Extra kopieën van sets.** Het programma rekent uit welke sets je het best kunt dupliceren en hoeveel verplaatsingen dat scheelt. Kopieën heten A, B, … op de kaarten.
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
| `spelvorm` | `auto`, `mitchell`, `howell` | `auto` |
| `spellenPerRonde` | 1–8 | 3 |
| `rondes` | 0–39 (0 = zoveel als mogelijk) | 0 |
| `spellen` | `rondgaan`, `gekopieerd` | `rondgaan` |
| `vasteParen` | 0–20 | 0 |
| `extraKopieen` | 0–60 | 0 |

Het antwoord bevat per ronde de wedstrijden (`tafel`, `ns`, `ow`, `set`, `kopie`, `rust`, `daarna`), plus meldingen, het aantal verplaatsingen en de kopie-curve. Paren heten `N1`/`O1` bij Mitchell en `P1` bij Howell.

## Hoe het rekent

1. Eerst wordt een geldig schema gemaakt. Bij Mitchell schuiven de OW-paren één tafel op, met een skip na de helft bij een even aantal tafels. Bij Howell is het een rondgaand schema waarin iedereen iedereen treft.
2. Daarna worden de wedstrijden over de tafels verdeeld. Vaste paren houden hun tafel, de andere wedstrijden gaan naar de tafel waar een exemplaar van hun spellen al ligt.
3. Extra kopieën worden één voor één toegevoegd, steeds aan de set die de meeste verplaatsingen scheelt.

Wie tegen wie speelt en welke spellen, verandert in stap 2 en 3 niet. Alleen de tafel waar het gebeurt verandert.
