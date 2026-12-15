# 3D stadium ticketing system

A browser-based 3D seat finder, using the DP World Wanderers Stadium (Johannesburg) as the example. Orbit the whole ground, click any of its 23,673 seats to see the stand, block, row, seat, gate and price, then fly into that seat to see the view from it.

Seat positions come from the public seating plan of the South Africa v England Test (Day 1) on tickets.cricket.co.za. This is a concept demo, not an official ticketing site.

## Features

- Full 360° view of the stadium: stands, roofs, floodlights, scoreboard, pitch and surroundings, with day and night lighting.
- Every seat from the published plan is drawn as its own chair. Sold seats are filled with crowd.
- Click a seat or a grass/terrace area for its details, or jump to a seat by block, row and seat number.
- Seat view: look around from any seat, step between seats and rows with the arrow keys, and press **H** (or **Hide panels**) to hide the interface for a clear view.
- Live availability: the page listens to a database document (`live/availability`) and updates seat colours, crowd, counts and the basket when it changes.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The whole app (Three.js r147 from a CDN). |
| `stadium.json` | Seats, rows, blocks, stand outlines, grass/terrace areas, gates and prices. |
| `updater/fetch_availability.py` | Fetches current seat status and prints the compact availability payload (2 bits per seat, base64). Pass saved `map.json` and `status.json` paths to build it offline. |
| `tools/build_stadium_json.py` | Rebuilds `stadium.json` from saved seat map data. |

## Running locally

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765/index.html. Outside the Claude artifact runtime the live-availability listener is skipped and the page shows the availability snapshot stored in `stadium.json`.
