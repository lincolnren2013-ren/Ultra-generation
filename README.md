# Ultra Generation

A browser 2v2 arena shooter. The page is a Vite app. A WebSocket on the same port runs the match, so two tabs on this machine can fight. Empty slots are filled with bots.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:5173

`npm test` runs the simulation checks. `npm run build` writes the production page into `dist`. `npm start` serves that build. The match socket is `/api/ws` on that same server, including the hosted app, not only `npm run dev`.

## A second player

Quick play starts the match immediately and shows a four-letter room code in the HUD (`Room ABCD · second tab can join`). Another tab, or another computer that can reach this host, opens the same URL and uses **Join** with that code. A human who joins replaces a bot.

**Private room** waits in a lobby until the host presses **Start match**.

## Controls

Click the canvas to capture the mouse.

| Input | Action |
| --- | --- |
| WASD | Move |
| Mouse | Aim |
| Shift | Slide |
| Space | Jump |
| Left click | Fire |
| Right click | Aim down sights |
| F | Ability |
| Q | Super |
| V | Melee |
| R | Reload |
| Tab | Scoreboard |
| M | Mute |
| Esc | Pause |
| Arrow keys | Look, if the pointer is not locked |
