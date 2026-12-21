# Arrow Safari

Mobile browser idle game. Tap animals to shoot them, keep your catches in a pen that earns $/s, train Range on the dummy to unlock farther zones, and buy better bows (luck dice), dummies and pens.

Play: https://slickies.github.io/arrow-safari/ (Share → Add to Home Screen for a fullscreen app icon).

## Run locally

1. `python -m http.server 8000 --bind 0.0.0.0` in this folder.
2. Phone on the same Wi-Fi: open `http://<PC LAN IP>:8000`.

No build step, no dependencies. Progress is saved in the browser's localStorage (key `arrowSafari`).
