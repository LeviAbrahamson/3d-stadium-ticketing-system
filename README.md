# Sightline: 3D stadium tickets

A concept 3D ticketing website, using the DP World Wanderers Stadium (Johannesburg) as the example. Pick an upcoming match, see the view from any of the ground's 34,000 places in 3D, then go through basket, checkout and QR tickets.

**What is real and what is a sample.** Blocks, rows, seat numbers, gates and capacities come from the public seating plan on tickets.cricket.co.za. That plan is only a schematic, so `tools/georeference.py` moves every seat to its place in the real ground, using an outline, stand extents and tier order measured by eye from Google Maps satellite and Google Earth 3D views. No Google imagery is included. Heights are estimates scaled against the 65 m floodlight masts. The matches in `events.json` are real SA20 2027 fixtures. Prices and sold seats are samples from the 17 December 2026 Test. No payment is taken and tickets are not valid for entry.

**34,000 places.** 23,673 numbered seats and 6,609 unreserved places are on the published plan. The other 3,718, up to the ground's quoted capacity, are extra places on the Western Grass Embankment, where the area is large enough to hold them. They are not on sale.

## Features

- Match list, best-seats-together finder (view, price, roof), stand map and seat number lookup.
- Pick a floor and the roof and every floor above lift away.
- First-person view from any seat, with price, distance, eye level and cover for that exact seat. Seats whose view of the pitch may be hidden by a sightscreen are flagged and left out of the finder.
- Basket with a 10 minute timer, demo checkout, QR tickets, order cancelling and links to a seat (`#m8-s12345`).
- Baskets and orders are kept in the visitor's own browser. A real shop needs a server for stock, payment and tickets.

## Pictures of the view

After the camera lands in a seat it fades to the picture for that block in `views/`, if the seat is within 7 m of where the picture was taken. The current ones are stills from the 3D model. To replace one, put the new file in `views/` and edit its entry in `views/index.json`: `file`, `kind` (`photo`, `illustration` or `placeholder`, which sets the label visitors see), `seat` (its index in `stadium.json`), `yaw` and `pitch` (direction of the middle of the picture, in radians) and `hfov` (its width in degrees). Flat pictures work, 360 degree photos need cropping to a flat view first.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `style.css` | Page and styling. |
| `ground.js` | Builds the stands, roofs, grass bank and neighbourhood. |
| `stadium.js` | Seats, crowd, field, camera, floors and lighting (Three.js r147 from a CDN). |
| `tickets.js` | The shop: matches, finder, basket, checkout, tickets. |
| `post.js` | Glow, film tone, vignette and the cross-fade to a finished picture. |
| `views/` | One picture per block, and `index.json` describing them. |
| `events.json` | The matches on sale. |
| `props.glb` | Tree and car models. |
| `tools/georeference.py`, `tools/plan.json` | Moves the published plan onto the real ground and writes `stadium.json`. |
| `seat_roof.bin` | One byte per seat: 1 if the modelled roof is directly overhead. |
| `stadium.json` | Seats, rows, blocks, stand outlines, grass/terrace areas, gates and prices. |
| `tools/blender/`, `tools/build_stadium_json.py` | Scripts for the earlier Blender model. No longer used by the site. |
| `updater/fetch_availability.py` | Fetches current seat status and prints the compact availability payload (2 bits per seat, base64). Pass saved `map.json` and `status.json` paths to build it offline. |

## Running locally

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765/index.html.
