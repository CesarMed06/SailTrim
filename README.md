# SailTrim

An AI sail-trim assistant: it turns boat type, wind strength and angle, sea state and the crew's experience into a concrete trim plan — which sail to hoist, how to set it and why — written in plain sailing language.

[Live demo](https://sail-trim.vercel.app/) · [Español](README.es.md) · [MIT license](LICENSE)

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Tests](https://img.shields.io/badge/tests-318%20passing-brightgreen)
![CI](https://github.com/CesarMed06/SailTrim/actions/workflows/ci.yml/badge.svg)
![React](https://img.shields.io/badge/React-19-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6)
![Vite](https://img.shields.io/badge/Vite-8-646CFF)
![Tailwind](https://img.shields.io/badge/Tailwind-3-38BDF8)

![SailTrim landing page](screenshots/1.png)

---

## What it is

SailTrim reads a sailing situation — boat type, wind strength and angle, sea state, experience — and answers with a structured trim plan: mainsail, jib, cunningham, outhaul, traveller, backstay and reefs, each with the setting and the reason behind it. It also ships a skipper chat, a diagnostic mode for trim problems, and an optional feed of real instrument data.

It is built for people learning to trim, or for experienced sailors who want a second opinion on deck. It does not replace the skipper, the boat's manual or the conditions in front of you.

## Screenshots

| Wind angle | Trim plan | Chat with the skipper |
|:---:|:---:|:---:|
| ![Wind rose set to 45 degrees](screenshots/2.png) | ![Sample trim plan with the key settings table](screenshots/3.png) | ![Skipper chat answering when to take the first reef](screenshots/4.png) |

| Wind simulator | Logbook | Boat profile |
|:---:|:---:|:---:|
| ![Wind simulator with live readings and the wind history chart](screenshots/5.png) | ![Trim logbook with saved plans and notes](screenshots/7.png) | ![Boat profile form filled in](screenshots/6.png) |

![NMEA 0183 and Signal K connection with live instruments and the wind history chart](screenshots/8.png)

## Features

- Interactive wind rose driven by mouse, touch and keyboard (arrow keys, Home/End).
- Structured trim plan: mainsail, jib/genoa, cunningham, outhaul, traveller, backstay and reefs.
- Key settings as a structured JSON plan, shown in a compact table and copied with the plan.
- Diagnostic mode: describe a symptom and the model names the likely cause and the fix.
- Skipper chat with history, response tones, image attachments and a fullscreen view.
- Live instrument data over WebSocket: NMEA 0183 (`$WIMWV`, `$IIMWV`, `$WIVWT`) and Signal K.
- Wind simulator, so the app can be tried without instruments on board.
- Wind history chart for the simulator and live data: speed and direction with average, maximum and duration.
- Sample plan without a key: "Analyze trim" returns a labelled example instead of calling Gemini.
- Trim logbook: save each plan with the conditions and your own notes, all in the browser.
- Share a trim plan by link: the plan and its conditions travel in the URL hash, so no server is involved. The last plan stays available offline.
- Boat profile: model, rig, hull, dimensions, cruising area, month and crew.
- Spanish and English interface.
- Installable PWA, offline for the local tools.
- The Gemini key and the conversations never leave the browser.

## Architecture

The app is a static frontend. There is no server of its own and no database.

```
Browser
├── TrimContext            data source: manual / demo / live
├── LogbookProvider        saved trim plans (localStorage)
├── useBoatProfile         boat profile (localStorage)
├── useChatHistory         conversations (localStorage)
├── useNmeaConnection      WebSocket → NMEA 0183 and Signal K parser
├── useWindSimulation      synthetic wind generator
├── useWindHistory         one-second wind samples for the chart
└── lib/gemini + lib/chat  prompt building and the Gemini call
        │
        └── generativelanguage.googleapis.com
```

### Data flow

1. The user either picks manual conditions or connects a source (simulator or instruments).
2. `getEffectiveConditions` normalises the situation into one shared model.
3. Without a Gemini key, "Analyze trim" shows a local sample plan and stops here.
4. With a key, the prompt is built from those conditions plus the boat profile.
5. Gemini is called through a model cascade: if a model is unavailable or rate-limited, the next one is tried.
6. The reply is parsed (markdown, the JSON key-settings block, suggestions, glossary) and rendered.

### Technical decisions

- **No backend (BYOK).** Every user brings their own Gemini key, so the project never pays for queries and never runs a server. The trade-off is that the key lives in the browser and is the user's responsibility.
- **Model cascade.** On `404` (model unavailable) or `429` (rate limit) the next model in the list is tried instead of failing on the first attempt.
- **Parsing in the client.** NMEA and Signal K are decoded in the browser; a browser can only receive them over WebSocket, it cannot open a serial port.
- **localStorage.** Enough for settings and conversations in a portfolio project; a real product would use IndexedDB.

## Stack

| Layer | Technology |
| --- | --- |
| UI | React 19 + TypeScript |
| Build | Vite 8 |
| Styling | Tailwind CSS 3 |
| AI | Gemini, called directly from the client |
| i18n | i18next + react-i18next |
| SEO | react-helmet-async, sitemap, robots.txt, JSON-LD |
| PWA | vite-plugin-pwa |
| Tests | Vitest + Testing Library + jsdom |
| Lint | oxlint |

## Run it locally

Requirements: Node.js 20.19+ or 22.12+ (a Vite 8 requirement) and npm.

```bash
git clone https://github.com/CesarMed06/SailTrim.git
cd SailTrim
npm install
npm run dev
```

Available scripts:

```bash
npm run dev         # development server
npm run build       # typecheck + production build
npm run preview     # serves the build
npm test            # test suite
npm run typecheck   # type checking only
npm run lint        # oxlint
npm run nmea:mock   # local NMEA / Signal K mock feed
```

## The Gemini key

SailTrim talks to the Gemini API with the user's own key.

1. Go to [Google AI Studio](https://aistudio.google.com/apikey) and create a key.
2. In the app, open "Set up key" and paste it.

The key is stored in the browser only and sent straight to Google. It can be deleted at any time from the same panel.

Without a key, "Analyze trim" shows a sample plan with typical conditions, clearly labelled, so the output can be judged before signing up for anything.

## Test the NMEA connection locally

The app reads live wind from a WebSocket that speaks NMEA 0183 or Signal K. To try it without instruments:

1. Start the mock feed: `npm run nmea:mock`. It listens on `ws://127.0.0.1:3000/signalk/v1/stream` and sends a wind update every second.
2. Start the app with `npm run dev` and open the local URL (http://localhost:5173).
3. In "NMEA / Signal K connection", paste `ws://127.0.0.1:3000/signalk/v1/stream` and press "Connect".

Each update carries an `$IIMWV` sentence and a Signal K delta with the same wind, so the feed, the instruments and the wind history chart all move. The script has no dependencies. Options: `--port`, `--host 0.0.0.0` (to reach it from another device), `--interval`, `--quiet`, `--help`.

The deployed site runs on HTTPS, where browsers block `ws://`: use the local dev server or a `wss://` endpoint.

## Tests

```bash
npm test
```

The 318 tests cover the NMEA and Signal K parser (units, checksum, A/V status, radians), the local NMEA mock server, chat utilities, image handling, persistence and connection-state hooks, and UI components such as the wind rose, the wind chart, the boat profile, the condition pickers and the chat.

## Deployment

Any static host works. On Vercel:

1. Import the repository.
2. Build command: `npm run build`. Output: `dist`.
3. No environment variables are needed.

## Project structure

```
src/
├── components/       UI and component tests
├── context/          global trim state
├── hooks/            boat profile, chat history, connection and simulation
├── lib/              parsers, prompts, images and utilities
├── i18n/             es.json / en.json
├── data/             nautical glossary and sample plan
└── types/            shared types
scripts/
└── nmea-mock-server.mjs   local NMEA / Signal K WebSocket feed
```

## Known limitations

- The AI needs an internet connection.
- For browser security reasons instruments can only be reached over WebSocket (usually through a Signal K server); there is no direct serial port access.
- On an HTTPS page `ws://` is blocked: use `wss://`, or run the app locally.
- The Gemini key is kept in `localStorage` and is the user's responsibility.
- It is a learning tool: it does not replace the skipper's judgement, the boat's manual or the real conditions.

## License

MIT. See [LICENSE](LICENSE).
