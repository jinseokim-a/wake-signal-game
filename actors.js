// allow: SIZE_OK — the five vector sprites share one classic-script asset sheet.
(() => {
  'use strict';
  const { sin, cos, PI, hypot } = Math;
  const tau = 2 * PI, ink = '#04263d', cream = '#fff4cc', foam = '#edffff';
  const sides = [-1, 1], paths = new Map();

  // Shared spot inks. Artwork is drawn on a one-world-unit grid with subunit
  // keylines for the title enlargement; all lettering belongs to the HUD.
  const sea = {
    shadow: '#001d38aa', edge: '#00223b4d', deep: '#00455c', pool: '#007d8a',
    churn: '#52e7f5', spray: '#abffff', flash: '#77ffff', mint: '#48ffd2',
    beacon: '#bafff6', glass: '#138aab', tint: '#064460', glint: '#b9f8fc'
  };
  const rescue = {
    sun: '#fff2a7', amber: '#ffb522', gold: '#ffdc34', yellow: '#ffcb4b',
    orange: '#ff8016', flare: '#ff5410', rust: '#db3213', rim: '#ed4811',
    well: '#922f20', leather: '#a13a1c', stripe: '#ff9950', red: '#ff3920',
    vermilion: '#ff482a', port: '#ff3745', redLamp: '#ff4836', blueLamp: '#2ddfff',
    steel: '#244b62', rail: '#85c3c8', shade: '#9fc9ce', white: '#ffffff'
  };
  const skin = ['#ffbb78', '#bf7045', '#ffce94', '#e99155'];
  const hair = ['#4e2624', '#201e36', '#b24922', '#35233a'];
  const beast = {
    abyss: '#02152e', hide: '#052b48', scale: '#0a4962', side: '#126685',
    crest: '#18a5ad', barb: '#6eede2', fin: '#087481', horn: '#b5f7df',
    iris: '#ff9b18', pupil: '#260e24', maw: '#3c0928', tongue: '#e32c48',
    alarm: '#ff273e', rim: '#8d0c30', hot: '#ffef83'
  };
  const line = { etch: .65, fine: 1, seam: 1.5, key: 2, bold: 3, heavy: 4 };

  function place(c, x, y, a = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.lineJoin = c.lineCap = 'round';
  }

  function paint(c, fill, edge, width, path) {
    if (fill) {
      c.fillStyle = fill;
      path ? c.fill(path) : c.fill();
    }
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      path ? c.stroke(path) : c.stroke();
    }
  }

  // Only fixed outlines go through this cache. Moving geometry uses the current path.
  function art(c, d, fill, edge, width = 1) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    paint(c, fill, edge, width, paths.get(d));
  }

  function oval(c, x, y, rx, ry, fill, edge, width = 1) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, tau);
    paint(c, fill, edge, width);
  }

  function arc(c, r, start, span, color, width) {
    c.beginPath();
    c.arc(0, 0, r, start, start + span);
    paint(c, null, color, width);
  }

  function glow(c, x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    oval(c, x, y, r, r, g);
  }

  function enamel(c, r, ...colors) {
    const g = c.createLinearGradient(0, -r, 0, r);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  function anchor(c, x, y, scale) {
    c.save();
    c.translate(x,y);
    c.scale(scale,scale);
    oval(c,0,-10,3.6,3.6,null,ink,3.8);
    art(c,'M0-6V13M-7-3H7M-12 4Q-10 12 0 13Q10 12 12 4',null,ink,4);
    art(c,'M-16 8L-14 0L-6 4ZM16 8L14 0L6 4Z',ink);
    c.restore();
  }

  function boat(c, b, t) {
    const speed = Math.min(1, hypot(b.vx || 0, b.vy || 0) / 190);
    const burst = b.burst > 0;
    place(c, b.x, b.y, b.a);
    const hull = 'M-27-10Q-27-15-21-16C4-18 25-14 34-2Q35 0 34 2C25 14 4 18-21 16Q-27 15-27 10Z';
    place(c, 2, 4);
    art(c, hull, sea.shadow, sea.edge, 5);
    c.restore();
    if (b.immune > 0) {
      c.save();
      c.globalAlpha *= .58 + .34 * sin(t * 16);
      art(c, hull, null, sea.beacon, 7);
      c.restore();
    }
    for (const s of sides) {
      place(c, 0, 0);
      c.scale(1, s);
      if (speed || burst) {
        c.save();
        c.globalAlpha *= burst ? 1 : speed;
        art(c, 'M32 3Q19 20-29 16Q-21 20-14 19Q-20 23-30 21Q-19 28-4 21Q12 21 20 15Q31 10 32 3', foam);
        art(c, 'M14 18Q8 23-7 24Q0 24 3 22Q-2 23-6 21Z', sea.spray);
        for (let j = 0; j < 9; j++) {
          const f = (t * 2.4 + j * .37) % 1;
          oval(c, 23 - 58 * f, 14 + f * (10 + 5 * sin(j * 4)), 3 * (1 - f), 1.3 * (1 - f), foam);
        }
        if (burst) glow(c, -33, 6, 22, sea.flash);
        c.restore();
      }
      art(c, 'M-25 2H-31Q-36 7-31 12H-25Z', rescue.steel, ink, 1.8);
      art(c, 'M-31 4H-27M-32 6H-28M-32 8H-28', null, rescue.rail, 1.1);
      c.restore();
    }
    art(c, hull, enamel(c, 16, rescue.yellow, rescue.orange, rescue.flare, rescue.rust), ink, 2.4);
    art(c, 'M-24-9Q-24-13-18-13C7-15 24-9 31 0Q18 13-20 13', null, rescue.amber, 1.7);
    art(c, 'M-22-13Q4-17 21-9M25-7L29-4', null, rescue.sun, 1.4);
    art(c, 'M-23-8Q-24-10-20-10H5Q16-10 21 0Q15 10 5 10H-20Q-24 10-23 8Z', rescue.well, rescue.rim, 1.6);
    for (const s of sides) {
      place(c, 0, 0);
      c.scale(1, s);
      art(c, 'M-14 11L-9 11L-12 16H-17ZM14 9L18 8L21 12L17 13Z', cream);
      art(c, 'M-7 15Q2 15 11 13', null, ink, 1.8);
      art(c, 'M-6 14Q1 13 9 12M-23 11L-20 13M22 9L27 6', null, cream, line.etch);
      art(c, 'M-23 9V4M-25 9V4', null, ink, line.fine);
      for (const x of [-21, -6, 8]) oval(c, x, x === 8 ? 13 : 14, .9, .9, rescue.rail, ink, line.etch);
      oval(c, 12, 11, 1.6, 1.2, s > 0 ? sea.mint : rescue.port, ink, .7);
      c.restore();
    }
    // Three recessed stern seats fill as swimmers come aboard.
    for (let i = 0; i < 3; i++) {
      const y = (i - 1) * 6;
      oval(c, -18, y, 3.8, 2.8, ink, rescue.stripe, line.etch);
      if (i < b.cargo) {
        oval(c, -18, y, 2.6, 2.5, skin[i], rescue.gold);
        oval(c, -19, y, 1.4, 2.2, hair[i]);
      }
    }
    art(c, 'M-12-9L8-10Q19-7 18 1Q17 10 8 11H-12Z', ink, ink, 1.5);
    art(c, 'M7-9Q15-8 16 0Q15 8 7 9L9 0Z', enamel(c, 9, sea.spray, sea.glass, sea.tint), ink);
    art(c, 'M12-6L14-3M12 3L11 7M10 0H16', null, sea.glint, 1.1);
    art(c, 'M-10-10H4Q10-10 10-2V2Q10 10 4 10H-10Q-13 10-13 7V-7Q-13-10-10-10Z', enamel(c, 10, rescue.white, cream, rescue.shade), ink, line.seam);
    art(c, 'M-6-8H4Q8-8 8-3M-6 8H4Q8 8 8 3', null, rescue.rail, line.etch);
    anchor(c,-1,0,.46);
    art(c, 'M-10-6V5', null, ink, 3.4);
    for (const s of sides) {
      const on = sin(t * 11) * s > 0;
      const lamp = s > 0 ? rescue.blueLamp : rescue.redLamp;
      oval(c, -10, s * 4, 1.4, 2.5, on ? foam : lamp);
      if (on) glow(c, -10, s * 4, 7, lamp);
    }
    oval(c, 24, 0, 4.6, 4.6, rescue.leather, ink);
    place(c, 24, 0);
    arc(c, 3.3, 0, tau, cream, 2.4);
    for (let j = 0; j < 4; j++) arc(c, 3.3, j * PI / 2, .49, rescue.vermilion, 2.5);
    c.restore();
    c.restore();
  }

  function wake(c, trail, t, boosting, dodgeAt = -2) {
    const last = trail.length - 1;
    if (last < 1) return;
    const curl = 'M7 0C-3 0-5 9-12 7C-18 5-14-2-10 1Q-13 0-13 3C-12 6-7 3-8 0C-10-6-21-3-19 4C-16 14-3 11 0 6Q3 2 7 0Z';
    let front = trail[last], distance = 0, nextCurl = 24;
    // Work back from the stern. Spacing by distance avoids piling up foam
    // when stopped; fading by sample index also ages the wake at rest.
    for (let i = last - 1; i >= 0; i--) {
      const p = trail[i], dx = front.x - p.x, dy = front.y - p.y;
      const len = hypot(dx, dy);
      if (len < 6) continue;
      const age = 1 - i / last;
      const power = boosting && distance < 140;
      const gold = t-dodgeAt < 1 && p.t >= dodgeAt-.48 && p.t <= dodgeAt+.32;
      const phase = distance * .12 - t * 4;
      const spread = Math.min(1, distance / 36) * (14 + 23 * age + (power ? 6 : 0));
      place(c, p.x, p.y, Math.atan2(dy, dx));
      c.globalAlpha *= (1 - age) ** 1.35;
      const alpha = c.globalAlpha;
      c.globalAlpha = alpha * .24;
      oval(c, len / 2, 0, len + 5, spread + 5, power ? foam : sea.churn);
      c.globalAlpha = alpha * .75;
      oval(c, len / 2, 4 * sin(phase), len + 2, 2 + 4 * (1 - age), gold ? '#ffb21c' : sea.spray);
      for (const s of sides) {
        place(c, 0, s * (spread + 2 * sin(phase + s)), -.12 * s);
        c.scale(1, s);
        c.globalAlpha = alpha;
        oval(c, len / 2, 0, len * .84, (power || gold ? 5 : 3) + sin(phase * 2 + s), gold ? '#ffeb70' : foam);
        oval(c, 1, 7 + 4 * sin(phase * 3 + s), 2.5, 1.4, foam);
        oval(c, 3, -8 + 3 * cos(phase + s), 3, 1.5, foam);
        if (distance >= nextCurl) {
          c.translate(s * 5, 0);
          c.scale(1.15, .9 + .35 * sin(phase + s));
          art(c, curl, foam);
        }
        c.restore();
      }
      c.restore();
      if (distance >= nextCurl) nextCurl += 38;
      distance += len;
      front = p;
    }
  }

  function person(c, p, t) {
    const id = p.id % skin.length, beat = t * 4 + p.id * 2.4;
    const bob = sin(beat), pulse = .5 + .5 * cos(beat);
    place(c, p.x, p.y);
    oval(c, 1, 8, 17, 9, sea.shadow);
    oval(c, 0, 6, 19 + 2 * pulse, 10 + pulse, null, sea.spray, line.seam);
    c.translate(0, bob * 1.5);
    // A striped cork float sits partly in front of the life vest.
    oval(c, 0, 5, 15, 10, rescue.orange, ink, line.key);
    oval(c, 0, 4, 10, 6, sea.deep, ink, line.seam);
    art(c, 'M-9 9Q-10-1-5-2H5Q10-1 9 9Z', rescue.gold, ink, line.key);
    art(c, 'M0 0V9M-6 5H6', null, rescue.rust, line.seam);
    for (const s of sides) {
      place(c, 0, 0);
      c.scale(s, 1);
      art(c, 'M5 9L8 14Q12 13 14 9L10 6Q9 8 5 9Z', cream);
      place(c, 8, 2, .4 + .42 * sin(beat * 1.8 + s * 1.6));
      art(c, 'M0 0Q4-4 2-10', null, ink, 6);
      art(c, 'M0 0Q4-4 2-10', null, skin[id], 3.2);
      oval(c, 2, -11, 2.9, 3.4, skin[id], ink, line.seam);
      art(c, 'M1-12L0-11', null, cream, line.fine);
      c.restore();
      c.restore();
    }
    place(c, 0, -5, .12 * bob);
    oval(c, 0, 0, 8, 8.4, skin[id], ink, line.key);
    art(c, 'M-8 0C-12-5-7-11-4-10Q-1-14 3-10Q11-10 8 0Q5-1 4-6Q1-2-6-3Z', hair[id], ink, line.seam);
    art(c, 'M-6-7Q-4-9-1-8', null, rescue.stripe, line.fine);
    for (const s of sides) oval(c, s * 3.3, .2, 1.15, 1.55, ink);
    oval(c, 0, 4, 1.65, 1.8, beast.maw);
    c.restore();
    art(c, 'M-18 10Q-15 15-7 14M-2 16Q6 18 13 13M15 11L18 10', null, foam, line.key);
    place(c, 0, -17 - pulse * 3);
    const rays = 'M-8-2L-12-6M0-4V-10M8-2L12-6';
    art(c, rays, null, ink, 5);
    art(c, rays, null, rescue.gold, line.bold);
    c.restore();
    c.restore();
  }

  function base(c, b, t) {
    const pulse = .5 + .5 * sin(3 * t);
    place(c, b.x, b.y);
    const scale = b.r / 75;
    c.scale(scale, scale);
    c.save();
    c.globalAlpha *= .16 + .11 * pulse;
    oval(c, 0, 0, 75, 75, sea.mint, sea.mint, 14);
    c.restore();
    arc(c, 75, 0, tau, sea.deep, 5);
    arc(c, 75, 0, tau, sea.mint, line.bold);
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2;
      arc(c, 75, a + t * .45, .48, foam, line.heavy);
      place(c, 0, 0, a);
      c.translate(62 - 4 * pulse, 0);
      art(c, 'M4-7L-3 0L4 7', null, sea.deep, 6);
      art(c, 'M4-7L-3 0L4 7', null, sea.beacon, line.bold);
      c.restore();
    }
    // A squat lantern rises behind a foreshortened, eight-section pontoon.
    c.translate(0, 4 + 1.4 * sin(t * 2));
    oval(c, 3, 7, 50, 45, sea.shadow);
    art(c, 'M-53-3Q-53 10-44 17M-43 23Q-37 35-19 41M13 45Q35 40 46 23M48 19Q56 5 52-4', null, foam, line.bold);
    place(c, 0, 0);
    c.scale(1, .89);
    oval(c, 0, 4, 47, 47, rescue.well, ink, line.bold);
    oval(c, 0, 0, 47, 47, enamel(c, 47, rescue.rail, sea.deep, ink), ink, line.key);
    arc(c, 38, 0, tau, cream, 13);
    for (let i = 0; i < 8; i++) {
      place(c, 0, 0, i * PI / 4);
      arc(c, 38, -.2, .4, rescue.red, 12);
      arc(c, 42, -.15, .29, rescue.stripe, line.seam);
      oval(c, 29, 0, 2.25, 2.25, sea.mint, ink);
      art(c, 'M31 13L42 17', null, rescue.steel, line.seam);
      c.restore();
    }
    c.restore();
    art(c, 'M-13-15L-9-39H9L13-15Z', cream, ink, line.key);
    art(c, 'M-11-27H11L12-20H-12Z', rescue.red);
    art(c, 'M0-49V-67', null, ink, line.bold);
    art(c, 'M0-67Q8-70 13-66T27-65L21-60L25-55Q18-54 12-58T0-58Z', rescue.red, ink, line.seam);
    art(c, 'M3-65L9-65', null, cream, line.seam);
    art(c, 'M-10-48H10V-37H-10Z', rescue.gold, ink, line.key);
    art(c, 'M-13-36H13M-6-48V-37M6-48V-37', null, ink, line.bold);
    art(c, 'M-14-48Q0-65 14-48Z', rescue.red, ink, line.key);
    glow(c, 0, -43, 12 + pulse * 10, rescue.amber);
    oval(c, 0, -43, 3, 4, foam);
    oval(c, 0, 4, 25, 23, ink);
    oval(c, 0, 1, 24, 22, enamel(c, 22, foam, cream, rescue.shade), ink, line.key);
    anchor(c,0,1,1.08);
    c.restore();
  }

  // Lay one continuous skin across the moving spine, then overlap its
  // individual scutes from tail to head. The taper is along the spine, not x.
  function serpentBody(c, body, t, hot) {
    const spine = body.map((p, i) => {
      const front = body[Math.max(0, i - 1)], rear = body[Math.min(body.length - 1, i + 1)];
      const a = Math.atan2(front.y - rear.y, front.x - rear.x);
      const u = i / Math.max(1, body.length - 1);
      const rise = sin(i * .61 - t * 3);
      const r = 3 + (19 + 2.5 * rise) * (1 - u ** 1.65);
      // Project the plates onto the local chord. Compressed bends and
      // submerged sections show less of each plate than the rising back.
      const links = i === 0 || i === body.length - 1 ? 1 : 2;
      const chord = hypot(front.x - rear.x, front.y - rear.y) / (13 * links);
      const length = Math.max(.45, Math.min(1.5, chord)) * (.91 + .14 * rise);
      return { x: p.x, y: p.y, a, r, length, nx: -sin(a) * r, ny: cos(a) * r };
    });
    function ribbon(left, right, color, edge, width) {
      c.beginPath();
      for (const dir of sides) {
        const k = dir < 0 ? left : right;
        for (let j = 0; j < spine.length; j++) {
          const i = dir < 0 ? j : spine.length - 1 - j;
          const p = spine[i], next = spine[i - dir];
          const x = p.x + p.nx * k, y = p.y + p.ny * k;
          if (!j || !next) c.lineTo(x, y);
          if (next) c.quadraticCurveTo(x, y, (x + next.x + next.nx * k) / 2, (y + next.y + next.ny * k) / 2);
        }
      }
      c.closePath();
      paint(c, color, edge, width);
    }
    place(c, 5, 8);
    ribbon(-1, 1, sea.shadow, sea.edge, 9);
    c.restore();
    ribbon(-1, 1, beast.hide, beast.abyss, line.bold);
    ribbon(-.93, .57, beast.scale);
    ribbon(-.85, -.64, beast.side);
    ribbon(.7, .83, beast.scale);
    for (let i = spine.length - 1; i > 0; i--) {
      const p = spine[i], h = p.r / 20;
      place(c, p.x, p.y, p.a);
      c.scale(p.length, h);
      if (i === spine.length - 1) {
        c.scale(1, 1 / h);
        art(c, 'M7-5Q-8-6-31-18Q-25-5-13 0Q-25 5-31 18Q-8 6 7 5Z', beast.fin, beast.abyss, line.key);
        art(c, 'M0-3L-23-13L-11-3M0 3L-23 13L-11 3', null, beast.barb, line.fine);
      } else {
        art(c, 'M4-19Q-1-13-8-12L-4-8L-11 0L-4 8L-8 12Q-1 13 4 19', null, beast.abyss, line.seam);
        art(c, 'M3-18L-2-14M-4-7L-9 0L-5 6M-2 14L3 18', null, beast.crest, line.fine);
        if (i % 3 === 1) {
          art(c, 'M1-15L-15-25L-11-19L-19-20L-6-12M1 15L-15 25L-11 19L-19 20L-6 12', beast.fin, beast.abyss, line.seam);
          art(c, 'M-1-16L-14-24M-1 16L-14 24', null, beast.barb, line.fine);
        }
        // The bright edge advances along the crest like a line of lanterns.
        const flash = sin(i * .78 + t * 4) > .52;
        art(c, 'M9 0L2-6L-15-7L-8-3L-13 1L0 6Z', beast.hide, beast.abyss, line.seam);
        art(c, 'M7 0L0-5L-14-7L-5-2L-9 0Z', flash ? beast.crest : beast.fin);
        art(c, 'M5-1L0-5L-13-7', null, hot ? rescue.vermilion : flash ? sea.spray : beast.barb, line.seam);
        oval(c, 3, -11, 2, 1.2, flash ? sea.beacon : beast.crest);
        oval(c, 3, 11, 2, 1.2, flash ? beast.barb : beast.fin);
      }
      c.restore();
    }
  }

  function serpentHead(c, t, gape, hot) {
    const fire = hot ? beast.alarm : beast.iris;
    const skull = 'M-34 0Q-39-21-20-27Q-9-35 8-26L29-20Q46-17 48 0Q46 17 29 20L8 26Q-9 35-20 27Q-39 21-34 0Z';
    place(c, 4, 7);
    art(c, skull, sea.shadow, sea.edge, 9);
    c.restore();
    // Gill fans, backward swept horns and paired chin tendrils.
    for (const s of sides) {
      place(c, -10, 14 * s, .08 * s * sin(t * 3));
      c.scale(1, s);
      art(c, 'M10 0Q-13 24-54 28L-42 18L-57 17L-39 9L-53 5L-14-4Z', beast.fin, beast.abyss, line.bold);
      art(c, 'M-8 8L-54 28L-26 22M-16 6L-57 17M-13 3L-53 5', null, beast.barb, line.seam);
      art(c, 'M-7 6Q-29 18-40 18L-34 15L-45 15Z', beast.scale);
      c.restore();
      place(c, 26, 15 * s, s * (.07 * sin(t * 4) - .08));
      c.scale(1, s);
      art(c, 'M0-5C9 21-32 22-43 35Q-49 42-58 38C-38 40-52 24-18 19Q1 13-7 0Z', beast.crest, beast.abyss, line.seam);
      art(c, 'M-3 3Q1 15-22 21Q-37 24-42 31', null, beast.horn, line.seam);
      c.restore();
    }
    art(c, skull, enamel(c, 30, beast.side, beast.scale, beast.hide, beast.abyss), beast.abyss, line.bold);
    // The open bite is stretched from its hinge, keeping the eyes in place.
    place(c, 11, 0);
    c.scale(.98 + .57 * gape, 1 + .33 * gape);
    art(c, 'M-2-20Q22-26 35-14Q43 0 35 14Q22 26-2 20Q9 0-2-20Z', beast.maw, beast.abyss, line.bold);
    art(c, 'M6-15Q38-22 37 0Q38 22 6 15Q31 9 27 0Q31-9 6-15Z', beast.tongue);
    art(c, 'M20-8Q34-4 31 0Q34 4 20 8L15 3L24 0L15-3Z', rescue.vermilion);
    for (const s of sides) {
      place(c, 0, 0);
      c.scale(1, s);
      art(c, 'M0 17L5 8L8 18L13 12L14 20L19 13L20 20L26 11L26 18L34 7L32 15Q20 24 0 20Z', cream, beast.abyss, line.fine);
      art(c, 'M34 12L29 4L37 6L33 0H38Z', foam, beast.abyss, line.fine);
      art(c, 'M7 20Q16 22 26 19', null, beast.crest, line.seam);
      c.restore();
    }
    c.restore();
    place(c, 0, 0);
    c.scale(1 - .33 * gape, 1);
    art(c, 'M-9-17Q8-22 22-15L33-11Q41 0 33 11L22 15Q8 22-9 17Z', beast.scale, beast.abyss, line.key);
    for (const s of sides) {
      place(c, 0, 0);
      c.scale(1, s);
      art(c, 'M19 14Q29 11 29 5Q32 13 24 20L25 15L18 19Z', foam, beast.abyss, line.fine);
      art(c, 'M14 4L29 3L34 7Q26 3 20 8Z', beast.crest);
      art(c, 'M26 6Q32 4 32 8L24 10Z', beast.abyss);
      art(c, 'M4 0L13 4L21 0L13 1Z', beast.side);
      c.restore();
    }
    c.restore();
    for (const s of sides) {
      place(c, 0, 0);
      c.scale(1, s);
      art(c, 'M-9 20Q-23 35-54 36Q-34 31-23 12Z', enamel(c, 37, beast.crest, beast.side, beast.horn), beast.abyss, line.key);
      art(c, 'M-15 22Q-26 31-50 35M-27 24L-24 28M-35 29L-33 31', null, cream, line.fine);
      art(c, 'M-1 21L-28 27L-23 19L-36 18L-26 12L-39 8L-8 5Z', beast.side, beast.abyss, line.seam);
      art(c, 'M-10 20L-26 26L-20 19M-12 15L-33 18M-16 10L-34 8', null, beast.crest, line.seam);
      art(c, 'M-17 22Q-4 5 17 13L20 17Q-5 35-17 22Z', beast.abyss);
      glow(c, 4, 18, 18 + sin(t * 5), fire);
      // Slit-pupil eyes under the swept brow, with a hard white catchlight.
      art(c, 'M-8 21Q2 10 15 14Q8 27-8 21Z', fire, beast.pupil, line.seam);
      art(c, 'M-5 21Q1 17 13 15Q6 24-5 21Z', beast.hot);
      art(c, 'M6 14Q11 19 4 23Q1 19 6 14Z', beast.pupil);
      oval(c, 8, 16, 1.8, 1.25, foam);
      art(c, 'M18 13Q6 12-13 21L-8 15L-25 15L-11 7L-20 2Q6 1 18 13Z', beast.side, beast.abyss, line.seam);
      art(c, 'M15 12Q3 9-9 16L-6 12L-19 14Q0 3 15 12Z', beast.crest);
      art(c, 'M-13 12L-4 9L-6 11L6 10', null, beast.barb, line.fine);
      c.restore();
    }
    art(c, 'M18 0L-4-8L-37-4L-27 0L-37 4L-4 8Z', beast.hide, beast.abyss, line.seam);
    art(c, 'M16 0L-4-6L-33-4L-16-1L-3 3Z', beast.crest);
    art(c, 'M10 0L-6-4L-23-4L-7-2L-13 0Z', beast.horn);
    art(c, 'M-1 0L-10-3L-17 0L-10 3Z', fire, beast.abyss, line.fine);
  }

  function danger(c, snake, t, striking) {
    const r = snake.r, pulse = .5 + .5 * cos(t * 19);
    place(c, snake.tx, snake.ty);
    c.save();
    c.globalAlpha *= striking ? .26 : .14 + .13 * pulse;
    oval(c, 0, 0, r, r, beast.alarm, beast.alarm, 16);
    c.restore();
    arc(c, r, 0, tau, beast.rim, 9);
    arc(c, r, 0, tau, beast.alarm, 6);
    arc(c, r + 3, 0, tau, striking ? foam : cream, line.seam);
    if (striking) {
      const progress = 1 - Math.min(1, snake.timer / .3);
      arc(c, r * (.55 + progress * .62), 0, tau, foam, 6 - 5 * progress);
      for (let i = 0; i < 16; i++) {
        place(c, 0, 0, i * tau / 16);
        c.translate(r * (.6 + progress * .45 + .1 * sin(i * 8)), 0);
        c.scale(1 - .7 * progress, 1);
        art(c, 'M-16-10Q-1-4 19-9L9-3L32 1Q6 2-8 12L-2 4Z', foam);
        oval(c, 33 + 8 * sin(i), -6, 4, 2, sea.spray);
        c.restore();
      }
    } else {
      const remaining = Math.min(1, snake.timer / snake.warning);
      arc(c, r * remaining, 0, tau, rescue.redLamp, line.bold);
      arc(c, r - 7, -PI / 2, tau * remaining, beast.hot, line.bold);
      for (let i = 0; i < 8; i++) {
        place(c, 0, 0, i * tau / 8);
        c.translate(r + 5 + pulse * 4, 0);
        art(c, 'M4-8L-9 0L4 8Z', beast.alarm, cream, line.seam);
        c.restore();
      }
      art(c, 'M-18 0H-6M6 0H18M0-18V-6M0 6V18', null, beast.rim, 6);
      art(c, 'M-18 0H-6M6 0H18M0-18V-6M0 6V18', null, cream, line.key);
    }
    c.restore();
  }

  function snake(c, s, t) {
    const striking = s.phase === 'strike', warning = s.phase === 'warn';
    const hot = striking || warning;
    const gape = striking ? 1 : warning ? .8 * (1 - Math.min(1, s.timer)) : .11 + .08 * sin(4 * t);
    c.save();
    c.lineJoin = c.lineCap = 'round';
    if (s.phase === 'recover') c.globalAlpha *= .45;
    serpentBody(c, s.body, t, hot);
    if (striking) danger(c, s, t, true);
    // Articulate the skull from the neck, allowing the eyes to lead a turn
    // without disconnecting the jaws from the first moving sample.
    const head = s.body[0] || s, neck = s.body[1];
    const bearing = neck ? Math.atan2(head.y - neck.y, head.x - neck.x) : s.a;
    const yaw = Math.atan2(sin(s.a - bearing), cos(s.a - bearing));
    place(c, head.x, head.y, bearing + Math.max(-.65, Math.min(.65, yaw)));
    const lift = striking ? 1.32 + .13 * sin(PI * s.timer / .3) : 1;
    c.scale(lift, lift);
    serpentHead(c, t, gape, hot);
    c.restore();
    if (warning) danger(c, s, t, false);
    c.restore();
  }

  window.Actors = { wake, boat, person, base, snake };
})();
