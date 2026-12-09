# Production deployment

Destination: https://solitaire.mashiurkhan.com
AWS account: 003720987708; region: us-west-2
Instance: i-0452789bcf7cdd809 (Ubuntu 24.04, t3.small)
Elastic IP: 184.36.214.155
Disk: 30 GiB encrypted gp3. CPU credits: Standard (no surplus CPU charges).

Only Nginx ports 80 and 443 are public. SSH is restricted to the published
us-west-2 EC2 Instance Connect range, 18.237.140.160/29. The app listens on
127.0.0.1:8080. MongoDB and Redis have no published ports.

Docker Compose starts the app, authenticated MongoDB, and persistent Redis
sessions after reboot. Generate SESSION_SECRET and MONGO_PASSWORD on the server,
store them in /opt/solitaire/.env with mode 600, and never commit them.

Install deploy/nginx.conf as /etc/nginx/sites-available/solitaire, enable it,
and obtain a CA-issued certificate using certbot for solitaire.mashiurkhan.com.
Cloudflare manages the DNS-only A record for this subdomain. HTTPS terminates
at Nginx using a Let's Encrypt certificate. If Cloudflare proxying is enabled
later, use Full (strict) encryption. Do not change the root website's DNS.

Install deploy/backup.sh as a root-owned executable and schedule it daily.
It keeps seven days of compressed database dumps on the encrypted server disk.
These local backups protect against database mistakes, but not loss of the disk;
copy backups off the instance for disaster recovery.

Health: GET /healthz should return HTTP 200 with {"status":"ok"}.
Update: upload a `git archive` of the release commit to the private bucket, then
run an SSM `AWS-RunShellScript` command that downloads it by presigned URL,
checks its SHA-256, runs the backup script, extracts it into /opt/solitaire, and
runs `docker compose build app` and `docker compose up -d --no-deps app`.
Finish by checking /healthz and that the live /main.js matches the tested build.
Never run docker compose down -v against production: it deletes database volumes.

SolitaireServerSSM is trusted only by ec2.amazonaws.com and has the AWS-managed
AmazonSSMManagedInstanceCore policy. Its instance profile is attached only
to the solitaire instance. This permits SSM agent management
and authenticated remote deployment commands, without opening more SSH ports.
Private transfer bucket: solitaire-deploy-003720987708 (public access blocked).
Release archives are encrypted at rest. The server role has no S3 access;
short-lived presigned URLs transfer release archives.

Expected base cost at 730 hours/month: t3.small about $15.18, gp3 about $2.40,
public IPv4 about $3.65, plus small S3/data transfer charges and applicable taxes.
Approved monthly limit: $40. This estimate is not an AWS-enforced spending cap.

The certificate was issued December 8, 2026 and initially expires March 8, 2027.
certbot.timer renews it and a deployment hook reloads Nginx after renewal.

## Verification

Production build and all thirty-three unit tests pass. The optimized production build has no warnings.
Public HTTPS tests passed: health endpoint, registration, login, Secure/HttpOnly/
SameSite cookies, Draw 3, saved move history, reload persistence, invalid move
rejection, and server-side logout invalidation. HTTP redirects to HTTPS.
The live landing page was checked in Chrome. MongoDB and Redis are healthy;
only the application port is bound to the host loopback interface. An initial
compressed database backup was created successfully. Automatic app restart and
certificate renewal are configured. A disruptive restart test was not performed.

Profile editing was verified in the live browser: saving updates the public
profile and header immediately, reload preserves edits, Cancel discards edits,
and logged-out visitors see the saved name and city without an edit link.
Profile updates require authentication and reject markup and overlong text.

Results pages were verified in the live browser: profile/game navigation, all
saved moves, player links, card details, refresh, empty histories, and missing
games. Live API checks confirm exact millisecond start times and correct elapsed
and per-move durations. Unit coverage includes legacy-history merging and
deduplication, stable ordering, deleted players, and database failures.

Move replay was verified through the live API for existing and new games: every
snapshot matches the rule engine and leaves the saved game unchanged. Browser
checks passed for clickable moves, previous/next navigation, initial deals,
read-only cards, and closing replay, with no console errors or warnings.

GitHub OAuth is configured for GrahamCard Solitaire, with its secret held in the
server's private `.env`. Live Chrome checks passed for canceled authorization,
automatic profile creation from GitHub, logout, and repeat login to the same
account. Live API checks passed for forged callback rejection and unchanged
native login/session/logout behavior. Unit tests cover PKCE, single-use state,
account collisions, token exchange failures, and password-free GitHub accounts.

Autocomplete was verified in the live browser on a normal newly dealt game: one
click moved an ace and its two from separate tableau piles, then disabled when
no eligible move remained. Reload preserved the board. Live API checks confirm
the exact expected board, one saved history entry per card, and replay of the
final state. No browser errors or warnings occurred. Unit coverage includes
revealed cards, revisiting piles, all foundations, rejection, and cancellation.

End-of-game checks passed for Draw 1/3, partial draws, recycling, unusable buried
waste cards, and foundation wins. Live browser verification used a normal deal
for Keep playing / End game and a separate synthetic near-win board in the test
account for final-move completion. Reload preserves both outcomes; Results shows
the win, end time, and winning move. Live API checks confirm idempotent ending,
rejection when a foundation move is reachable, no state/history changes when
ending a blocked game, and rejection of moves after completion. No browser
console errors or warnings were observed.

Undo/redo passed live API checks over ten Draw 3/recycle moves, all the way back
to the initial deal and forward again. Reload preserves redo. Playing a new move
clears redo and Results/replay match the new branch. A previously completed game
reopens on undo and wins again on redo. Browser checks passed for both buttons,
initial/final boundaries, reload persistence, branching, and opening a completed
board from Results, with no console errors or warnings. Unit coverage additionally
checks 70 moves, hidden-card restoration, legacy migration, ownership, incomplete
history, and stale-write rejection.

## Final rubric audit — December 9, 2026

| Rubric item                    | Status and evidence                                                                                                                                                                                                                                                                                               |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instructor code review (30)    | Pending instructor assessment. Modular rules, replay, history, OAuth, and endgame code; 33 passing tests.                                                                                                                                                                                                         |
| Public HTTPS (20)              | Public site and HTTP-to-HTTPS redirect verified. Trusted Let's Encrypt certificate, valid through March 8, 2027; Elastic IP 184.36.214.155. The site was first deployed December 8, so the three-day advance stability requirement was not met. Keeping hosting available throughout the Derby remains necessary. |
| Profile editing (10)           | Verified persistence, immediate public-profile updates, and validation. The name and city show in the desktop sidebar and the phone top bar.                                                                                                                                                                      |
| Results (10)                   | All moves in the current history, player/card details, elapsed timing, and end times verified.                                                                                                                                                                                                                    |
| Clickable replay (10)          | Initial deal and each move's read-only board verified for new and older games.                                                                                                                                                                                                                                    |
| GitHub registration/login (20) | Live registration and repeat login verified; profile imported without asking for native credentials.                                                                                                                                                                                                              |
| Autocomplete (20)              | Every eligible tableau-to-foundation move separately validated and saved; history/replay verified.                                                                                                                                                                                                                |
| Endgame recognition (10)       | Win completion and confirmed blocked-game ending verified; includes reachable stock/waste cards in Draw 1/3. Tableau rearrangements may be ignored.                                                                                                                                                               |
| Unlimited undo/redo (10)       | Initial-deal restoration, reload persistence, redo clearing, restored hidden cards, and reopening/re-winning verified.                                                                                                                                                                                            |
| Playability penalty            | No known blocking gameplay issue in tested flows; only implemented Klondike is offered.                                                                                                                                                                                                                           |
| Browser console penalty        | No errors or warnings observed in tested application flows.                                                                                                                                                                                                                                                       |
| Appearance bonus (10)          | "Sage" redesign with a full landing page; award depends on peer voting and cannot be guaranteed.                                                                                                                                                                                                                  |
| Smallest bundle bonus (10)     | One `public/main.js`: 57,617 bytes raw, 19,267 gzip; 85.5% smaller than the original 396,970-byte build. Competitors' sizes are unknown, so winning cannot be guaranteed.                                                                                                                                         |

The optimized preview passed login, profile editing/header refresh, Draw 3,
undo/redo, Results replay, and logout. Desktop and 390-pixel mobile landing,
login, and game layouts were inspected; no page overflow or console errors
were observed. The production build completed without warnings, and the
production dependency audit reported zero known vulnerabilities. The rubric
checklist remains on the public landing page.

Later releases (hidden face-down cards, the Sage redesign, and the landing
page) followed the same update steps. After each, /healthz returned ok, the
live `/main.js` matched the tested build's size, and the live landing page
showed no console messages.
