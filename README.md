# Arrow Safari

3D phone game (three.js, no build step). Walk around base camp in first person, train Range by shooting the dummy, step into the shooting zone for a 45° view of the range, tap animals to shoot them, roll luck dice for size and mutations, and lead your catch into the pen where it earns $/s.

Play: https://slickies.github.io/arrow-safari/ (Share → Add to Home Screen for a fullscreen app icon).

## Run locally

1. `python -m http.server 8000 --bind 0.0.0.0` in this folder.
2. Phone on the same Wi-Fi: open `http://<PC LAN IP>:8000`.

No build step, no dependencies. Progress is saved in the browser's localStorage (key `arrowSafari`).
