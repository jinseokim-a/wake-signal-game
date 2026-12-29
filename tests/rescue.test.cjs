// Run with Node's built-in test runner. No browser or network required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

function loadGame() {
  const scope = {window:{}};
  vm.runInNewContext(readFileSync(join(__dirname, '../sim.js'), 'utf8'), scope);
  return scope.window.Rescue;
}

const {create,step,chartCount,mission,maxLevel} = loadGame();
const dt = 1/60;
const still = {x:0,y:0,boost:false};
function run(s, frames, input=still) {
  const events = [];
  for (let i=0; i<frames && s.status==='playing'; i++) events.push(...step(s,input,dt));
  return events;
}

test('An eastward first run picks up a survivor and delivers them at the station',()=>{
  const s = create();
  const east = {...still,x:1};
  for(let i=0; i<240 && !s.boat.cargo; i++) step(s,east,dt);
  assert.equal(s.boat.cargo,1);
  assert.equal(s.saved,0);
  for(let i=0; i<240 && !s.saved; i++) step(s,{...still,x:-1},dt);
  assert.equal(s.saved,1);
  assert.equal(s.boat.cargo,0);
  assert.equal(s.score,100);
});

test('Three passengers fill the boat, surplus swimmers remain in the water',()=>{
  const s=create();
  s.boat.x=s.base.x+180;
  s.boat.y=s.base.y;
  for(const swimmer of s.people.slice(0,4)) Object.assign(swimmer,{x:s.boat.x,y:s.boat.y});
  const count=s.people.length;
  run(s,15);
  assert.equal(s.boat.cargo,3);
  assert.equal(s.people.length,count-3);
  Object.assign(s.boat,{x:s.base.x,y:s.base.y});
  run(s,1);
  assert.equal(s.score,400);
  assert.equal(s.saved,3);
  assert.equal(s.boat.cargo,0);
});

test('A full rescue wins immediately and rewards remaining time',()=>{
  const s=create();
  Object.assign(s.boat,{x:s.base.x,y:s.base.y,cargo:2});
  s.saved=4;
  run(s,1);
  assert.equal(s.status,'won');
  assert.equal(s.saved,6);
  assert.equal(s.bonuses.clean,50);
  assert.equal(s.score,250 + Math.floor(s.left)*10 + 50);
});

test('A damaged hull still earns the full time and delivery awards, not a clean run',()=>{
  const s=create();
  Object.assign(s.boat,{x:s.base.x,y:s.base.y,cargo:2,hp:2});
  s.saved=4;
  run(s,1);
  assert.equal(s.status,'won');
  assert.equal(s.bonuses.clean,0);
  assert.equal(s.score,250 + Math.floor(s.left)*10);
});

test('Time alone can end the trip, including when the hull is intact',()=>{
  const s=create();
  s.left=dt/2;
  run(s,2);
  assert.equal(s.status,'lost');
  assert.equal(s.boat.hp,3);
});

test('Burst is consumed once and regenerates within five seconds',()=>{
  const s=create();
  run(s,1,{...still,x:1,boost:true});
  assert(s.boat.charge<1 && s.boat.burst>0);
  assert.equal(run(s,1,{...still,boost:true}).filter(e=>e.type==='boost').length,0);
  run(s,300);
  assert.equal(s.boat.charge,1);
  assert.equal(s.boat.hp,3);
});

test('Telegraph locks to one location even when the player flees',()=>{
  const s=create();
  for(let i=0;i<1200 && s.snake.phase!=='warn';i++)step(s,still,dt);
  assert.equal(s.snake.phase,'warn');
  const {tx,ty,timer}=s.snake;
  assert(timer>=0.75-1e-6);
  for(let i=0;i<42;i++){
    step(s,{...still,x:1},dt);
    assert.equal(s.snake.tx,tx);
    assert.equal(s.snake.ty,ty);
  }
});

test('Fresh runs replay the same stream of inputs deterministically',()=>{
  function play(){
    const s=create(true);
    for(let i=0;i<1500 && s.status==='playing';i++){
      step(s,{x:Math.cos(i/90),y:Math.sin(i/90),boost:i%360===0},dt);
      const {x,y,cargo}=s.boat;
      assert(x>=0&&x<=s.w&&y>=0&&y<=s.h&&cargo>=0&&cargo<=3);
    }
    return JSON.stringify(s);
  }
  assert.equal(play(),play());
});

test('Idle pilot loses three distinct hull points, game over freezes the simulation',()=>{
  const s=create();
  const hits=[];
  for(let i=0;i<4500 && s.status==='playing';i++) {
    const hp=s.boat.hp;
    const events=step(s,still,dt);
    if(events.some(e=>e.type==='hit')) {
      hits.push(s.t);
      assert.equal(hp-s.boat.hp,1);
    }
  }
  assert.equal(s.status,'lost');
  assert.equal(s.boat.hp,0);
  assert.equal(hits.length,3);
  assert(hits[0]>=6);
  const end=JSON.stringify(s);
  assert.equal(step(s,{...still,boost:true},dt).length,0);
  assert.equal(JSON.stringify(s),end);
});

test('A pilot can win with direction inputs alone, without teleporting or modifying the map',()=>{
  const s=create();
  // Two separate loops around opposite sides of the harbor.
  const route=[[980,480],[1250,398],[1160,176],[1170,447],[720,480],
    [465,434],[187,530],[221,211],[210,465],[720,480]];
  for (const [x,y] of route) {
    for(let i=0;i<300 && s.status==='playing';i++){
      const dx=x-s.boat.x,dy=y-s.boat.y;
      if(Math.hypot(dx,dy)<24) break;
      step(s,{x:Math.abs(dx)>12?Math.sign(dx):0,y:Math.abs(dy)>12?Math.sign(dy):0,boost:false},dt);
    }
  }
  assert.equal(s.status,'won');
  assert.equal(s.saved,6);
  assert.equal(s.boat.hp,3);
  assert.equal(s.score,800+Math.floor(s.left)*10+50);
});

test('Predictable routes are intercepted after three deliveries or from the start on hard',()=>{
  function crossing(hard,saved,move){
    const s=create(hard);
    s.saved=saved;
    s.boat.x=330;
    s.boat.immune=0;
    s.snake.timer=1;
    run(s,60,{...still,x:1});
    assert.equal(s.snake.phase,'warn');
    const lock=s.snake.tx;
    const pos=s.boat.x;
    run(s,1,move);
    run(s,61,{...move,boost:false});
    assert.equal(s.snake.tx,lock);
    return [lock>pos,s.boat.hp];
  }
  const straight={...still,x:1};
  assert.deepEqual(crossing(false,2,straight),[false,3]);
  for(const [hard,saved] of [[false,3],[true,0]]){
    assert.deepEqual(crossing(hard,saved,straight),[true,2]);
    assert.deepEqual(crossing(hard,saved,{...still,y:1}),[true,3]);
    assert.deepEqual(crossing(hard,saved,{...straight,boost:true}),[true,3]);
  }
});

test('Opening protection lasts six seconds and later strikes accelerate after three rescues',()=>{
  for (const [hard,saved,expected] of [
    [false,0,[7,12.3]],[false,3,[7,10.6]],[true,0,[6.8,10.4]],[true,3,[6.8,9.6,12.4]]
  ]) {
    const s=create(hard);
    s.saved=saved;
    const hits=[];
    for(let i=0;i<750;i++) {
      if(step(s,still,dt).some(e=>e.type==='hit')) hits.push(s.t);
    }
    assert.deepEqual(hits,expected);
  }
});

test('Each chart has a clear eastbound tutorial and different accessible rescue sites',()=>{
  const charts=new Set();
  for(let route=0;route<chartCount;route++) {
    const s=create(false,route);
    charts.add(JSON.stringify(s.people));
    for(const [i,p] of s.people.entries()){
      assert(s.islands.every(a=>Math.hypot(p.x-a.x,p.y-a.y)>a.r+44));
      assert(s.people.slice(i+1).every(q=>Math.hypot(p.x-q.x,p.y-q.y)>88));
    }
    run(s,60,{...still,x:1});
    assert.equal(s.boat.cargo,1);
    assert(!s.people.some(p=>p.id===0));
    run(s,90,{...still,x:-1});
    assert.equal(s.saved,1);
  }
  assert.equal(charts.size,3);
});

// Start each approach from the same deep-water lane. Change only when the
// pilot turns after lock; the simulation decides proximity and damage.
function approach(s, delay) {
  Object.assign(s.boat,{x:330,y:480,vx:0,vy:0,immune:0});
  s.saved=3;
  Object.assign(s.snake,{phase:'hunt',timer:1});
  const events=run(s,60+delay,{...still,x:1});
  return events.concat(run(s,61-delay,{...still,y:1}));
}

test('Only near escapes count, consecutive escapes bank once per trip, and hits break the chain',()=>{
  const s=create();
  assert(!approach(s,0).some(e=>e.type==='dodge'));
  assert.equal(s.boat.hp,3);
  for (const n of [1,2]) {
    const dodges=approach(s,24).filter(e=>e.type==='dodge');
    assert.deepEqual(Array.from(dodges,e=>e.n),[n]);
    assert.equal(s.score,0);
  }
  assert(approach(s,60).some(e=>e.type==='hit'));
  assert.equal(s.streak,0);
  assert.equal(s.bestStreak,2);
  assert.equal(s.dodges,2);
  Object.assign(s.boat,{x:720,y:480,cargo:1});
  run(s,1);
  assert.equal(s.score,120);
  s.boat.cargo=1;
  run(s,1);
  assert.equal(s.score,220);
  assert.equal(s.bonuses.dodge,20);
});

test('A final safe delivery banks the dodge and clean finish exactly once',()=>{
  const s=create();
  approach(s,24);
  Object.assign(s.boat,{x:720,y:480,cargo:3});
  run(s,1);
  const final=400+20+50+10*Math.floor(s.left);
  assert.equal(s.status,'won');
  assert.equal(s.score,final);
  step(s,still,dt);
  assert.equal(s.score,final);
});

test('The campaign ramps up through 100 missions without reducing warning time below 45 frames',()=>{
  assert.equal(maxLevel,100);
  assert.equal(mission(1).goal,3);
  assert.equal(mission(maxLevel).goal,102);
  for (const n of [-1,0,1.5,101,NaN]) assert.throws(()=>mission(n),/Invalid level/);
  let previous=mission(1);
  for (let level=1;level<=maxLevel;level++) {
    const rules=mission(level);
    assert.equal(rules.goal,level+2);
    assert(rules.warning>=.75 && rules.predictAfter<=previous.predictAfter);
    if (level>1) {
      assert(rules.seconds/rules.goal<previous.seconds/previous.goal);
      assert(rules.opening+rules.warning<previous.opening+previous.warning);
      assert(rules.radius>previous.radius && rules.speed>previous.speed);
    }
    previous=rules;
  }
});

test('Each successive mission makes actual strikes more frequent before and after the first full load',()=>{
  for(const saved of [0,3]){
    let previousGap=Infinity;
    let previousDistance=0;
    for(let level=saved ? 2 : 1;level<=maxLevel;level++){
      const s=create(false,0,level);
      s.saved=saved;
      const start={x:s.snake.x,y:s.snake.y};
      step(s,still,dt);
      const distance=Math.hypot(s.snake.x-start.x,s.snake.y-start.y);
      assert(distance>previousDistance,`level ${level}: pursuit`);
      previousDistance=distance;
      const strikes=[];
      while(strikes.length<2 && s.t<12){
        if(step(s,still,dt).some(e=>e.type==='strike')) strikes.push(Math.round(s.t*60));
      }
      assert.equal(strikes.length,2);
      assert(strikes[1]-strikes[0]<previousGap,`level ${level}: strike gap`);
      previousGap=strikes[1]-strikes[0];
    }
  }
});

test('Every level has enough separate rescue sites through the last return',()=>{
  for (let level=1;level<=maxLevel;level++) {
    const s=create(false,0,level);
    assert.equal(s.left,mission(level).seconds);
    run(s,60,{...still,x:1});
    assert.equal(s.boat.cargo,1);
    // Exercise pickup and replenishment at the collision boundaries; travel
    // time and the precise course are independent of this supply invariant.
    for(let trip=0;s.status==='playing'&&trip<s.goal;trip++){
      while(s.boat.cargo<3 && s.boat.cargo+s.saved<s.goal){
        const p=s.people[0];
        assert(p,`No swimmer left on level ${level}`);
        Object.assign(s.boat,{x:p.x,y:p.y,vx:0,vy:0});
        assert(run(s,1).some(e=>e.type==='pickup'));
      }
      Object.assign(s.boat,{x:s.base.x,y:s.base.y,vx:0,vy:0});
      assert(run(s,1).some(e=>e.type==='deliver'));
      assert.equal(new Set(s.people.map(p=>p.id)).size,s.people.length);
      assert(s.people.length<=11);
      for(const [i,p] of s.people.entries()){
        assert(Math.hypot(p.x-s.base.x,p.y-s.base.y)>s.base.r+44);
        assert(s.islands.every(a=>Math.hypot(p.x-a.x,p.y-a.y)>a.r+44));
        assert(s.people.slice(i+1).every(q=>Math.hypot(p.x-q.x,p.y-q.y)>88));
      }
    }
    assert.equal(s.status,'won');
    assert.equal(s.saved,s.goal);
  }
});

test('The final level punishes holding course, but the warning locks and a sharp turn still works',()=>{
  for (const turn of [false,true]){
    const s=create(false,0,100);
    const east={...still,x:1};
    run(s,Math.round(s.rules.opening*60)-60);
    run(s,60,east);
    assert.equal(s.snake.phase,'warn');
    const {tx,ty}=s.snake;
    assert(tx>s.boat.x);
    const events=run(s,45,turn ? {...still,y:1} : east);
    assert.equal(s.snake.tx,tx);
    assert.equal(s.snake.ty,ty);
    assert(events.some(e=>e.type==='strike'));
    assert.equal(s.boat.hp,turn?3:2);
  }
});
