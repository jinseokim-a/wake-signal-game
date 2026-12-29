(() => {
  'use strict';
  let context, master, noise;
  let enabled = true;

  function unlock() {
    const Engine = window.AudioContext || window.webkitAudioContext;
    if (!enabled || !Engine) return;
    if (!context) {
      context = new Engine();
      master = context.createGain();
      master.gain.value = .52;
      master.connect(context.destination);
      noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const wave = noise.getChannelData(0);
      for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
    }
    if (context.state === 'suspended') context.resume().catch(() => set(false));
  }

  function set(on) {
    enabled = on;
    if (master) master.gain.setTargetAtTime(on ? .52 : 0, context.currentTime, .01);
  }

  function voice([from, to, length, volume, type = 'sine', delay = 0]) {
    const t = context.currentTime + delay;
    const gain = context.createGain();
    gain.gain.setValueAtTime(.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, t + length);
    gain.connect(master);
    const surf = type === 'surf';
    const source = surf ? context.createBufferSource() : context.createOscillator();
    const pitch = surf ? context.createBiquadFilter() : source;
    if (surf) {
      source.buffer = noise;
      source.connect(pitch);
      pitch.type = 'bandpass';
      pitch.Q.value = .8;
    } else source.type = type;
    pitch.frequency.setValueAtTime(from, t);
    pitch.frequency.exponentialRampToValueAtTime(to, t + length);
    pitch.connect(gain);
    source.start(t);
    source.stop(t + length);
  }

  const melodies = {
    start:[392,523,659,784], pickup:[880,1319], deliver:[659,784,988,1319],
    win:[523,659,784,1047,988,1175,1568], loss:[392,330,294,196],
    pause:[523,392], resume:[392,523], ready:[1175,1568],
    dodge:[988,1480,1976]
  };
  const effects = {
    boost:[[170,1280,.5,.28,'triangle'],[400,4900,.72,.52,'surf']],
    hit:[[145,32,.58,.9,'triangle'],[3900,140,.42,.7,'surf']],
    strike:[[100,36,.75,.7],[2500,240,.9,.65,'surf']],
    dodge:[[950,5800,.34,.42,'surf'],[660,1760,.23,.21,'triangle']],
    warn:[[560,400,.35,.4,'triangle'],[560,400,.35,.4,'triangle',.28]],
    tick:[[620,440,.13,.28]], pickup:[[370,1300,.14,.3]],
    deliver:[[190,350,.5,.24]], start:[[165,196,.8,.23,'triangle']]
  };
  function play(name) {
    if (!enabled || !context) return;
    effects[name]?.forEach(voice);
    melodies[name]?.forEach((hz, index) => {
      const beat = index * (name === 'loss' ? .19 : .09);
      voice([hz, hz, .52, .28, 'triangle', beat]);
      voice([hz * 2, hz * 2, .21, .055, 'sine', beat]);
    });
  }
  window.Radio = { unlock, play, set };
})();
