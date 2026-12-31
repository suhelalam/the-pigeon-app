# The Pigeon App

A touch panel for the fridge or wall that runs the home. People tap it, or ask Pigeon, and an AI agent can operate all of it, including the screen itself.

## Run it

```bash
npm install
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm run dev
```

Open http://localhost:3000. For a real panel use `npm run build && npm start`, then open `http://<this computer>:3000` on the tablet. Everything except Pigeon's conversation works without Claude credentials.

| Variable | What it does |
|---|---|
| `ANTHROPIC_API_KEY` | Claude credentials, if you aren't using `ant auth login` |
| `HOME_ASSISTANT_URL` | For example `http://homeassistant.local:8123` |
| `HOME_ASSISTANT_TOKEN` | A long-lived access token from Home Assistant |
| `PIGEON_AGENT_TOKEN` | Turns on `/api/agent` for outside agents. Use a long random value |
| `PIGEON_AUTOPILOT_MINUTES` | Lets Pigeon tend the screen by itself this often (minimum 5). Off by default because every run costs money |

**Keep it on your home network.** The panel has no login, so anyone who can open it can control the home.

The food, health numbers and calendar are sample data, and so are the devices until you connect Home Assistant. The home is saved in `.data/home.json`; stop the server and delete that file to start over. Run one server per home.

## Connect Home Assistant

1. In Home Assistant, open your profile, then Security, and create a long-lived access token. It is shown once.
2. Put both values in `.env.local` in this folder. Git ignores that file.

   ```bash
   HOME_ASSISTANT_URL=http://homeassistant.local:8123
   HOME_ASSISTANT_TOKEN=your-token
   ```
3. Restart the app. The log says `Connected to Home Assistant` with the number of devices.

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

The home's state lives in `lib/home/store.ts` and streams to every open panel.

**Widgets are data, not code.** An agent fills any of six slots (`left`, `upper`, `bottom1`, `bottom2`, `bottom3`, `right`) with blocks: text, lists, stats, progress, bars, device controls, buttons, and live views of home data. It can also replace the banner slides and the six ring buttons. A widget with an unknown device or a button that wouldn't work is rejected with the reason. Layout changes can be undone.

**Risky commands wait for a person.** When an agent, or a button an agent could have written, tries to unlock a door, open the garage or turn off a camera, the panel asks first. Requests expire after 10 minutes.

## Connect your own agent

```bash
# The home, and every command as a JSON Schema tool
curl localhost:3000/api/agent -H "Authorization: Bearer $PIGEON_AGENT_TOKEN"

# Run one
curl localhost:3000/api/agent -H "Authorization: Bearer $PIGEON_AGENT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"agent": "Planner", "command": "say", "input": {"message": "Dinner is in 20 minutes."}}'
```

A result with `"pending": true` is waiting for approval on the panel.

## Extend it

- **Another hub:** implement `Connector` from `lib/home/connectors.ts`, as `lib/home/home-assistant.ts` does, and add it to `connectorFor` in `lib/home/commands.ts`.
- **Something new agents can do:** add a command in `lib/home/commands.ts`. All three routes get it.
- **A new kind of widget content:** add a block to `lib/home/schema.ts` and draw it in `components/home/widget.tsx`.
