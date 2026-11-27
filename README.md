# Oware

Online Oware (Anenam rules, as played in Ghana). Play the computer (offline, three difficulty levels), play a friend in a public or private game, watch live games, and climb the player and region leaderboards.

- `shared/`: the rules (`oware.js`), the computer opponent (`bot.js`), the rating formula (`rating.js`) and Ghana's regions and towns (`places.js`). Used by both the app and the server.
- `server/`: Node WebSocket server. Runs friend games in memory, registers players and records rated results in Postgres.
- `app/`: Expo (React Native) app for iOS and Android.
- `app/scripts/`: `cut-sounds.py` (sound effects from real mancala recordings, needs ffmpeg) and `make-icon.py` (app icon and splash, needs Pillow).

## Players, ratings and leaderboards

- Sign-up takes three steps: email + password, then avatar, name (unique) and male/female, then region and city in Ghana. Players sign in on a new phone with their email and password, and sign out from Settings.
- Accounts are our own, not Supabase Auth: passwords are hashed with scrypt (built into Node, see `server/passwords.js`) and stored in the `players` table; each signed-in phone has a session token, stored only as a hash in `sessions`. So accounts move with a plain database copy, and everyone keeps their password.
- Wrong passwords: after 10 in 15 minutes for one email, sign-in for that email pauses. There's no "forgot password" yet (it needs an email provider); a player who forgets theirs has to contact you.
- Only games between two real players are rated; games against the computer aren't.
- Ratings are plain chess-style (Elo): everyone starts at 1000, the winner takes points from the loser, upsets pay more, a draw pulls both together. One game moves a rating by at most 32.
- Players appear on leaderboards after 5 rated games. Boards: all of Ghana, your region, your city.
- Regions are ranked by the average rating of their top 10 players, so big regions aren't favoured just for having more players.
- Leaving a live game counts as a loss (forfeit). A dropped connection doesn't; the game waits for the player to come back.
- The creator of a friend game picks **Public** (listed in Live games: anyone can join an open seat or watch) or **Private** (code only, for playing or watching).

## Database

Plain PostgreSQL, used through a standard connection string (`DATABASE_URL`) and plain SQL migrations in `server/migrations/`. Nothing Supabase-specific: no Supabase client, auth or extensions. Every table has row-level security on with no policies, which shuts Supabase's auto-generated web API out (the game server owns the tables and isn't affected).

Today it's the Supabase project `oware`. Set up the server once:

```bash
cp server/.env.example server/.env
```

Put the database password into `server/.env` (URL-encode special characters, e.g. `@` → `%40`), then:

```bash
cd server && npm install && npm run migrate && npm start
```

`npm run migrate` applies any new files in `server/migrations/` in order, each once, and records them in `schema_migrations`.

### Moving to a self-hosted Postgres later

1. Create an empty database on the new server.
2. Copy schema and data (use the Supabase connection string for the dump):
   ```bash
   pg_dump --no-owner --no-privileges --schema=public "$OLD_DATABASE_URL" > oware.sql
   ```
   ```bash
   psql "$NEW_DATABASE_URL" < oware.sql
   ```
3. Point `DATABASE_URL` in `server/.env` at the new database (add `DATABASE_SSL=off` if it doesn't use TLS) and restart the server.
4. Delete the keep-alive workflow (below); a self-hosted database never pauses.

## Supabase keep-alive

Free Supabase projects pause after a week without activity. `.github/workflows/keepalive.yml` runs daily and calls `server/keepalive.js`, which pings the database on a random half of days, and always if the last ping was 30+ hours ago, so activity lands every 1–2 days. To turn it on, push this project to GitHub and add a repository secret named `DATABASE_URL`. Run it by hand from the Actions tab, or locally:

```bash
cd server && npm run keepalive
```

## Run locally

```bash
cd server && npm install && npm start
```

```bash
cd app && npm install && npx expo start
```

In development the app connects to the game server on the same computer that runs Expo, port 8080. Friend play is controlled by `FRIEND_PLAY` in `app/src/config.ts`. Release builds connect to the hosted server, `wss://oware-server-9ono.onrender.com` (set in `app/src/config.ts`); set `EXPO_PUBLIC_SERVER_URL` to point a build somewhere else. Live friend games are kept in memory, so a server restart ends games in progress; players and results are in the database.

## Hosting the server (Render)

1. On [render.com](https://render.com): **New → Blueprint**, pick this GitHub repo. It reads `render.yaml`.
2. When asked for `DATABASE_URL`, paste the same value as in `server/.env`.
3. Deploy. Opening `https://oware-server-xxxx.onrender.com` in a browser should say `oware server ok`.
4. Put its address in `HOSTED_SERVER_URL` in `app/src/config.ts` (with `wss://`, not `https://`), then rebuild the APK.
5. GitHub → this repo → Settings → Secrets and variables → Actions → add `DATABASE_URL`, so the keep-alive job runs.
6. Keep it awake (free plan only): Render's free plan sleeps after 15 minutes without traffic and takes about a minute to wake, longer than the app waits. Create a free monitor at [UptimeRobot](https://uptimerobot.com) or [cron-job.org](https://cron-job.org) that opens the server's address every 10 minutes. One always-on free service fits in Render's 750 free hours a month. To stop worrying about this, change `plan: free` to `plan: starter` in `render.yaml` (about $7/month).

Every push to `main` redeploys, and any new file in `server/migrations/` is applied to the database before the new version starts. A redeploy ends friend games in progress (they live in memory); players, ratings and results are safe in the database.

## Rules as implemented (Anenam)

- Lift all the seeds from one of your houses and drop them one by one, counter-clockwise. The starting house isn't skipped.
- If your last seed lands in a house that already had seeds, lift them all and keep sowing. Your turn ends when your last seed lands in an empty house.
- Any house that reaches 4 is captured: by the owner of that house if it happens mid-sowing, by you if it's your last seed (which also ends your turn).
- When only 8 seeds are left, whoever captures the next 4 takes the last 4 too.
- If you have no seeds on your side, your turn passes.
- Most seeds wins (the game stops once someone has 25); 24–24 is a draw.
- 100 moves in a row without a capture ends the game; each player keeps the seeds on their side.

## Build an Android APK

Needs JDK 17 and the Android SDK. Builds 64-bit ARM only and signs with the debug key, so it installs directly but isn't ready for the Play Store (that needs your own upload key).

```bash
cd app && npx expo prebuild --platform android --clean
```

```bash
cd app/android && JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home ANDROID_HOME=$HOME/Library/Android/sdk ./gradlew assembleRelease
```

The APK lands in `app/android/app/build/outputs/apk/release/app-release.apk`.

## Tests

```bash
cd shared && npm test
```

## Credits

- Sound effects are cut from ["Mancala sounds"](https://freesound.org/people/jaybatzner/packs/3054/) by **jaybatzner** on Freesound, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): glass mancala pieces dropped into a wooden board. They were trimmed, faded and level-matched for the game.
- Avatars: ["Adventurer"](https://www.figma.com/community/file/1184595184137881796) by **Lisa Wischofsky**, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), generated with [DiceBear](https://www.dicebear.com) (MIT). Remixed: hairstyles and features are chosen by gender, and the colours are set to the game's palette.
- Font: [Fredoka](https://fonts.google.com/specimen/Fredoka) (SIL Open Font License).
