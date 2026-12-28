# WebGL practice

- Interactive pond (practice heavy referenced baothiento.com)

No build step and no dependencies: plain HTML, CSS and JavaScript modules.

## How it's organised

```
index.html              the shell: caption, canvas box, ← → arrows
css/site.css            page styles shared by every canvas
js/
  app.js                switches canvases: arrows, ← → keys, #id in the URL, one animation loop
  scenes.js             the list of canvases, in arrow order  ← add new canvases here
  lib/
    gl.js               one canvas + one full-screen fragment shader (finds uniforms for you)
    glsl.js             shared GLSL: noise, fbm, shapes (SDFs), voronoi
    grain.js            the film grain over the page
scenes/
  pond/                 the duck pond
    index.js            mount / resize / frame / destroy
    pond.frag.js        the shader
    sim.js              ducks + bread behaviour
    reeds.js            reeds (2D canvas on top)
    buttons.js          the two duck buttons
    pond.css            styles for the buttons
  _template/            copy this to start a new canvas
```

Each canvas is its own folder and is only downloaded when you navigate to it.

## Add a new canvas

1. Copy `scenes/_template` to `scenes/<name>`.
2. Edit `scene.frag.js` (the shader) and `index.js` (interaction).
3. Add a line to `js/scenes.js`:
   ```js
   { id: '<name>', title: 'My canvas', load: () => import('../scenes/<name>/index.js') },
   ```
   The arrows appear as soon as there are two canvases. Link straight to one with `/#<name>`.

## Run locally

JavaScript modules don't load from a double-clicked file, so serve the folder:

```
npx serve .
```

## Deploy

Vercel, framework preset **Other**, no build command.
