# Ultra Generation

A browser 2v2 arena shooter. You and one teammate fight two opponents. Bots fill the empty spots.

## Play on your computer

```bash
npm install
npm run dev
```

Open http://localhost:5173

**Deploy** starts a match right away. It is a 2v2 with bots, on this computer. There is no room code.

**Private room** opens a lobby and shows a four-letter code. Friends join with that code. The host presses **Start match** when the room is ready.

**Join** is for that four-letter code. You take a bot's spot in the room.

## The built page

```bash
npm run build
npm start
```

`npm run build` writes the page into `dist`. `npm start` serves that folder, not the dev server. The match socket is `/api/ws` on the same server.

`npm test` checks the match rules.

## Controls

Click the picture to capture the mouse.

| Input | Action |
| --- | --- |
| WASD | Move |
| Mouse | Aim |
| Shift | Slide |
| Space | Jump |
| Left click | Fire |
| Right click | Aim down sights |
| F | Ability |
| C | Gadget |
| Q | Super |
| V | Melee |
| R | Reload |
| Tab | Scoreboard |
| M | Mute |
| Esc | Pause |
| Arrow keys | Look, if the pointer is not locked |
