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

## Walk in, and the film

*Walk in* takes you past food trucks, through Gate 2, along the hallway and the bar, and up the tunnel to a seat. `hall.js` draws it from `walk/`: the room shapes, and one picture per room in which paint and light are already combined (path traced in Blender), so it runs on basic laptops. `walk/film.mp4` is a 15 second one-take film of the same rooms. The trucks and bars around the ground come from the same models.

**The hallway, bar, trucks, menus and prices are our own design**, not the real inside of the stadium. The scripts are in `tools/film/`: `scene.py` builds the rooms, `bake.py` stores the light, `cam.py` is the camera move, `film.py` renders (film, haze and motion reference), `comp.py` finishes the picture, and `web.py`, `extras.py`, `pack_web.py` make the files for the site.

## Find your way

Walking routes from a seat, a ticket or a gate to the nearest toilets, bar, food, shop, gate or another seat, drawn in the stadium with step-by-step directions. `nav.js` builds the paths from the seating plan: along the row, up the aisle, along the back of the floor, down the stairs and round the path behind the stands. The stairs and paths are estimates.

*Walk it yourself* follows the route at eye height: it walks by itself, or use the arrow keys (or W and S), drag to look around and space to pause. Walls and stairwells are crossed with a short blink. *From above* follows the same route from the air.

**Toilet, bar and food positions are samples.** The stadium does not publish them. Replace the entries in `facilities.json` with the real ones and set `status` to `confirmed`; the "Sample position" note then disappears for that place. Step-free routes and first aid are left out until the stadium's own plan is available.

## Pictures of the view

The seat view is live 3D. To show a real photo for a block instead, put it in `views/` and add an entry to `views/index.json`: `{"K": {"file": "k.jpg", "seat": 1234, "yaw": 0.1, "pitch": -0.1, "hfov": 90, "kind": "photo"}}`. After landing within 7 m of that seat, the camera fades to it. Use only photos you have the right to use.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `style.css` | Page and styling. |
| `ground.js` | Builds the stands, roofs, grass bank and neighbourhood. |
| `stadium.js` | Seats, crowd, field, camera, floors and lighting (Three.js r147 from a CDN). |
| `tickets.js` | The shop: matches, finder, basket, checkout, tickets. |
| `life.js` | The people, players and trees. |
| `people.glb`, `tex/` | People made with MakeHuman, whose assets are CC0. |
| `nav.js`, `facilities.json` | The way finder and the places it knows. |
| `post.js` | Contact shadows, depth of field, glow, film tone and the cross-fade to a photo. |
| `views/index.json` | Photos of the view, if you add any. |
| `events.json` | The matches on sale. |
| `props.glb` | Car model. |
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


## Speed

Basic graphics chips (most Intel laptops, older phones) automatically get a lighter way of drawing the same scene. Add `?detail=high` or `?detail=lite` to the address to force one. Press P in the stadium to show the frame rate, then B to see what each part of the scene costs.
