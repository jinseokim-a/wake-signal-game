(function () {
  'use strict';

  const HULL = 15;
  const HZ = 60;
  const ROUND = 75;
  const LINK = 13;
  const RECHARGE = 4.5 * HZ;
  const tick = (seconds) => Math.max(0, Math.round(seconds * HZ) - 1) / HZ;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const event = (type, point, n = 1) => ({ type, x: point.x, y: point.y, n });
  const turn = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

  // Chart zero preserves the original run. The eastbound tutorial never moves.
  const charts = [
    [[1250,398],[1160,176],[842,265],[586,137],[221,211],
      [465,434],[187,530],[519,738],[742,822],[1185,719]],
    [[1220,540],[1240,244],[870,147],[548,315],[196,315],
      [355,465],[153,704],[610,705],[839,835],[1110,810]],
    [[1142,418],[1305,270],[952,168],[535,189],[248,156],
      [420,480],[181,585],[495,779],[786,712],[1088,582]],
  ];
  const maxLevel = 100;
  function mission(level) {
    if (!Number.isInteger(level) || level < 1 || level > maxLevel) throw new RangeError('Invalid level');
    const progress = (level - 1) / (maxLevel - 1);
    // Quantize durations once, before the fixed 60 Hz clock starts.
    const duration = (start,end) => Math.round((start + (end-start)*progress)*HZ)/HZ;
    return {
      level, goal:level+2,
      seconds:45 + 4*(level-1),
      opening:duration(4,2.3), warning:duration(1,.75),
      // One fewer simulation tick between attacks at every level, even
      // after the third rescue. Rounding the interpolated timers alone ties levels.
      chase:(142-level)/HZ, recovery:duration(1.2,.75),
      radius:94+26*progress, speed:205+level,
      predictAfter:Math.max(0,3-Math.floor(level/10))
    };
  }

  function create(hard = false, route = 0, level = 0) {
    const rules = level ? mission(level) : null;
    if (rules) route = (level-1)%charts.length;
    const opening = rules?.opening ?? 6;
    // Framing headlands and five inner reefs leave an open cross through the dock.
    const islands = [
      [15, 15, 155], [443, -32, 110], [977, -20, 98], [1425, 15, 146],
      [1472, 365, 103], [1425, 664, 91], [1259, 976, 139], [868, 992, 92],
      [469, 956, 103], [15, 945, 147], [-32, 603, 97], [15, 330, 86],
      [400, 271, 89], [733, 155, 58], [1052, 299, 68],
      [348, 672, 80], [949, 704, 93],
    ].map(([x, y, r], i) => ({ x, y, r, seed: 37 + i * 113 }));
    const people = [[980,480], ...charts[route]].map(([x,y], id) => ({x,y,id}));
    const boat = {
      x: 800, y: 480, vx: 0, vy: 0, a: 0, hp: 3, cargo: 0,
      charge: 1, burst: 0, immune: opening,
    };
    const body = [{ x: 515, y: 566 }];
    for (let i = 1; i < 30; i++) {
      const a = -0.45 + 0.78 * Math.sin(i * 0.26);
      body.push({ x: body[i - 1].x - LINK * Math.cos(a), y: body[i - 1].y - LINK * Math.sin(a) });
    }
    return {
      w: 1440, h: 960, t: 0, left: rules?.seconds ?? ROUND, hard, level, rules,
      status: 'playing', score: 0, saved: 0, goal: rules?.goal ?? 6,
      bonuses: { dodge:0, time:0, clean:0 },
      dodges: 0, streak: 0, bestStreak: 0, pendingDodge: false,
      route, boat, base: { x: 720, y: 480, r: 75 }, islands, people,
      trail: [{ x: boat.x, y: boat.y, t: 0 }],
      snake: {
        x: body[0].x, y: body[0].y, a: -0.45, phase: 'hunt', timer: opening,
        tx: boat.x, ty: boat.y, r: rules?.radius ?? (hard ? 106 : 94), body,
      },
    };
  }

  function steer(boat, input, dt) {
    const length = Math.hypot(input.x, input.y);
    const boosting = boat.burst > 0;
    // Steering takes effect immediately; the bow swings around to meet it.
    const heading = length ? Math.atan2(input.y, input.x) : boat.a;
    boat.a = turn(boat.a + clamp(turn(heading - boat.a), -24 * dt, 24 * dt));
    const speed = boosting ? 450 : 195 * Math.min(1, length);
    const response = 1 - Math.exp(-(boosting ? 30 : 13) * dt);
    boat.vx += (speed * Math.cos(heading) - boat.vx) * response;
    boat.vy += (speed * Math.sin(heading) - boat.vy) * response;
    boat.x += boat.vx * dt;
    boat.y += boat.vy * dt;
  }

  function slide({ boat, islands, w, h }) {
    // The edge reefs are centered on or beyond the limits, so projecting
    // out of a reef after clipping to the map always leaves us in bounds.
    const x = clamp(boat.x, HULL, w - HULL);
    const y = clamp(boat.y, HULL, h - HULL);
    if (x !== boat.x) boat.vx = 0;
    if (y !== boat.y) boat.vy = 0;
    boat.x = x;
    boat.y = y;
    // Even at burst speed a step travels only 7.5 units, half a hull radius.
    // Remove inward velocity only, keeping steering along the shoreline.
    for (const island of islands) {
      const d = distance(boat, island);
      const r = island.r + HULL;
      if (d >= r) continue;
      const nx = d ? (boat.x - island.x) / d : 1;
      const ny = d ? (boat.y - island.y) / d : 0;
      boat.x = island.x + nx * r;
      boat.y = island.y + ny * r;
      const inward = Math.min(0, boat.vx * nx + boat.vy * ny);
      boat.vx -= inward * nx;
      boat.vy -= inward * ny;
    }
  }

  function engine(boat, boost, events) {
    boat.immune = tick(boat.immune);
    boat.burst = tick(boat.burst);
    boat.charge = Math.min(1, (Math.round(boat.charge * RECHARGE) + 1) / RECHARGE);
    if (boost && boat.charge === 1) {
      boat.burst = 0.4;
      boat.charge = 0;
      events.push(event('boost', boat));
    }
  }

  function followHead({ x, y, body }) {
    body[0].x = x;
    body[0].y = y;
    let tangent = 0;
    for (let i = 1; i < body.length; i++) {
      const prev = body[i - 1];
      const link = body[i];
      const a = Math.atan2(prev.y - link.y, prev.x - link.x);
      // Bound curvature so the tail sweeps wide rather than folding on a lunge.
      tangent = i === 1 ? a : tangent + clamp(turn(a - tangent), -0.28, 0.28);
      link.x = prev.x - LINK * Math.cos(tangent);
      link.y = prev.y - LINK * Math.sin(tangent);
    }
  }

  function pursue({ snake, t, trail, hard, rules }, dt) {
    const recovering = snake.phase === 'recover';
    const wake = trail[Math.max(0, trail.length - 1 - 36)];
    const aim = Math.atan2(wake.y - snake.y, wake.x - snake.x) + 0.75 * Math.sin(t * 3.2);
    const yaw = recovering ? 1.8 : clamp(turn(aim - snake.a) * 4, -2.6, 2.6);
    snake.a = turn(snake.a + yaw * dt);
    const travel = (recovering ? 145 : rules?.speed ?? (hard ? 232 : 198)) * dt;
    snake.x += travel * Math.cos(snake.a);
    snake.y += travel * Math.sin(snake.a);
  }

  // A wake has two uses. Early attacks punish stopping; later ones punish
  // a predictable heading. Only positions already recorded enter the fit.
  function markWake({trail, hard, rules, saved, w, h, islands}) {
    const last = trail.length - 1;
    const recent = trail[Math.max(0, last - 9)];
    if (saved < (rules?.predictAfter ?? (hard ? 0 : 3)) || last < 30) return recent;
    const end = trail[last];
    const start = trail[last - 30];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const span = Math.hypot(dx, dy);
    // A turn inside this half-second window spoils the lead. Cap the
    // projection so even a boat in mid-burst cannot throw it off the map.
    const scale = Math.min(1.36, 134 / Math.max(span, 1));
    const mark = {
      x: clamp(end.x + dx * scale, HULL, w - HULL),
      y: clamp(end.y + dy * scale, HULL, h - HULL),
    };
    return islands.some(i => distance(i, mark) < i.r + HULL) ? recent : mark;
  }

  function strike(state, events) {
    const {snake, boat} = state;
    const gap = distance(boat,snake) - snake.r;
    events.push(event('strike',snake));
    if (boat.immune === 0 && gap <= 0) {
      boat.hp--;
      boat.immune = 1.5;
      events.push(event('hit',boat));
    }
    // Reward a changed collision course, not sailing safely past an old wake.
    if (snake.onCourse && snake.evading && gap > 0 && gap <= 32) {
      state.dodges++;
      state.streak++;
      state.bestStreak = Math.max(state.streak,state.bestStreak);
      state.pendingDodge = true;
      events.push(event('dodge',boat,state.streak));
    } else {
      state.streak = 0;
    }
  }

  function predator(state, {input, dt}, events) {
    const { snake, boat, hard, rules } = state;
    snake.timer = tick(snake.timer);
    switch (snake.phase) {
      case 'hunt': {
        pursue(state, dt);
        if (snake.timer > 0) break;
        const target = markWake(state);
        snake.tx = target.x;
        snake.ty = target.y;
        snake.phase = 'warn';
        snake.timer = rules?.warning ?? (hard ? 0.8 : 1);
        snake.warning = snake.timer;
        snake.onCourse = Math.hypot(boat.x + boat.vx * snake.timer - target.x,
          boat.y + boat.vy * snake.timer - target.y) <= snake.r;
        snake.lockX = input.x;
        snake.lockY = input.y;
        snake.evading = false;
        events.push(event('warn', target));
        break;
      }
      case 'warn': {
        if (events.some(e => e.type === 'boost') || Math.hypot(input.x-snake.lockX,input.y-snake.lockY) > 0.2)
          snake.evading = true;
        const dx = snake.tx - snake.x;
        const dy = snake.ty - snake.y;
        if (dx || dy) snake.a = Math.atan2(dy, dx);
        // Converge on the marked point on the exact strike tick.
        const fraction = dt / (snake.timer + dt);
        snake.x += dx * fraction;
        snake.y += dy * fraction;
        if (snake.timer > 0) break;
        snake.phase = 'strike';
        snake.timer = 0.3;
        strike(state,events);
        break;
      }
      case 'strike':
        if (snake.timer === 0) {
          snake.phase = 'recover';
          snake.timer = rules?.recovery ?? (hard ? 0.9 : 1.3);
        }
        break;
      case 'recover':
        pursue(state, dt);
        if (snake.timer === 0) {
          snake.phase = 'hunt';
          if (rules) {
            snake.timer = rules.chase - (state.saved >= 3 ? 9/HZ : 0);
          } else {
            snake.timer = state.saved >= 3 ? (hard ? 0.8 : 1) : (hard ? 1.6 : 2.7);
          }
        }
        break;
      default:
        throw new RangeError(`Unknown snake phase: ${snake.phase}`);
    }
    followHead(snake);
  }

  function rescue(state, events) {
    const { boat, base, people } = state;
    for (let i = people.length - 1; i >= 0 && boat.cargo < 3; i--) {
      if (distance(boat, people[i]) > 44) continue;
      events.push(event('pickup', people[i]));
      people.splice(i, 1);
      boat.cargo++;
    }
    if (boat.cargo && distance(boat, base) <= base.r + HULL) {
      state.saved += boat.cargo;
      state.score += 100 * boat.cargo + 50 * (boat.cargo - 1);
      const bonus = state.pendingDodge ? 20 : 0;
      state.score += bonus;
      state.bonuses.dodge += bonus;
      state.pendingDodge = false;
      events.push({...event('deliver', base, boat.cargo), bonus});
      boat.cargo = 0;
      if (state.level && state.saved < state.goal) reinforce(state);
    }
  }

  // Keep some choice of destination late in a long mission. Only add an SOS
  // at the station handoff, never under the player or on an occupied spot.
  function reinforce(state) {
    const {people,goal,saved,level} = state;
    const limit = Math.min(11,goal-saved+4);
    const slots = charts.flat();
    const start = (level*7+saved*13)%slots.length;
    let id = saved+people.length;
    for (let i=0; i<slots.length && people.length<limit; i++) {
      const [x,y] = slots[(start+i)%slots.length];
      if (people.some(p => distance(p,{x,y})<100)) continue;
      people.push({x,y,id:id++});
    }
  }

  function step(state, input, dt) {
    const events = [];
    if (state.status !== 'playing') return events;
    // The caller supplies one 60 Hz tick. Keep clocks on the tick grid so
    // whole-second bonuses and the final playable frame don't drift.
    state.t = (Math.round(state.t * HZ) + 1) / HZ;
    state.left = tick(state.left);
    const { boat, trail } = state;
    engine(boat, input.boost, events);
    steer(boat, input, dt);
    slide(state);
    trail.push({ x: boat.x, y: boat.y, t: state.t });
    if (trail.length > 3 * HZ + 1) trail.shift();
    rescue(state, events);
    if (state.saved >= state.goal) {
      state.status = 'won';
      state.bonuses.time = Math.floor(state.left) * 10;
      state.bonuses.clean = boat.hp === 3 ? 50 : 0;
      state.score += state.bonuses.time + state.bonuses.clean;
      events.push(event('win', boat));
      return events;
    }
    predator(state, {input, dt}, events);
    if (boat.hp === 0 || state.left === 0) {
      state.status = 'lost';
      events.push(event('loss', boat));
    }
    return events;
  }

  window.Rescue = { create, step, mission, maxLevel, chartCount: charts.length };
})();
