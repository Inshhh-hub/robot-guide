# Learn the Inspection Robot

A free, browser-based course for our capstone project: an autonomous multi-sensor mobile robot for facility inspection.
It is modelled on the "Learn Arduino" site: lessons, a 3D model you can rotate and explode, a components page, a driving simulator and saved progress.

Plain HTML, CSS and JavaScript. No build step, no dependencies, no backend.

## Run locally
Open `index.html` in a browser, or run a tiny server:

    python3 -m http.server 8000

then visit http://localhost:8000

## Deploy
**GitHub:** create a repo, upload everything in this folder (keep `index.html` at the repo root), commit and push.

**Vercel:** import the GitHub repo. Framework preset: *Other*. Leave build command and output directory empty. Deploy.
(Or drag this folder onto vercel.com/new.)

## Edit the content
- `js/data.js`   lessons, quiz questions, component list, build status, team names
- `js/viewer.js` 3D robot parts (dimensions in mm, from the Rev A chassis drawing)
- `js/wiring.js (pins, parts, steps)` wiring guide: pin map (edit PINS to match your firmware), connection table, build steps
- `js/sim.js`    simulator arena, hazard positions, limits and precautions
- `css/style.css` colours and layout (tokens at the top)

## Notes
- Dimensions come from the project docs. Values marked "assumed" there (LiDAR scan-plane height, camera lens height) are still to be measured.
- The simulator estimates are for teaching: leaked volume, area and severity use the same formulas as the project's loss_precautions code.
- Progress and settings are saved in the visitor's browser (localStorage) only.
