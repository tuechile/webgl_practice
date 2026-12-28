// Film grain over the whole page: a 256×256 tile of random greys, made once,
// used as the background of a fixed overlay (see .grain in css/site.css).

export function applyGrain(el) {
  const g = document.createElement('canvas');
  g.width = g.height = 256;
  const gx = g.getContext('2d'), img = gx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  gx.putImageData(img, 0, 0);
  el.style.backgroundImage = `url(${g.toDataURL()})`;
}
