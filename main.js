// allow: SIZE_OK — the single classic-script entry point owns the screen lifecycle.
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const canvas = $('#sea'), c = canvas.getContext('2d', { alpha:false });
  const { sin, cos, PI, min, max, hypot } = Math;
  const clamp = (n, low, high) => min(high, max(low, n));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const words = [...document.querySelectorAll('[data-en]')].map(el => [el, el.textContent]);
  const held = new Set();
  let drag, burst = false, mode = 'title', game = Rescue.create();
  let nextRoute = 0;
  let width, height, dpr, scene, map, portrait, time = 0;
  let fx = [], shake = 0, flash = 0, messageUntil = 0;
  let predictionUntil = 0, dodgeAt = -2;
  let last = 0, pending = 0, manual = 0, noticeTimer;

  function setting(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(`wake.${key}`);
      localStorage.setItem(`wake.${key}`, String(value));
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      return null;
    }
  }
  let en = setting('lang') === 'en', sound = setting('sound') !== 'off';
  // Older runs mixed both modes. Keep that record intact, outside the new tables.
  const legacy = max(0,Number(setting('best')) || 0);
  const records = {
    normal:max(0,Number(setting('best.normal')) || 0),
    challenge:max(0,Number(setting('best.challenge')) || 0)
  };
  const levelKey = () => game.hard ? 'challenge' : 'normal';
  const levelName = () => game.level ? `Lv.${game.level}` : game.hard ? say('도전','Challenge') : say('일반','Normal');
  // Only consecutive completed missions unlock a route. Each value is a
  // winning score, never a partial run or a classic high score.
  const clears = [];
  for (const value of (setting('levels') || '').split(',').slice(0,Rescue.maxLevel)) {
    const score = Number(value);
    if (!Number.isSafeInteger(score) || score <= 0) break;
    clears.push(score);
  }
  const frontier = () => min(clears.length+1,Rescue.maxLevel);
  const bestScore = () => game.level ? clears[game.level-1] || 0 : records[levelKey()];
  let unsaved = false;
  function saveResult() {
    if (game.level) {
      if (game.status !== 'won' || game.score<=bestScore()) return;
      clears[game.level-1] = game.score;
      const data = clears.join(',');
      setting('levels',data);
      unsaved = setting('levels') !== data;
    } else if (game.score>bestScore()) {
      const key = levelKey();
      records[key] = game.score;
      setting(`best.${key}`,game.score);
    }
  }
  const say = (ko, english) => en ? english : ko;
  const clockText = seconds => `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
  const durationText = seconds => seconds<60 ? say(`${seconds}초`,`${seconds}s`) : clockText(seconds);
  const put = (node, text) => {
    const label = String(text);
    if (node.textContent !== label) node.textContent = label;
  };
  function label(selector, text) {
    const button = $(selector);
    button.title = text;
    button.setAttribute('aria-label', text);
  }
  function notice(text) {
    put($('#notice'), text);
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => put($('#notice'), ''), 1350);
  }

  // Compose in a stable poster space, independent of screen pixel density.
  function resize() {
    width = innerWidth;
    height = innerHeight;
    portrait = width <= height;
    dpr = min(2, devicePixelRatio, Math.sqrt(3600000 / (width * height)));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const zoom = portrait ? max(width / 580, height / 1130) : max(height / 790, width / 1660);
    const w = width / zoom, h = height / zoom;
    const shores = portrait
      ? [[-.06,.03,121],[.97,.03,69],[1.06,.34,77],[-.08,.54,66],
        [.05,.98,113],[1.02,.93,95],[.08,.39,24]]
      : [[.01,.01,143],[.13,-.02,58],[-.03,.49,89],[.02,.98,157],[.154,.976,43],
        [.56,-.07,105],[.66,.04,32],[.985,.035,142],[1.02,.4,62],[1,.99,134],[.89,.99,44]];
    scene = { w, h, zoom, islands:shores.map(([x,y,r], i) => ({ x:x*w, y:y*h, r, seed:71+i*369 })) };
    drag = null;
    render();
  }
  const gullShadow = new Path2D('M-13 -4Q-8 -9 0 1Q10 -9 15 -5Q6 -4 0 5Q-6 -4 -13 -4');
  function gull(x, y, beat) {
    c.save();
    c.translate(x,y);
    c.rotate(-.35 + .23 * sin(beat * .25));
    const lift = 9 * sin(beat);
    c.beginPath();
    c.moveTo(-17,-5 + lift);
    c.quadraticCurveTo(-7,-8,0,0);
    c.quadraticCurveTo(7,-9,17,-6 + lift);
    c.quadraticCurveTo(8,-5,0,5);
    c.quadraticCurveTo(-10,-5,-17,-5 + lift);
    c.fillStyle = '#00273b66';
    c.translate(4,18);
    c.fill(gullShadow);
    c.translate(-4,-18);
    c.fillStyle = '#fffce5';
    c.fill();
    c.restore();
  }
  function poster(t) {
    const {w,h,zoom} = scene;
    c.scale(zoom,zoom);
    Sea.draw(c,scene,t);
    const size = portrait ? min(w / 202, h / 390) : min(w / 340, h / 192);
    const x = w * (portrait ? .55 : .724) + size * 3 * sin(t * .7);
    const y = h * (portrait ? .49 : .445) + size * 2 * cos(t * .9);
    c.save();
    c.translate(x,y);
    c.scale(size,size);
    const trail = [];
    for (let i = 100; i >= 0; i--) {
      const u = i / 100;
      trail.push({ x:-255*u, y:165*u + 106*u*u - 228*u*u*u + 9*u*sin(t + 9*u) });
    }
    Actors.wake(c,trail,t,false);
    // Split the wash into two swept, broken crests behind the propellers.
    for (const side of [-1,1]) {
      c.save();
      c.rotate(-.6);
      c.scale(1,side);
      c.fillStyle = '#f2fffe';
      c.beginPath();
      c.moveTo(-9,20);
      c.bezierCurveTo(-34,21,-49,35,-83,29);
      c.quadraticCurveTo(-68,30,-59,26);
      c.lineTo(-68,25);
      c.quadraticCurveTo(-42,27,-9,20);
      c.fill();
      for (let i=0; i<28; i++) {
        const f = (t*.87+i*.213)%1;
        c.globalAlpha = 1-f;
        c.beginPath();
        c.ellipse(-15-91*f,20+f*(16+10*sin(13*i+side)),1+i%4,.6+i%2,-.18,0,2*PI);
        c.fill();
      }
      c.restore();
    }
    c.save();
    c.translate(portrait ? -41 : -24, portrait ? 53 : 56);
    c.scale(.74,.74);
    const body = [{x:0,y:0}];
    for (let i=1; i<31; i++) {
      const p = body[i-1];
      const angle = .53 - .92*sin(i*.29 - .45 + .21*sin(t*1.4)) + .2*sin(t*1.7 - i*.42);
      body.push({x:p.x+13*cos(angle),y:p.y+13*sin(angle)});
    }
    Actors.snake(c,{x:0,y:0,a:-2.24+.17*cos(t),body,phase:'hunt',timer:6,r:90,tx:0,ty:0},t);
    c.restore();
    c.save();
    c.scale(.47,.47);
    Actors.person(c,{x:portrait ? 111 : 126,y:portrait ? -102 : -88,id:0},t);
    c.restore();
    Actors.boat(c,{x:0,y:0,a:-.6+.05*sin(t),vx:195,vy:0,burst:0,cargo:1,immune:0},t);
    c.restore();
    const drift = (t*28) % (w+260);
    for (let i=0; i<3; i++) {
      const px = (w*.68+drift)%(w+260)-95-i*41;
      gull(px, h*(portrait?.339:.154)+i*i*11+14*sin(t*.8+i),t*4+i);
    }
  }

  function target() {
    const {boat, base, people} = game;
    if (boat.cargo) return base;
    const dist = p => hypot(p.x-boat.x,p.y-boat.y);
    return people.reduce((a,b) => dist(a)<dist(b) ? a : b);
  }
  function caption(text, x, y, color = '#fff8d7') {
    c.font = '900 17px system-ui, sans-serif';
    c.textAlign = 'center';
    c.lineJoin = 'round';
    c.lineWidth = 5;
    c.strokeStyle = '#04263d';
    c.strokeText(text,x,y);
    c.fillStyle = color;
    c.fillText(text,x,y);
  }
  // Distance to the locked circle along a finite route, not an infinite ray.
  function crossesWarning(dx,dy) {
    const {boat,snake} = game;
    const x = snake.tx-boat.x, y = snake.ty-boat.y;
    const along = clamp((x*dx+y*dy)/(dx*dx+dy*dy || 1),0,1);
    return hypot(x-dx*along,y-dy*along) <= snake.r;
  }
  function guide(dest) {
    const {boat, base, t, snake} = game;
    const dx = dest.x-boat.x, dy = dest.y-boat.y;
    const home = dest === base;
    const color = home ? '#79ffdd' : '#ffdc38';
    caption(say('기지','BASE'),base.x,base.y+66,'#afffe7');
    if (!home) caption('SOS',dest.x,dest.y-37+2*sin(t*4),color);
    if (hypot(dx,dy) < 67 || (snake.phase === 'warn' && crossesWarning(dx,dy))) return;
    c.save();
    c.translate(boat.x,boat.y);
    c.rotate(Math.atan2(dy,dx));
    c.translate(45+4*sin(6*t),0);
    c.beginPath();
    c.moveTo(-3,-10);
    c.lineTo(14,0);
    c.lineTo(-3,10);
    c.lineTo(1,0);
    c.closePath();
    c.lineWidth = 4;
    c.strokeStyle = '#04263d';
    c.stroke();
    c.fillStyle = color;
    c.fill();
    c.restore();
  }
  function ripple(effect) {
    const {type,x,y,n,at} = effect;
    const age = game.t-at, life = 1-age;
    const color = {boost:'#89faff',strike:'#ffcf8e',hit:'#ff644a',pickup:'#ffdc38',deliver:'#83ffbe',dodge:'#ffe36a'}[type];
    c.save();
    c.translate(x,y);
    c.globalAlpha = life;
    c.strokeStyle = color;
    c.lineWidth = life*6;
    c.beginPath();
    c.arc(0,0,18+(1-life**3)*(type==='strike'?115:62),0,2*PI);
    c.stroke();
    for (let i=0; i<22; i++) {
      const d = 16+age*(73+i%7*19);
      c.fillStyle = i%3 ? color : '#fffcec';
      c.save();
      c.translate(d*cos(i*2.4), d*sin(i*2.4)+45*age*age);
      c.rotate(i+age*5);
      c.fillRect(-3,-2,9*life,5*life);
      c.restore();
    }
    const text = {pickup:say('+1 승선','+1 aboard'),deliver:`+${150*n-50+(effect.bonus || 0)}`,hit:say('피격!','Hit!')}[type];
    c.globalAlpha = min(1,life*3);
    c.scale(1.35,1.35);
    if (text) caption(text,0,-28-40*age,color);
    c.restore();
  }
  function placeHud(view, dest) {
    const {boat,snake,people} = game;
    const {clock,cue} = hud;
    const {x,y,z} = view;
    const protectedAreas = [];
    function protect(p,r,weight) {
      const px = x+p.x*z, py = y+p.y*z;
      if (px+r>=0 && px-r<=width && py+r>=0 && py-r<=height)
        protectedAreas.push({px,py,r,weight});
    }
    protect(boat,65*z,100);
    protect(dest,44*z,40);
    if (snake.phase === 'warn' || snake.phase === 'strike')
      protect({x:snake.tx,y:snake.ty},snake.r*z+6,30);
    for (const p of people) if (p !== dest) protect(p,25*z,5);
    if (drag) protectedAreas.push({px:drag.x,py:drag.y,r:49,weight:10});
    function cost(mx,my,box) {
      let total = 0;
      for (const {px,py,r,weight} of protectedAreas) {
        const dx = max(0,Math.abs(px-mx)-box.w/2);
        const dy = max(0,Math.abs(py-my)-box.h/2);
        if (dx*dx+dy*dy < r*r) total += weight;
      }
      return total;
    }
    // Use untransformed layout bounds so moving the hint never feeds back
    // into the next frame's measurements.
    const clockBox = {w:clock.offsetWidth,h:clock.offsetHeight};
    const clockY = clock.offsetTop+clockBox.h/2;
    const left = hud.mission.offsetLeft+hud.mission.offsetWidth+clockBox.w/2+10;
    const right = hud.ship.offsetLeft-clockBox.w/2-10;
    const center = clock.offsetLeft;
    let clockX = center;
    if (left <= right) {
      clockX = clamp(center,left,right);
      for (const x of [center-clockBox.w,center+clockBox.w,left,right]) {
        if (x<left || x>right) continue;
        if (cost(x,clockY,clockBox)<cost(clockX,clockY,clockBox)) clockX=x;
      }
    }
    const cueBox = {w:cue.offsetWidth,h:cue.offsetHeight};
    if (cueBox.h) {
      const bottom = cue.offsetTop+cueBox.h/2;
      const top = clockY+clockBox.h/2+cueBox.h/2+(width<=420?36:12);
      let cueY = bottom;
      for (const y of [top,bottom-cueBox.h-16,top+cueBox.h+16]) {
        if (y>=top && y<=bottom && cost(width/2,y,cueBox)<cost(width/2,cueY,cueBox)) cueY=y;
      }
      cue.style.transform = `translate(-50%,${cueY-bottom}px)`;
    }
    clock.style.transform = `translateX(calc(-50% + ${clockX-center}px))`;
  }
  function ocean() {
    const {boat,base,people,snake,trail,t,w,h} = game;
    // Extend the drawn ocean beyond the buoy line so edge rescues never hide
    // behind the controls. Only the camera moves, not the simulation.
    const z = max(width/(w+160),height/(h+240),min(width/1070,height/700),.78);
    const cx = clamp(boat.x+boat.vx*.16, width/2/z-80, w+80-width/2/z);
    const cy = clamp(boat.y+boat.vy*.16, height/2/z-120, h+120-height/2/z);
    const originX = width/2+shake*sin(t*165), originY = height/2+shake*cos(t*197);
    const view = {x:originX-cx*z,y:originY-cy*z,z};
    const dest = target();
    if (mode === 'playing') placeHud(view,dest);
    c.save();
    c.translate(originX,originY);
    c.scale(z,z);
    c.translate(-cx,-cy);
    c.save();
    c.translate(-100,-140);
    Sea.draw(c,map,t);
    c.restore();
    c.save();
    c.fillStyle = '#0017306b';
    c.beginPath();
    c.rect(-100,-140,w+200,h+280);
    c.rect(0,0,w,h);
    c.fill('evenodd');
    c.setLineDash([10,14]);
    c.lineWidth = 3;
    c.strokeStyle = '#fff3cfa6';
    c.strokeRect(0,0,w,h);
    c.restore();
    c.save();
    c.clip(map.water,'evenodd');
    Actors.wake(c,trail,t,boat.burst>0,dodgeAt);
    Actors.snake(c,snake,t);
    c.restore();
    Actors.base(c,base,t);
    for (const p of people) Actors.person(c,p,t);
    Actors.boat(c,boat,t);
    guide(dest);
    fx.forEach(ripple);
    c.restore();
    if (flash) {
      c.fillStyle = `rgba(255,44,27,${flash})`;
      c.fillRect(0,0,width,height);
    }
    if (drag) {
      c.save();
      if (hypot(view.x+boat.x*z-drag.x,view.y+boat.y*z-drag.y) < 48+34*z)
        c.globalAlpha = .24;
      c.strokeStyle = '#ffffe6aa';
      c.fillStyle = '#05263866';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(drag.x,drag.y,42,0,PI*2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(drag.x+drag.dx*34,drag.y+drag.dy*34,14,0,PI*2);
      c.fillStyle = '#ffce45dd';
      c.fill();
      c.restore();
    }
  }
  function render() {
    c.setTransform(dpr,0,0,dpr,0,0);
    if (mode === 'title' || mode === 'chart') poster(reduce.matches ? 0 : time);
    else ocean();
  }

  const hud = {
    mission:$('#mission'),ship:$('#ship'),
    saved:$('#saved'), score:$('#points'), cargo:$('#cargo'), hearts:[...$('#health').children],
    clock:$('#time'), seconds:$('#time b'), boost:$('#boost'), cue:$('#cue')
  };
  function updateHud() {
    const {boat,left,saved,goal,score,snake,t} = game;
    const seconds = Math.ceil(left);
    put($('#level'),levelName());
    hud.clock.classList.toggle('hard',game.hard);
    put(hud.saved,`${saved}/${goal}`);
    put(hud.score,score);
    put(hud.cargo,`${boat.cargo}/3`);
    hud.hearts.forEach((heart,i) => heart.classList.toggle('lost',i>=boat.hp));
    put(hud.seconds,clockText(seconds));
    hud.clock.classList.toggle('urgent',seconds<=10);
    hud.boost.style.setProperty('--power',`${boat.charge*100}%`);
    hud.boost.setAttribute('aria-disabled',String(boat.charge<1));
    const danger = snake.phase === 'warn';
    hud.cue.classList.toggle('alert',danger);
    const perfect = !danger && t-dodgeAt < 1.25;
    hud.cue.classList.toggle('perfect',perfect);
    hud.score.classList.toggle('pending',game.pendingDodge);
    let text = '';
    if (danger) {
      if (hypot(boat.x-snake.tx,boat.y-snake.ty) <= snake.r)
        text = say('붉은 원 밖으로!','Get out of the red circle!');
      else if (crossesWarning(boat.vx*snake.timer,boat.vy*snake.timer))
        text = say('앞길 조준! 옆으로 꺾으세요','Path locked! Turn sideways!');
      else text = say('안전 거리 유지!','Stay clear of the circle!');
    }
    else if (perfect) {
      const chain = game.streak > 1 ? ` ×${game.streak}` : '';
      text = say(`완벽 회피${chain}!`,`PERFECT DODGE${chain}!`);
      if (game.pendingDodge) text += say('  귀항 시 +20','  Bank +20 at base');
    }
    else if (t < messageUntil) text = say('피격! 다음엔 경고가 뜨면 꺾으세요','Hit! Turn when the warning appears');
    else if (!boat.cargo && saved < goal && t < predictionUntil)
      text = say('이제 앞길을 노려요! 꺾거나 가속하세요','It predicts your route! Turn or boost');
    else if (boat.cargo === 3) text = say('정원 가득! 기지로 돌아가세요','Full boat! Return to base');
    else if (boat.cargo && !saved) text = say('기지에 돌아가면 구조 완료 · 최대 3명','Return to base to rescue · Up to 3 aboard');
    else if (boat.cargo) text = say('기지로 귀환하거나 더 태우세요','Return to base or pick up more');
    else if (!saved && game.rules?.predictAfter===0) text = say('첫 공격부터 앞길을 노려요!','It aims ahead from the start!');
    else if (!saved && game.hard) text = say('첫 공격부터 앞길을 노려요 · 경고 0.8초','Predictive from the start · 0.8s warning');
    else if (!saved) text = say('노란 화살표를 따라 표류자에게 접근하세요','Follow the yellow arrow to the swimmer');
    put(hud.cue,text);
  }
  let sector = 0;
  function showLevels() {
    sector = Math.floor((frontier()-1)/10);
    screen('chart');
    $('#missions [aria-current]')?.focus();
  }
  function drawLevels() {
    const start = sector*10+1;
    put($('#range'),`Lv. ${start} – ${start+9}`);
    put($('#clear-count'),say(`${clears.length}/100 완료`,`${clears.length}/100 cleared`));
    label('#prev',say('이전 10단계','Previous 10 levels'));
    label('#next',say('다음 10단계','Next 10 levels'));
    $('#prev').disabled = sector===0;
    $('#next').disabled = start+9===Rescue.maxLevel;
    const buttons = [];
    for (let n=start; n<start+10; n++) {
      const {goal,seconds} = Rescue.mission(n);
      const btn = document.createElement('button');
      btn.dataset.level = n;
      btn.disabled = n>frontier();
      if (n===frontier()) btn.setAttribute('aria-current','step');
      const done = n<=clears.length;
      btn.classList.toggle('cleared',done);
      const count = say(`${goal}명`,`${goal} SOS`);
      const details = durationText(seconds);
      const state = done ? say(`최고 ${clears[n-1]}점`,`Best ${clears[n-1]}`) :
        btn.disabled ? say('잠김','Locked') : say('출항','Set sail');
      btn.title = `Lv.${n} · ${count} · ${details} · ${state}`;
      btn.setAttribute('aria-label',btn.title);
      const line = document.createElement('span');
      line.textContent = count;
      btn.append(`${done?'✓ ':''}${n}`,line);
      btn.onclick = () => sail(false,n);
      buttons.push(btn);
    }
    $('#missions').replaceChildren(...buttons);
    put($('#map-tip'),clears.length===Rescue.maxLevel
      ? say('전 항로 완료! 기록에 다시 도전하세요','All routes clear! Beat your best.')
      : say(`Lv.${frontier()}까지 개방 · 앞 단계를 완료하면 다음 항로가 열려요`,
        `Open through Lv.${frontier()} · Clear a level to unlock the next`));
  }
  function panel() {
    const paused = mode === 'paused', won = mode === 'won';
    const result = won ? say('구조 성공!','Mission complete!') :
      game.boat.hp ? say('시간 초과','Time’s up') : say('구조정 파손','Boat wrecked');
    const final = won && game.level===Rescue.maxLevel;
    const heading = final ? say('100레벨 정복!','All 100 levels clear!') :
      won && game.level ? say(`Lv.${game.level} 구조 성공!`,`Lv.${game.level} clear!`) : result;
    put($('#heading'),paused ? say('일시정지','Paused') : heading);
    const count = game.level ? `${game.saved}/${game.goal}` : game.saved;
    const score = say(`${count}명 구조  ·  ${game.score}점`,`${count} rescued  ·  ${game.score} pts`);
    put($('#details'),score);
    const {dodge,clean,time} = game.bonuses;
    put($('#rescues'),game.score-dodge-clean-time);
    put($('#secondsBonus'),`+${time}`);
    put($('#dodgeBonus'),`+${dodge}`);
    put($('#cleanBonus'),`+${clean}`);
    put($('#chain'),game.dodges ? say(`완벽 회피 ${game.dodges}회 · 최고 ${game.bestStreak}연속`,
      `Perfect dodges: ${game.dodges} · Best streak: ${game.bestStreak}`) : '');
    const tactics = game.hard
      ? say('첫 공격부터 진로 예측 · 0.8초 안에 선회하세요','Predictive from the start · Turn within 0.8s')
      : say('3명 구조 후에는 앞길을 노려요 · 경고 때 선회하세요','After 3 rescues it aims ahead · Turn on warning');
    const best = bestScore();
    const record = say(`${levelName()} 최고 ${best}점`, `${levelName()} best ${best} pts`);
    if (game.level) {
      const next = Rescue.mission(min(Rescue.maxLevel,game.level+1));
      const {predictAfter} = game.rules;
      let hint = say(`${predictAfter}명 구조 후 진로 예측`, `Predictive after ${predictAfter} rescues`);
      if (predictAfter>=game.goal)
        hint = say('3명을 태워 기지로 돌아오세요','Bring 3 survivors back to base');
      else if (game.saved>=predictAfter)
        hint = say('진로 예측 중 · 경고가 뜨면 옆으로 꺾으세요','Predictive strikes · Turn on warning');
      const nextGoal = say(`다음 목표 ${next.goal}명`, `Next: ${next.goal} SOS`) + ` · ${durationText(next.seconds)}`;
      const info = won ? (final ? say('모든 항로 완료','All routes complete') : nextGoal) : hint;
      const stats = best ? record : levelName();
      const saveTip = say('저장 불가 · 현재 창에서만 유지','Session only · Storage unavailable');
      put($('#advice'),`${unsaved ? saveTip : stats}\n${info}`);
      const again = final ? say('항로 보기','View levels') : won
        ? say(`Lv.${next.level} 출항`,`Play Lv.${next.level}`) : say('재도전','Retry');
      put($('#again span'),paused ? say('계속하기','Resume') : again);
      put($('#alternate'),won ? say('다시 플레이','Replay') : say('레벨 선택','Levels'));
      return;
    }
    put($('#advice'),paused ? tactics : record + (won ? '' : `\n${tactics}`));
    put($('#again span'),paused ? say('계속하기','Resume') : say('한 판 더','Play again'));
    put($('#alternate'),game.hard ? say('일반 모드','Normal mode') : say('도전 모드','Challenge mode'));
  }
  function translate() {
    document.documentElement.lang = en ? 'en' : 'ko';
    document.title = say('WAKE SIGNAL | 항적 구조대','WAKE SIGNAL | Wake Rescue Patrol');
    for (const [el,ko] of words) put(el,say(ko,el.dataset.en));
    put($('#language span'),say('EN','한국어'));
    label('#language',say('English','한국어'));
    label('#sound',sound ? say('음소거 (M)','Mute (M)') : say('소리 켜기 (M)','Unmute (M)'));
    $('#sound use').setAttribute('href',sound?'#volume':'#quiet');
    label('#pause',say('일시정지 (P)','Pause (P)'));
    label('#boost',say('순간 가속 (Space)','Boost (Space)'));
    label('#full',document.fullscreenElement ? say('전체 화면 종료 (F)','Exit fullscreen (F)') : say('전체 화면 (F)','Fullscreen (F)'));
    $('#full use').setAttribute('href',document.fullscreenElement?'#contract':'#expand');
    put($('#record'),records.normal);
    put($('#hardRecord'),records.challenge);
    $('#best').title = legacy ? say(`이전 통합 최고 ${legacy}점`,`Previous combined best: ${legacy}`) : '';
    const {goal,seconds} = Rescue.mission(frontier());
    put($('#progress'),`${clears.length}/100`);
    const minutes = Math.floor(seconds/60);
    const limit = (minutes ? `${minutes}분 ` : '') + `${seconds%60}초`;
    put($('#brief'),say(`${limit} 안에 ${goal}명을 기지로 데려오세요!`,
      `Bring ${goal} survivors to base in ${durationText(seconds)}!`));
    put($('#start span'),`Lv.${frontier()} ${say('출항','Set sail')}`);
    if (mode === 'chart') drawLevels();
    else if (mode === 'playing') updateHud();
    else if (mode !== 'title') panel();
  }
  function clearInput() {
    held.clear();
    drag = null;
    burst = false;
  }
  function screen(next) {
    clearInput();
    mode = next;
    last = pending = 0;
    document.body.dataset.mode = mode;
    put($('#notice'),'');
    document.activeElement?.blur();
    translate();
    render();
  }
  function sail(hard,level=0) {
    if (!Number.isInteger(level) || level<0 || level>frontier()) return;
    game = Rescue.create(hard,nextRoute,level);
    if (!level) nextRoute = (nextRoute+1) % Rescue.chartCount;
    const water = new Path2D();
    water.rect(-100,-140,game.w+200,game.h+280);
    for (const {x,y,r} of game.islands) {
      water.moveTo(x+r,y);
      water.arc(x,y,r,0,2*PI);
    }
    map = {
      w:game.w+200, h:game.h+280, water,
      islands:game.islands.map(p => ({...p,x:p.x+100,y:p.y+140}))
    };
    fx = [];
    shake = flash = messageUntil = manual = 0;
    predictionUntil = 0;
    dodgeAt = -2;
    Radio.unlock();
    Radio.play('start');
    screen('playing');
  }
  function pause() {
    if (mode !== 'playing' && mode !== 'paused') return;
    const playing = mode === 'playing';
    if (!playing) Radio.unlock();
    Radio.play(playing?'pause':'resume');
    screen(playing?'paused':'playing');
  }
  function primary() {
    if (mode === 'paused') pause();
    else if (mode === 'title') sail(false,frontier());
    else if (mode === 'won' && game.level === Rescue.maxLevel) showLevels();
    else if (mode !== 'playing') sail(game.hard,game.level && mode==='won' ? game.level+1 : game.level);
  }
  function mute() {
    sound = !sound;
    Radio.set(sound);
    Radio.unlock();
    Radio.play('ready');
    setting('sound',sound?'on':'off');
    translate();
    notice(sound?say('소리 켜짐','Sound on'):say('소리 꺼짐','Sound off'));
  }
  async function fullscreen() {
    if (!document.fullscreenEnabled) return notice(say('전체 화면을 지원하지 않습니다','Fullscreen unavailable'));
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (error) {
      if (!(error instanceof TypeError || error instanceof DOMException)) throw error;
      notice(say('전체 화면 전환 실패','Fullscreen unavailable'));
    }
  }
  // A pointer click should not steal the subsequent Enter/Space shortcut.
  // Keep native button activation for keyboard users navigating with Tab.
  $('#options').addEventListener('click', e => {
    if (e.detail > 0) e.target.closest('button')?.blur();
  });
  $('#full').hidden = !document.fullscreenEnabled;
  $('#full').onclick = fullscreen;
  document.addEventListener('fullscreenchange',translate);
  $('#language').onclick = () => {
    en = !en;
    setting('lang',en?'en':'ko');
    translate();
  };
  $('#sound').onclick = mute;
  $('#start').onclick = $('#again').onclick = primary;
  $('#best').onclick = showLevels;
  $('#prev').onclick = () => { sector--; drawLevels(); };
  $('#next').onclick = () => { sector++; drawLevels(); };
  $('#back').onclick = () => screen('title');
  $('#normal').onclick = () => sail(false);
  $('#challenge').onclick = () => sail(true);
  $('#pause').onclick = pause;
  $('#alternate').onclick = () => {
    if (!game.level) sail(!game.hard);
    else if (mode==='won') sail(false,game.level);
    else showLevels();
  };
  $('#home').onclick = () => screen('title');
  hud.boost.onpointerdown = event => {
    event.preventDefault();
    if (mode === 'playing') burst = true;
  };
  hud.boost.onclick = event => {
    if (event.detail === 0 && mode === 'playing') burst = true;
  };
  canvas.onpointerdown = event => {
    if (mode !== 'playing' || drag || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY,dx:0,dy:0};
  };
  canvas.onpointermove = event => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
    const distance = hypot(dx,dy);
    const scale = distance < 4 ? 0 : 1/max(38,distance);
    drag.dx = dx*scale;
    drag.dy = dy*scale;
    if (distance > 54) {
      drag.x = event.clientX-drag.dx*54;
      drag.y = event.clientY-drag.dy*54;
    }
  };
  canvas.onlostpointercapture = canvas.onpointercancel = canvas.onpointerup = event => {
    if (drag?.id === event.pointerId) drag = null;
  };
  const keys = ['KeyD','ArrowRight','KeyA','ArrowLeft','KeyS','ArrowDown','KeyW','ArrowUp'];
  window.addEventListener('keydown',event => {
    if (event.metaKey || event.altKey || event.ctrlKey || event.isComposing) return;
    const code = event.code;
    if (mode==='chart') {
      if (code==='Escape') screen('title');
      return;
    }
    if (keys.includes(code)) {
      if (mode === 'playing') {
        event.preventDefault();
        held.add(code);
      }
      return;
    }
    if (event.repeat) return;
    if (event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible') &&
        (code === 'Enter' || code === 'Space')) return;
    switch (code) {
      case 'Enter': case 'NumpadEnter': primary(); break;
      case 'KeyP': case 'Escape': pause(); break;
      case 'KeyF': fullscreen(); break;
      case 'KeyM': mute(); break;
      case 'Space': if (mode === 'playing') burst = true; break;
      default: return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup',event => held.delete(event.code));
  const suspend = () => { if (mode === 'playing') pause(); };
  window.addEventListener('blur',suspend);
  document.addEventListener('visibilitychange',() => { if (document.hidden) suspend(); });

  function input() {
    const pressed = index => Number(held.has(keys[index]) || held.has(keys[index+1]));
    const x = pressed(0)-pressed(2), y = pressed(4)-pressed(6);
    const length = hypot(x,y);
    return {
      x:length ? x/length : drag?.dx || 0,
      y:length ? y/length : drag?.dy || 0,
      boost:burst
    };
  }
  function feedback(event) {
    Radio.play(event.type);
    if (event.type === 'dodge') dodgeAt = game.t;
    if (['hit','strike','deliver','pickup','boost'].includes(event.type) ||
        (event.type === 'dodge' && !reduce.matches)) {
      fx.push({...event,at:game.t});
    }
    const threshold = game.rules?.predictAfter ?? (game.hard ? 0 : 3);
    if (event.type === 'deliver' && game.saved >= threshold && game.saved-event.n < threshold)
      predictionUntil = game.t+3.5;
    if (event.type === 'hit') messageUntil = game.t+1.7;
    if (!reduce.matches) {
      if (event.type === 'strike') shake = 4;
      if (event.type === 'boost') shake = 2;
      if (event.type === 'hit') {
        shake = 12;
        flash = .34;
      }
    }
  }
  function tick() {
    const charging = game.boat.charge < 1;
    const events = Rescue.step(game,input(),1/60);
    burst = false;
    shake = max(0,shake-.48);
    flash = max(0,flash-.021);
    fx = fx.filter(e => game.t-e.at<1);
    events.forEach(feedback);
    if (game.status !== 'playing') {
      saveResult();
      screen(game.status);
    } else if (charging && game.boat.charge === 1) Radio.play('ready');
    else if (game.left<=5 && Number.isInteger(game.left)) Radio.play('tick');
  }
  function advance(steps) {
    if (mode === 'title') time += steps/60;
    for (let i=0; mode==='playing' && i<steps; i++) tick();
    if (mode === 'playing') updateHud();
    render();
  }
  function frame(now) {
    if (mode === 'playing' || (mode === 'title' && !reduce.matches)) {
      if (last) pending += clamp(now-last,0,150)*.06;
      last = now;
      const steps = Math.floor(pending);
      if (steps) {
        pending -= steps;
        advance(steps);
      }
    }
    requestAnimationFrame(frame);
  }
  window.advanceTime = ms => {
    if (!Number.isFinite(ms) || ms<0) return;
    last = pending = 0;
    if (mode !== 'playing' && mode !== 'title') return;
    manual += ms*.06;
    const steps = Math.floor(manual+1e-9);
    manual -= steps;
    advance(steps);
  };
  window.render_game_to_text = () => JSON.stringify({
    coordinates:'World units; origin top left, +x right, +y down; angles clockwise radians from +x',
    mode, language:en?'en':'ko', sound, best:bestScore(), records,
    campaign:{cleared:clears.length,unlocked:frontier(),unsaved},
    ...(mode==='title'||mode==='chart' ? {} : game)
  });
  Radio.set(sound);
  translate();
  window.addEventListener('resize',resize);
  resize();
  requestAnimationFrame(frame);
})();
