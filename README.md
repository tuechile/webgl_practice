# Duck pond · WebGL practice

A tiny interactive pond drawn with one WebGL2 fragment shader.

- **Click the water** to toss bread. Ducks swim to the nearest crumb and eat it a beak-sized bite at a time.
- **Click the white duck or the mallard** under the pond to add one. Past 16 swimmers, the oldest climbs out and rests on the bank.

Everything is in `index.html`: no build step and no dependencies.

## Deploy on Vercel

1. Import this repo in Vercel.
2. Framework preset: **Other**. Leave the build command empty and the output directory as the repo root.
3. Deploy. Vercel serves `index.html` as a static page.

## Run locally

Open `index.html` in a browser, or run `npx serve .` and visit the printed address.
