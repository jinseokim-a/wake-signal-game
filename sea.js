// allow: SIZE_OK — the complete landscape plate belongs to one offline classic script.
(() => {
  'use strict';

  const { PI, sin, cos, sqrt, min, max, floor } = Math;
  const turn = 2 * PI;
  const plates = new WeakMap();

  // Keep browser objects out of script initialization. Share each stencil across plates.
  function stencil(data) {
    let path;
    return () => (path ??= new Path2D(data));
  }

  // Depth runs from the cold channel floor to sunlit sand under a foot of water.
  const depths = ['#013452', '#00455c', '#006680', '#008aa0', '#00abbb',
    '#05cacc', '#2fe0d0', '#7aefda', '#c2f7d9'].map(hex =>
    [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
  const water = {
    ink: '#04263d', reef: '#006373', glass: '#60ffec', foam: '#edffff',
    sun: '#fffce4', swell: '#49d8e4', shade: '#002e49'
  };
  const shore = {
    cream: '#fff4cc', dry: '#ffe49a', wet: '#e4ae63', ochre: '#b47237',
    stone: ['#173e48', '#43616a', '#83928a', '#cfcca6'],
    trunk: '#663e28', bark: '#d9974e', amber: '#ffb522'
  };
  const grove = ['#023f42', '#046049', '#02804c', '#20a84d', '#65c943', '#baea53', '#edf988'];
  // World-space brushes; finer strokes scale with the island, not the viewport.
  const unit = 4;
  const hair = unit / 4;
  const brush = { grain: hair / 2, fine: hair, lip: hair * 2, wash: unit, reach: unit * 4 };
  const tide = { period: 3.8, drift: unit * 2, swellArea: 64 * 64, flashArea: 80 * 80 };

  function seeded(seed) {
    let n = seed >>> 0;
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }

  function surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w);
    canvas.height = Math.ceil(h);
    return canvas.getContext('2d', { alpha: false });
  }

  function oval(c, color, [x, y, rx, ry, a = 0]) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, a, 0, turn);
    c.fill();
  }

  function stroke(c, path, [color, width]) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(path);
  }

  function wash(c, [x, y, dx, dy], colors) {
    const g = c.createLinearGradient(x, y, dx, dy);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  // Smooth value noise at several scales gives the sand banks ragged, interlocking edges.
  function noiseField(random) {
    const values = Float32Array.from({ length: 65536 }, () => random() - .5);
    return (x, y) => {
      const i = floor(x), j = floor(y);
      const a = x - i, b = y - j;
      const u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
      const k = (i + j * 397) & 65535;
      const top = values[k] * (1 - u) + values[(k + 1) & 65535] * u;
      const bottom = values[(k + 397) & 65535] * (1 - u) + values[(k + 398) & 65535] * u;
      return top * (1 - v) + bottom * v;
    };
  }

  function seabed(c, { w, h, islands }, random) {
    // Rasterize only the low-frequency pigment. Crisp brushwork goes on the final plate.
    const cell = max(brush.lip, sqrt(w * h / 340000));
    const low = surface(w / cell, h / cell);
    const { width, height } = low.canvas;
    const field = new Float32Array(width * height);
    const noise = noiseField(random);
    for (const { x, y, r } of islands) {
      const shelf = min(180, 54 + r * 1.26, min(w, h) * .32);
      const reach = r + shelf;
      const left = max(0, floor((x - reach) / cell));
      const top = max(0, floor((y - reach) / cell));
      for (let j = top; j < min(height, (y + reach) / cell); j++) {
        for (let i = left; i < min(width, (x + reach) / cell); i++) {
          const dx = i * cell - x, dy = j * cell - y;
          const d = min(1, max(0, (reach - sqrt(dx * dx + dy * dy)) / shelf));
          const k = i + j * width;
          field[k] = max(field[k], d * d * (3 - 2 * d));
        }
      }
    }
    const image = low.createImageData(width, height);
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        const k = j * width + i, shelf = field[k];
        const x = i * cell, y = j * cell;
        const warp = noise(x / 105, y / 92);
        const u = x + y * .55 + warp * 56, v = y + 34 * noise(y / 72, x / 160);
        const current = noise(u / 248, v / 184) * 2.5 + warp + noise(u / 44, v / 32) * .65;
        const dapples = noise(x / 18, y / 11) * .44 + noise(u / 7, v / 4) * .32;
        const depth = 1.7 + .7 * (1 - y / h) + current * (1 - .8 * shelf)
          + 5 * shelf + dapples * (.65 + shelf) + (random() - .5) * .13;
        const value = min(depths.length - 1.001, max(0, depth));
        const band = floor(value), f = value - band;
        for (let p = 0; p < 3; p++) {
          image.data[k * 4 + p] = depths[band][p] * (1 - f) + depths[band + 1][p] * f;
        }
        image.data[k * 4 + 3] = 255;
      }
    }
    low.putImageData(image, 0, 0);
    c.drawImage(low.canvas, 0, 0, w, h);
  }

  function brushwork(c, { w, h }, random) {
    // Thin, parallel scumbles in the prevailing wind, with occasional wider dark troughs.
    for (let i = 0; i < min(3800, w * h / 560); i++) {
      const x = random() * w, y = random() * h;
      const angle = -.17 + .13 * sin(y / 120 + x / 224) + random() * .16;
      const size = brush.reach * (.18 + random() ** 3 * 1.6);
      const color = random() < .44 ? water.shade + '1c' : water.glass + '12';
      oval(c, color, [x, y, size, size * (.05 + random() * .1), angle]);
      oval(c, color, [x + size, y + size * .24, size * .4, size * .05, angle]);
    }
  }

  function islandShape({ x, y, r, seed }) {
    const random = seeded(seed);
    const p = random() * turn, q = random() * turn, f = random() * turn;
    // The hull slides at r + 15. Keep the wet edge within half a hull radius
    // even on the largest headlands; the submerged shelf can wander much farther.
    const relief = min(6, r * .12);
    const radius = a => r - 1 + relief * Math.tanh(.78 * sin(a * 3 + p) + .6 * cos(a * 5 + q)
      + .38 * sin(a * 8 + f) + .23 * cos(a * 13 + q) + .15 * sin(a * 21 + p));
    const size = sqrt(r / 64);
    const contour = (offset, roughness) => {
      const path = new Path2D();
      for (let i = 0; i < 160; i++) {
        const a = i * turn / 160;
        const d = radius(a) + size * (offset + roughness * (sin(11 * a + p) + random() - .5));
        path.lineTo(cos(a) * d, sin(a) * d);
      }
      path.closePath();
      return path;
    };
    return { x, y, r, random, radius, size, contour };
  }

  function reef(c, { r, random, size, contour }) {
    const shoal = contour(brush.reach, brush.wash);
    c.fillStyle = water.glass + '42';
    c.fill(shoal);
    stroke(c, shoal, [water.foam + '32', size * brush.lip]);
    for (let i = 0; i < r / brush.wash; i++) {
      const a = random() * turn, d = r + (12 + random() * 66) * size;
      const x = cos(a) * d, y = sin(a) * d;
      const spread = size * (4 + random() * 13);
      for (let j = 0; j < 12; j++) {
        const u = x + (random() - .5) * spread * 2, v = y + (random() - .5) * spread;
        const s = spread * (.08 + random() * .34);
        oval(c, water.reef + '32', [u, v, s, s * .72, a]);
        oval(c, water.glass + '46', [u - s * .2, v - s * .4, s * .7, s * .32, a]);
      }
    }
  }

  function beach(c, { r, random, size, contour, radius }) {
    const sand = contour(0, 0);
    c.save();
    c.translate(size * brush.lip, size * brush.wash);
    stroke(c, sand, [water.reef + '58', size * brush.wash]);
    c.restore();
    stroke(c, sand, [water.foam + '90', size * brush.wash]);
    c.fillStyle = shore.wet;
    c.fill(sand);
    c.fillStyle = wash(c, [-r, -r, r * .74, r], [shore.cream, shore.dry, shore.wet]);
    c.fill(contour(-brush.lip, brush.grain));
    c.fillStyle = wash(c, [-r, -r, r, r], [shore.cream, shore.dry]);
    c.fill(contour(-brush.wash * 1.6, brush.lip));
    for (let i = 0; i < r * 5; i++) {
      const a = random() * turn, d = radius(a) * (.52 + .46 * random());
      const s = (.25 + random() ** 3 * 1.6) * size;
      oval(c, i % 2 ? shore.ochre + '66' : water.sun, [cos(a) * d, sin(a) * d, s, s * .5, a]);
    }
    // A broken lace of bubbles and scalloped white water ties the wash to each headland.
    for (let i = 0; i < r * 2; i++) {
      const a = random() * turn, d = radius(a) + size * (2 + random() * 4 + 2 * sin(a * 9));
      const s = size * (.45 + random() * 1.7);
      oval(c, water.foam + 'ce', [cos(a) * d, sin(a) * d, s * 1.8, s, a + PI / 2]);
    }
  }

  // Faceted basalt, with the lit plane facing the same upper-left sun as the crowns.
  const boulder = [
    stencil('M-9-2L-4-8L5-7L10-1L8 5L2 9L-6 7L-10 3Z'),
    stencil('M-9-2L-4-8L5-7L9-1L3 5L-5 6L-9 2Z'),
    stencil('M-9-2L-4-8L5-7L1 0L-6 3Z'),
    stencil('M-9-2L-4-8L5-7L-3-6Z')
  ];

  function rocks(c, { r, random, radius, size }) {
    for (let i = 0; i < 2 + r / 28; i++) {
      const a = random() * turn;
      const d = radius(a) * (.71 + random() * .18);
      const s = min(r / 46, size) * (.5 + random() * .8);
      for (let j = 0; j < 4; j++) {
        const k = s / (1 + j * .75);
        c.save();
        c.translate(d * cos(a) + j * 5 * s * sin(a), d * sin(a) - j * 5 * s * cos(a));
        c.scale(k, k * (.72 + random() * .56));
        c.rotate(random() - .5);
        oval(c, water.ink + '55', [3, 5, 11, 8]);
        boulder.forEach((path, index) => {
          c.fillStyle = shore.stone[index];
          c.fill(path());
        });
        c.restore();
      }
    }
  }

  function thicket(c, { r, random, size }) {
    const bearing = random() * turn;
    const x = r * .14 * cos(bearing), y = r * .14 * sin(bearing);
    oval(c, shore.ochre + '77', [x + size * 3, y + size * 6, r * .61, r * .51, bearing]);
    oval(c, grove[0], [x, y, r * .6, r * .49, bearing]);
    for (let i = 0; i < r * 1.35; i++) {
      const a = random() * turn, d = sqrt(random()) * r * .59;
      const u = x + cos(a) * d, v = y + sin(a) * d;
      const s = min(r * .24, size * (6 + random() * 9));
      const tone = floor(random() * 2) + (u + v < 0 ? 1 : 0);
      oval(c, grove[0] + 'aa', [u + s * .18, v + s * .3, s, s]);
      oval(c, grove[tone + 1], [u, v, s, s * .9, a]);
      for (let j = 0; j < 9; j++) {
        const b = random() * turn;
        const l = s * (.15 + random() * .26);
        const px = u + cos(b) * s * .57, py = v + sin(b) * s * .57;
        const lit = px + py < u + v;
        oval(c, grove[tone + (lit ? 3 : 2)], [px, py, l, l * .65, b]);
        if (lit) oval(c, grove[tone + 4], [px - l * .3, py - l * .4, l * .46, l * .2, b]);
      }
    }
  }

  // Each frond has a hooked tip, split pinnae, folded underside and a pale midrib.
  const frond = stencil('M0 0 Q5-8 12-8 L10-6 L15-8 L20-7 L16-5 L22-6 L26-4 L22-3 ' +
    'Q29-3 34 5 Q29 2 24 3 L20 0 L22 4 L18 4 L15 0 L16 4 L12 4 L9 1 L10 4 Q5 4 0 0Z');
  const fold = stencil('M0 0 Q18-6 34 5 Q29 2 24 3 L20 0 L22 4 L18 4 L15 0 L16 4 L12 4 L9 1 L10 4 Q5 4 0 0Z');
  const vein = stencil('M1 0 Q14-5 27 1');
  const trunk = stencil('M0 0 Q-9 7-7 16');
  function palm(c, random) {
    const start = random() * turn;
    const leaves = Array.from({ length: 8 }, (_, j) => ({
      a: start + j * turn / 8 + random() * .36,
      length: .65 + random() * .43
    }));
    for (const shadow of [true, false]) {
      c.save();
      if (shadow) {
        c.translate(7, 13);
        c.scale(1, .8);
        c.globalAlpha = .46;
      } else {
        stroke(c, trunk(), [shore.trunk, brush.wash]);
        stroke(c, trunk(), [shore.bark, brush.lip]);
      }
      for (const { a, length } of leaves) {
        c.save();
        c.rotate(a);
        c.scale(length, length);
        const light = cos(a) + sin(a) < 0 ? 1 : 0;
        c.fillStyle = shadow ? water.ink : grove[4 + light];
        c.fill(frond());
        if (!shadow) {
          stroke(c, frond(), [grove[0], brush.fine]);
          c.fillStyle = grove[2 + light];
          c.fill(fold());
          stroke(c, vein(), [grove[5 + light], brush.fine]);
        }
        c.restore();
      }
      c.restore();
    }
    oval(c, shore.trunk, [0, 0, 3, 3]);
    oval(c, shore.amber, [-1, -1, 1.7, 1.4]);
  }

  function palms(c, { r, random, size }) {
    const start = random() * turn, count = max(1, floor(r / 20));
    for (let i = 0; i < count; i++) {
      const a = start + turn * i / count;
      const d = r * (count === 1 ? .18 : .33 + random() * .19);
      const s = min(r / 42, size) * (.78 + random() * .33);
      c.save();
      c.translate(d * cos(a), d * sin(a));
      c.scale(s, s);
      palm(c, random);
      c.restore();
    }
  }

  function breakers({ x, y, r, radius, random, size }) {
    const arcs = [];
    const count = Math.ceil(turn * r / (brush.reach * 3 * size));
    const phase = random();
    for (let i = 0; i < count; i++) {
      const mid = (i + random() * .34) * turn / count;
      const span = (.52 + random() * .63) * turn / count;
      const crest = new Path2D(), spray = new Path2D();
      for (let j = 0; j <= 24; j++) {
        const a = mid + span * (j / 24 - .5);
        const d = radius(a) + size * (4 + sin(j * .8) + random());
        const u = cos(a) * d, v = sin(a) * d;
        crest.lineTo(u, v);
        if (j % 3 === 0) {
          const s = size * (1 + random() * 1.6);
          spray.moveTo(u, v);
          spray.arc(u + cos(a) * s, v + sin(a) * s, s, a - PI, a + .86);
        }
        const drop = d + size * (4 + random() * 5);
        const bx = cos(a) * drop, by = sin(a) * drop;
        spray.moveTo(bx, by);
        spray.arc(bx, by, random() * size, 0, turn);
      }
      arcs.push({ crest, spray, dx: cos(mid), dy: sin(mid), phase: phase + .28 * sin(mid) + .15 * random() });
    }
    return { x, y, size, arcs, reach: r + 7 + size * 36 };
  }

  function roll(c, { coasts, visible }, t) {
    const alpha = c.globalAlpha;
    for (const { x, y, size, arcs, reach } of coasts) {
      if (!visible(x, y, reach)) continue;
      for (const { crest, spray, dx, dy, phase } of arcs) {
        const cycle = t / tide.period + phase;
        const f = cycle - floor(cycle);
        const distance = size * brush.reach * (1 - f) ** 2;
        c.save();
        const shadow = size * (1 + 3 * (1 - f));
        c.translate(x + dx * distance + shadow, y + dy * distance + shadow);
        c.globalAlpha = alpha * sin(PI * f);
        stroke(c, crest, [water.reef + '48', size * brush.wash]);
        c.translate(-shadow, -shadow);
        stroke(c, crest, [water.foam + '45', size * brush.wash * 1.8]);
        stroke(c, crest, [water.foam, size * (brush.fine + f * brush.lip)]);
        stroke(c, spray, [water.foam + 'da', size * brush.fine]);
        c.restore();
      }
    }
  }

  const ripple = stencil('M-20 2 Q-12 2-7-1 Q-2-4 4-2 Q10 0 17-2 Q11 1 5 0 Q-2-1-6 1 Q-12 4-20 2Z ' +
    'M-4 5 Q1 2 11 4 Q2 4-4 5Z M19-3l5-1-4 2Z');
  const glint = stencil('M-9 0 Q-1-1 0-5 Q1-1 9 0 Q1 1 0 5 Q-1 1-9 0Z ' +
    'M4-4l6-1-3 2Z M-9 4l5-1-2 2Z');

  function reflections({ w, h, islands }, random) {
    const marks = [];
    const area = min(w * h, 2100000);
    for (const flash of [false, true]) {
      const count = area / (flash ? tide.flashArea : tide.swellArea);
      for (let i = 0; i < count; i++) {
        const x = random() * w, y = random() * h;
        const s = .32 + random() ** 2 * (flash ? .88 : 1.28);
        const margin = tide.drift + (flash ? 10 : 24) * s;
        if (islands.some(b => (x - b.x) ** 2 + (y - b.y) ** 2 < (b.r * 1.08 + margin) ** 2)) continue;
        marks.push({ x, y, s, flash, phase: random() * turn, speed: (.92 + random()) * (flash ? 1.8 : 1) });
      }
    }
    return marks;
  }

  function shimmer(c, { marks, visible }, t) {
    const alpha = c.globalAlpha;
    for (const { x, y, s, flash, phase, speed } of marks) {
      if (!visible(x, y, tide.drift + 28 * s)) continue;
      const f = phase + t * speed;
      const rise = .5 + .5 * sin(f);
      const light = flash ? .94 * rise ** 7 : .36 * rise;
      if (light < .025) continue;
      c.save();
      c.globalAlpha = alpha * light;
      c.translate(x + tide.drift * cos(f), y + brush.wash * sin(f * .6));
      c.scale(s * (.48 + rise * .66), s * rise);
      c.fillStyle = flash ? water.sun : water.swell;
      c.fill(flash ? glint() : ripple());
      c.restore();
    }
  }

  function build(scene) {
    const { w, h, islands } = scene;
    const scale = min(2, sqrt(3000000 / (w * h)), 4096 / max(w, h));
    const c = surface(w * scale, h * scale);
    c.scale(c.canvas.width / w, c.canvas.height / h);
    c.lineCap = c.lineJoin = 'round';
    const random = seeded(0x5ea);
    seabed(c, scene, random);
    brushwork(c, scene, random);
    const shapes = islands.map(islandShape);
    // Paint all submerged shelves first, so an adjacent shoal never covers dry land.
    for (const island of shapes) {
      c.save();
      c.translate(island.x, island.y);
      reef(c, island);
      c.restore();
    }
    for (const island of shapes) {
      c.save();
      c.translate(island.x, island.y);
      beach(c, island);
      rocks(c, island);
      thicket(c, island);
      palms(c, island);
      c.restore();
    }
    const bounds = new Path2D();
    bounds.rect(0, 0, w, h);
    return {
      w, h, bounds, canvas: c.canvas,
      marks: reflections(scene, random), coasts: shapes.map(breakers)
    };
  }

  function draw(ctx, scene, t) {
    const { islands, w, h } = scene;
    let plate = plates.get(islands);
    if (!plate || plate.w !== w || plate.h !== h) {
      plate = build(scene);
      plates.set(islands, plate);
    }
    ctx.save();
    ctx.clip(plate.bounds);
    ctx.drawImage(plate.canvas, 0, 0, w, h);
    ctx.lineCap = ctx.lineJoin = 'round';
    // The transform includes camera zoom and backing-store density. Neither
    // invalidates the world-space plate; only draw live detail inside the view.
    const { a, b, c, d, e, f } = ctx.getTransform();
    const { width, height } = ctx.canvas;
    const sx = Math.hypot(a, c), sy = Math.hypot(b, d);
    const visible = (x, y, r) => {
      const u = a * x + c * y + e, v = b * x + d * y + f;
      return u >= -sx * r && u <= width + sx * r && v >= -sy * r && v <= height + sy * r;
    };
    const view = { marks: plate.marks, coasts: plate.coasts, visible };
    shimmer(ctx, view, t);
    roll(ctx, view, t);
    ctx.restore();
  }

  window.Sea = { draw };
})();
