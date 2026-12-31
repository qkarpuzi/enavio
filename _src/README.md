# Enavio website source

The finished pages in the project root are generated. Edit the files in this folder, then run:

    node _src/build.mjs

Node 18 or newer, nothing to install. To preview the site at http://localhost:4173, run `node _src/tools/serve.mjs . 4173`. The script writes the HTML pages, `sitemap.xml` and `robots.txt`, and stops with a list if a link, anchor, image or alt text is missing. GitHub Pages does not publish folders that start with an underscore, so nothing in here becomes a page of the website. Anyone who can open the repository can read it, though, so never put a password in here.

## Where things are

| What | Where |
| --- | --- |
| Page texts | `_src/pages/*.html` |
| Header, footer and shared parts | `_src/partials/*.html` |
| Email, LinkedIn, legal name, form, repositories | `_src/site.json` |
| Styles | `style.css`, plus `assistant.css` for the product page |
| Behavior | `script.js`, `assistant.js`, `assets/js/` |
| The Intelligence Core (3D) | `assets/js/core/` |
| Preview server, checks and picture scripts | `_src/tools/` |

Styles and scripts are edited directly. Run the build afterwards as well, so browsers fetch the new version.

## Common changes

**Founder photograph.** The original stays in `personal_picture/`, which git ignores. `node portrait.mjs save` in `_src/tools/` develops it for the website and writes two sizes to `assets/founder/`. On the person the script only changes light and colour (exposure, white balance, a little less saturation), and it darkens the room to the colour of the page. Its outline was traced by hand on this one file of 580 × 836 pixels, so a new photograph, or the same one in a larger size, has to be traced again: the script stops and says so. The home and About pages use the same picture in different crops, `.founder-portrait` and `.who-photo` in `style.css`.

**Contact form.** Today it opens the visitor's email app with the message filled in. To send in the background, request a free key for info@enavioai.com at https://web3forms.com, paste it as `accessKey` in `site.json` and build. The form, its confirmation and the privacy policy change by themselves.

**GitHub links.** Set `public` to `true` for a repository in `site.json` once it is really public. The Work page then links to it.

**University projects.** They are collaborations with AAB College, not Enavio products. On the Work page they stand in their own section (`#independent`), on About under “Outside Enavio”. They are left out of the menu, the footer, the page description and the data for search engines on purpose. If the status of one changes, change it on both pages. In the timetable drawing the numbers in the key have to match the cells: 5 lecturer, 6 students, 5 rooms, 4 still possible.

**Closing picture of a page.** `endArt` in the page's JSON names a picture in `assets/core/`; without it the page gets `end-about`. `endAt` (for example `"88%"`) moves the crop on phones and tablets. `"endSign": true` adds the line that says who the message goes to.

**The section on the model (home page).** The five names are the list `axis-parts` in `_src/pages/index.html`. `--a` and `--b` on each name say which stretch of the object it covers, as a share of its length.

**The integration diagram (home page).** `schematic.html` holds three drawings of the same thing: `schem-l` for laptops, `schem-m` for tablets, `schem-p` for phones. Change all three.

**New page.** Copy a file in `_src/pages/`, change the JSON at the top and build. It is added to the sitemap by itself. `openingEnds` names the section that follows the opening: Chrome and Edge then show the page once everything above that section has arrived, so nothing moves on a slow connection.

## Testing

Needs Google Chrome. The website itself needs nothing installed.

    cd _src/tools
    npm install
    npm run check

This builds the site, validates the HTML and runs the main tests: links, arriving at a section, form, menu, keyboard, accessibility, screen sizes, the section on the model, pages that arrive slowly, reduced motion, pages without JavaScript, and the Core with and without 3D. It takes about three and a half minutes and prints one line per test. The first line of each script in `_src/tools/` says what it does. A few are useful on their own, with the preview running:

| Script | What it shows |
| --- | --- |
| `tour.mjs` | Screens through a whole page, joined into one picture |
| `smooth.mjs` | How evenly a stretch of a page scrolls on a laptop, a sharp screen and a slow phone |
| `axis.mjs` | The section on the model step by step, at any size |
| `plates.mjs` | Whether every plate of the Core is whole. Run it after changing `model.js` |
| `arrive.mjs` | What moves while a page is still arriving on a weak connection |
| `sections.mjs` | Whether links to a section, Back and reload end in the right place, also with `webkit` or `firefox` |
| `engines.mjs` | Every page in Safari's engine and in Firefox (first: `npx playwright-core install webkit firefox`) |
| `print.mjs` | What a page looks like on paper |
| `profile.mjs`, `trace.mjs` | Where the start-up time goes |
| `narrow.mjs` | What makes a page wider than the screen |

## The Intelligence Core

`model.js` builds the object, `studio.js` the light and materials, `stage.js` places the live canvas over the matching still picture and lets it react to scroll and pointer. Without WebGL, with reduced motion, or when the scene can't run smoothly, the still pictures in `assets/core/` stay. `assets/vendor/three.r188.min.js` contains only the parts of Three.js the scene uses. To rebuild that file, add the missing parts to `_src/tools/three-entry.js` and run `node bundle-three.mjs` in `_src/tools/`.

| File in `assets/js/core/` | What it does |
| --- | --- |
| `geometry.js`, `model.js` | The shape: plates, bevels, slots, rods, pins |
| `legend.js` | Names, degrees and wordmark engraved in the metal |
| `materials.js`, `studio.js` | Metal, smoked glass, light and reflections |
| `information.js` | The lights that run down the shaft and end at a connector |
| `stage.js` | Where the canvas sits, scroll, pointer, frame rate, fallbacks. `VIEWS` holds the camera for each place: `hero`, `axis`, `open`, `plan` |

In the view `axis` the object lies on its side, half drawing and half metal. `stage.front` (0 to 1) says how far it is made: left of the front the materials are metal, right of it only the edges are drawn. `assets/js/axis.js` moves the front with the page and writes the same number to `--f`, which the ruler and the names read, so all three always agree. While the front moves, the section is held in place, which makes it taller. A few lines in `_src/pages/index.html` decide that before the first layout (class `is-run`), so that links to later sections, Back and reload find a page of the right length. Their conditions have to match `capable()` in `script.js`.

### When you change the shape

The rods stand at `ROD` in `model.js`, and every plate has holes for them. A hole must not touch the edge of a plate or another hole: the surface then breaks, slots close and corners fill up. `node plates.mjs` finds that. The names on the home and Technology pages point at the edges of the plates (`--x` in `layers.html` and `systems.html`), so check them as well.

### Rendering the pictures again

Needed after any change to the shape, material or light. Run in `_src/tools/` in Git Bash with the preview running (`npm start`), then build. `save` writes the files into `assets/`; without it the pictures only go to `shots/`.

    node stills.mjs                 all views, or for example: node stills.mjs axis
    node layershots.mjs '[{"name":"l1","file":"layer-processing","e":0.7,"el":26,"yaw":40,"d":5.0,"fov":16,"ty":0.92,"sx":0.06},{"name":"l2","file":"layer-retrieval","e":0.95,"el":38,"yaw":14,"d":5.4,"fov":15,"ty":-0.8,"sx":-0.02},{"name":"l3","file":"layer-models","e":0.85,"el":40,"yaw":36,"d":4.9,"fov":15,"ty":0.08,"sx":-0.1},{"name":"l4","file":"layer-integrations","e":0.75,"el":14,"yaw":26,"d":4.6,"fov":15,"ty":-1.42,"sx":0.12}]' save
    node wideshot.mjs '[{"name":"w8","file":"frame","e":0.9,"el":10,"yaw":41,"d":6.6,"fov":13,"ty":-0.9,"t":3,"sx":-0.23,"pw":1200,"ph":560,"dpr":2},{"name":"mark","file":"mark","e":0.3,"el":45,"yaw":17,"d":5,"fov":11.6,"ty":1.1,"t":3,"sx":-0.14,"sy":0.0,"pw":1200,"ph":545,"env":0.7,"key":60,"exp":0.95,"drift":-0.5,"sizes":[[2200,80],[1100,78]]},{"name":"intake","file":"intake","e":0.15,"el":17,"yaw":24,"d":6,"fov":13,"ty":1.55,"t":3,"sx":0,"sy":0,"pw":1200,"ph":720,"env":0.75,"key":60,"exp":0.95,"sizes":[[2200,80],[1100,78]]}]' save
    node og.mjs save

WebP can't store the page's black exactly: `#080A0D` becomes `#08090D` in the hero picture. `.hero-stage::before` in `style.css` carries that same value across the stage, so no edge shows beside the picture. Keep the two equal.

The closing pictures use `wideshot.mjs` as well. All five share `"pw":1200,"ph":600,"dpr":2,"bg":"#0D1116","t":3,"sizes":[[2200,74],[1100,74]]`, plus:

| `file` | Pose |
| --- | --- |
| `end-engineering` | `"e":0.95,"el":30,"yaw":14,"d":6,"fov":13.8,"ty":-0.62,"sx":-0.335,"env":0.85` |
| `end-technology` | `"e":1,"el":20,"yaw":22,"d":6,"fov":14.5,"ty":-1.5,"sx":-0.33,"env":1.15` |
| `end-assistant` | `"e":0.8,"el":27,"yaw":34,"d":6,"fov":14,"ty":0.3,"sx":-0.345` |
| `end-work` | `"e":0.3,"el":18,"yaw":24,"d":5,"fov":11.6,"ty":-1.27,"sx":0.335,"env":1.35,"drift":0.15` |
| `end-about` | `"e":0.3,"el":26,"yaw":52,"d":5,"fov":11,"ty":0.98,"sx":-0.64,"sy":-0.11,"env":0.66` |
