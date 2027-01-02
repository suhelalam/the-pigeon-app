# The Pigeon App

A touch panel for the fridge or wall that runs the home. People tap it, or ask Pigeon, and an AI agent can operate all of it, including the screen itself.

## Run it

```bash
npm install
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm run dev
```

Set up Firebase first (below); nothing opens without an account. Then open http://localhost:3000. Everything except Pigeon's conversation works without Claude credentials.

| Variable | What it does |
|---|---|
| `ANTHROPIC_API_KEY` | Claude credentials, if you aren't using `ant auth login` |
| `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID` | From your Firebase web app. Required |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to the service account key file. Required unless the next one is set |
| `FIREBASE_SERVICE_ACCOUNT` | The key file's whole JSON contents, for hosts like Vercel that can't hold a file. Secret |
| `PIGEON_OWNER_EMAIL` | The one account that controls Home Assistant, outside agents and autopilot |
| `PIGEON_ALLOWED_EMAILS` | Comma-separated list of who may sign in. Empty means anyone with an account |
| `PIGEON_ALLOW_HTTP` | `1` allows sign-in over plain HTTP. Others on the network could then read the session |
| `HOME_ASSISTANT_URL` | For example `http://homeassistant.local:8123` |
| `HOME_ASSISTANT_TOKEN` | A long-lived access token from Home Assistant |
| `PIGEON_AGENT_TOKEN` | Turns on `/api/agent` for outside agents. Use a long random value |
| `PIGEON_AUTOPILOT_MINUTES` | Lets Pigeon tend the screen by itself this often (minimum 5). Off by default because every run costs money |

The food, health numbers and calendar are sample data, and so are the devices until you connect Home Assistant.

## Set up Firebase

1. At https://console.firebase.google.com create a project, then add a **Web app**. Copy `apiKey`, `authDomain` and `projectId`.
2. **Authentication > Sign-in method:** turn on Email/Password and Google. Under **Settings**, keep email enumeration protection on and set a minimum password length.
3. **Firestore Database:** create a database in **production mode**.
4. **Project settings > Service accounts:** generate a private key. Save it outside this folder. It can read every home, so never share or commit it.
5. Create `.env.local`, which Git ignores:

   ```bash
   FIREBASE_API_KEY=...
   FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   FIREBASE_PROJECT_ID=your-project
   GOOGLE_APPLICATION_CREDENTIALS=/Users/you/keys/pigeon.json
   PIGEON_OWNER_EMAIL=you@example.com
   PIGEON_ALLOWED_EMAILS=you@example.com,partner@example.com
   ```
6. Publish the rules that block browsers from the database: `firebase deploy --only firestore:rules --project your-project`
7. Restart the app and sign in.

If this app was used before accounts existed, the first sign-in by the owner moves `.data/home.json` into that account. The file is kept as `home.json.imported`; delete it once you've checked everything is there.

### Use it on a tablet

Sign-in needs HTTPS anywhere except `localhost`. One way that stays private is [Tailscale](https://tailscale.com): install it on this computer and the tablet, run `npm run build && npm start`, then `tailscale serve --bg 3000`, and open the `https://` address it prints. For Google sign-in, add that address in Firebase under Authentication > Settings > Authorized domains.

## How data is protected

- Each account has its own home, stored in Firestore at `homes/{user id}`. The user id always comes from the verified session, and `lib/panel-request.ts` hands each route only that person's home.
- Browsers can't reach the database. Only this server can.
- The browser keeps one session cookie that scripts can't read. It lasts 14 days. Signing out on every device takes effect within about a minute.
- An email address must be confirmed before it can sign in.
- The page may only contact this server and Google's sign-in.
- **What does leave:** homes are stored by Google in your Firebase project. When someone talks to Pigeon, their message and the home data it looks up go to Anthropic, and web searches go out from there. The owner of the Firebase project can read every home.
- Run a single server instance. Two at once would overwrite each other's changes.

## Connect Home Assistant

1. In Home Assistant, open your profile, then Security, and create a long-lived access token. It is shown once.
2. Add both values to `.env.local`, along with `PIGEON_OWNER_EMAIL`. Only that account gets the real devices.

   ```bash
   HOME_ASSISTANT_URL=http://homeassistant.local:8123
   HOME_ASSISTANT_TOKEN=your-token
   ```
3. Restart the app. After the owner has signed in once, the log says `Connected to Home Assistant` with the number of devices.

Lights, switches, locks, thermostats, fans, covers, media players and cameras' status come across, plus door, motion, leak, smoke, temperature and humidity sensors. Entities you hid in Home Assistant stay hidden here.

- **Rooms** come from Home Assistant areas. Morning and Movie Night look for areas named like Kitchen and Living Room.
- **Covers** without a harmless type (blind, curtain, shade, shutter, awning, damper) count as doors, so agents need approval to open them. A plain switch wired to a door or gate can't be recognised; hide it in Home Assistant if an agent shouldn't touch it.
- **If the token is rejected**, the app stops trying, because Home Assistant can ban computers that keep failing. Fix the token and restart.

## How it fits together

Every change to the home is a **command** in `lib/home/commands.ts`. There are three ways in, and all of them use the same commands:

| Who | How |
|---|---|
| A person tapping | `POST /api/command` |
| Pigeon, the built-in assistant (`lib/agent.ts`) | Each command is a tool, plus web search |
| Your own agent | `GET` and `POST /api/agent` |

Homes live in `lib/home/store.ts`. Each one streams to its owner's open panels.

**Widgets are data, not code.** An agent fills any of six slots (`left`, `upper`, `bottom1`, `bottom2`, `bottom3`, `right`) with blocks: text, lists, stats, progress, bars, device controls, buttons, and live views of home data. It can also replace the banner slides and the six ring buttons. A widget with an unknown device or a button that wouldn't work is rejected with the reason. Layout changes can be undone.

**Risky commands wait for a person.** When an agent, or a button an agent could have written, tries to unlock a door, open the garage or turn off a camera, the panel asks first. Requests expire after 10 minutes.

## Connect your own agent

The token reaches the home of `PIGEON_OWNER_EMAIL` and no other.

```bash
# The home, and every command as a JSON Schema tool
curl localhost:3000/api/agent -H "Authorization: Bearer $PIGEON_AGENT_TOKEN"

# Run one
curl localhost:3000/api/agent -H "Authorization: Bearer $PIGEON_AGENT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"agent": "Planner", "command": "say", "input": {"message": "Dinner is in 20 minutes."}}'
```

A result with `"pending": true` is waiting for approval on the panel.

## Test without a real project

`firebase emulators:start --project demo-pigeon --only auth,firestore`, then run the app with `FIREBASE_PROJECT_ID=demo-pigeon`, any API key and auth domain, `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` and `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`. The app refuses to use emulators with a real project, because they accept forged sign-ins.

## Extend it

- **Another hub:** implement `Connector` from `lib/home/connectors.ts`, as `lib/home/home-assistant.ts` does, and add it to `connectorFor` in `lib/home/commands.ts`.
- **Something new agents can do:** add a command in `lib/home/commands.ts`. All three routes get it.
- **A new kind of widget content:** add a block to `lib/home/schema.ts` and draw it in `components/home/widget.tsx`.
