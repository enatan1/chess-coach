# Opening Coach — Italian Game & Caro-Kann

A personal chess opening trainer: learn the theory, drill it on the board, and
(optionally) review your recent Chess.com games with a real engine.

## Features

- **Learn** — step through 6 moves of theory for the Italian Game (White) and
  the Caro-Kann Defense (Black), 3 variations each, with a plain-language note
  on every move.
- **Drill** — play the moves yourself against an auto-playing "book" opponent.
  Deviate from theory and it flags it, shows the correct move, and lets you
  retry. Includes a "random variation" mode so you don't know which line is
  loaded until it's revealed by the opponent's replies.
- **Game Review** *(optional)* — enter your Chess.com username to pull your
  last 3 games via the public Chess.com API and run them through Stockfish
  (loaded client-side, no server) to flag inaccuracies, mistakes, and
  blunders on your own moves, with the engine's suggested alternative.

No backend, no build step, no dependencies to install — it's a static site.

## Running locally

Just open `index.html` in a browser. For the Game Review tab to work
reliably (Web Workers can be picky with `file://` URLs in some browsers),
it's best to serve it locally instead:

```bash
# Python
python3 -m http.server 8000
# then visit http://localhost:8000

# or Node
npx serve .
```

## Deploying to GitHub Pages

1. Create a new repository on GitHub and push this folder to it:
   ```bash
   git init
   git add .
   git commit -m "Opening coach webapp"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
2. On GitHub, go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to "Deploy from a branch",
   branch `main`, folder `/ (root)`.
4. Save — your app will be live at
   `https://<your-username>.github.io/<repo-name>/` within a minute or two.

## Project structure

```
chess-coach/
├── index.html        # markup, tabs, board containers
├── css/
│   └── style.css      # chess.com-inspired dark theme
├── js/
│   ├── data.js         # opening theory content (moves + explanations)
│   └── app.js           # board rendering, Learn/Drill/Review logic
└── README.md
```

## Editing the opening theory

All opening lines live in `js/data.js` as a plain object — add a variation,
change a move, or rewrite an explanation there. Each move only needs a SAN
string and a note; the board, move validation, and drill logic all read from
this data automatically.

## Tech

- [chess.js](https://github.com/jhlywa/chess.js) (0.13.4, via cdnjs) for move
  generation/validation and PGN parsing.
- [Stockfish.js](https://github.com/nmrugg/stockfish.js) (10.0.2, via cdnjs)
  for the Game Review engine analysis, run entirely in the browser via a Web
  Worker.
- [Chess.com Published Data API](https://www.chess.com/news/view/published-data-api)
  for pulling recent games (no API key required).
- No frameworks — vanilla HTML/CSS/JS.
