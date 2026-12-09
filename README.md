# Klondike Solitaire

A web-based Klondike Solitaire app built with React, Express, and MongoDB for CS 4288.

**Play:** [solitaire.mashiurkhan.com](https://solitaire.mashiurkhan.com)

## Features

- Account registration, login, and logout.
- Editable names and cities, with immediate profile and header updates.
- User profiles with a list of saved games.
- Klondike with Draw 1 and Draw 3.
- Two-click card moves and drag-and-drop sequences.
- Selection highlighting and Escape-to-cancel controls.
- Server-side validation of every move and game ownership checks.
- Saved game state and chronological move history in MongoDB.
- Results pages with player links, card details, timestamps, and move timing.
- Clickable move replay with initial-deal and previous/next board views.
- Persistent login sessions in Redis in production.

## How to play

Register and log in, then start a Klondike game from your profile. Select a face-up
card and click its destination, or drag a sequence between tableau piles.

Tableau piles build in descending order with alternating colors. Empty tableau
piles accept kings. Foundations build from ace to king in the same suit. Click
the stock to draw cards; click its empty slot to recycle the waste. Press Escape
or click the background or a face-down tableau card to cancel a selection.

Moves are applied after server confirmation, and saved games can be resumed
from the profile page.

## Local setup

Use Node.js 24 and a running MongoDB instance.

```sh
npm install
npm run build
```

Set `mongodb` in `config/config.json` to your local MongoDB connection string,
or provide it through the `MONGODB_URI` environment variable. Then run:

```sh
npm start
```

Open [localhost:8080](http://localhost:8080).

For a production client build:

```sh
NODE_ENV=production npm run build
```

## Tests

```sh
npm run test:unit
```

The unit suite covers card dealing, move validation, stock recycling, ownership
checks, and atomic updates using mocked database methods.

The API and integration suites use the separate test database configured in
`config/config.json`. With that MongoDB instance running, start the test server
in one terminal and run the tests in another:

```sh
npm run start-test
```

```sh
npm test
```

The API test harness clears collections in the configured test database. Use a
dedicated test database.

## Project structure

| Path                     | Contents                                                 |
| ------------------------ | -------------------------------------------------------- |
| `src/client/`            | React pages, card interactions, and styles               |
| `src/server/api/`        | User, session, and game REST endpoints                   |
| `src/server/models/`     | MongoDB schemas                                          |
| `src/server/solitare.js` | Dealing and Klondike move validation                     |
| `src/shared/`            | Shared input validation                                  |
| `public/images/`         | Card images                                              |
| `test/`                  | Unit, API, and integration tests                         |
| `deploy/`                | Nginx configuration, backup script, and deployment notes |

## Deployment

The app runs on AWS EC2 with a stable Elastic IP and Cloudflare DNS. Nginx serves
HTTPS using a Let's Encrypt certificate with automatic renewal. Docker Compose
runs the app, authenticated MongoDB, and Redis. Database and session-store ports
are private, and database backups run daily.

Production uses `SESSION_SECRET`, `MONGODB_URI`, and `REDIS_URL`. The Compose
configuration constructs `MONGODB_URI` from `MONGO_PASSWORD`. Secrets are stored
on the server and excluded from version control.

See [deployment notes](deploy/README.md) for service configuration and operations.

### GitHub sign-in configuration

Both login and registration offer GitHub OAuth when configured. GitHub supplies
identity, name, location, and a verified email (or its noreply address). Returning
users are identified by their stable GitHub ID. Native accounts are never linked
by matching email alone. GitHub-only accounts have no local password.

Set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in the server's private `.env`
file. Register the OAuth app with homepage `https://solitaire.mashiurkhan.com`
and callback `https://solitaire.mashiurkhan.com/v1/auth/github/callback`.
Compose supplies `GITHUB_CALLBACK_URL`; for local development, set it to your
registered local callback. Keep credentials out of Git and browser bundles.
The flow uses session-bound, single-use state and PKCE; GitHub tokens are used
only to retrieve identity during sign-in and are not stored.

Autocomplete repeatedly moves exposed tableau cards to eligible foundations.
Every card is sent separately to the existing authenticated move API, validated
on the server, and saved atomically with its history entry. It stops when no
eligible move remains or a request fails. Drawing and tableau rearrangements
remain manual.

End-of-game detection checks exposed tableau tops and all discard tops reachable
through drawing and recycling in the selected draw mode. It may ignore tableau
rearrangements. Players can keep playing or confirm ending a blocked game; the
server rechecks availability and ownership before saving the end time. The final
winning move atomically records all four completed foundations, the win, end
time, and move history. Finished boards remain available through Results.

Face-down cards are never sent to the browser. Game, move, undo/redo, and
replay responses keep each hidden card's position but omit its suit and value,
and profile summaries omit the board entirely. Draws send no card identities;
the server takes them from the top of the stock and still validates and
records them in the move history.

Undo and redo use authenticated POST endpoints `/v1/game/:id/undo` and
`/v1/game/:id/redo`. There is no configured history depth limit. Boards are
reconstructed through the rule engine, including face-down cards and stock
recycling, and each change atomically saves the current history and redo stack.
New moves clear redo. Undoing a completed game reopens it; redoing a winning
move records the win again. Results/replay follow the current line of play.
Legacy history is migrated within the same game document to avoid resurrecting
undone moves. A monotonic revision guards all game writes against stale updates.

### Client build and presentation

The client uses Preact's compatibility runtime and React Router DOM 7, styled by
one stylesheet, `src/client/base.css`. Webpack aliases the existing React
component imports to Preact. Babel targets Chrome 110 and later. The production
build is one self-contained `public/main.js`, served at `/main.js`; no
application JavaScript is moved into CDN scripts or hidden chunks. The current
measured size is 134,103 bytes (41,939 bytes gzipped), down from 396,970 bytes
before optimization.
The interface uses the "Sage" design: a sidebar on desktop, a top bar and
bottom tab bar on phones, cards drawn in CSS (no image requests), a full
7-column board that fits a 390px-wide phone, visible keyboard focus, and an
in-board dialog when no foundation moves remain. Only Klondike is offered by the new-game screen and accepted by its API.

Dependencies are locked in `package-lock.json`; production images use `npm ci`.
See [deployment verification and rubric audit](deploy/README.md) for checked
features, hosting timing, and bonus limitations.
