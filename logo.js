(() => {
  'use strict';
  // Drawn on a 100-unit cap line. Shared paths keep the face, bevel and
  // registration shadows aligned even at very small title sizes.
  const cuts = {
    W: [136, 'M0 0H34L37 56 55 0H85L93 56 106 0H138L108 100H73L66 50 50 100H13Z'],
    A: [107, 'M0 100 31 0H80L107 100H72L68 82H37L32 100ZM44 59H63L56 23Z'],
    K: [106, 'M0 0H34V38L66 0H105L62 47 105 100H62L34 61V100H0Z'],
    E: [90, 'M0 0H91L88 24H34V38H80L77 60H34V76H89L86 100H0Z'],
    S: [97, 'M95 5 90 30Q62 20 39 24Q26 27 40 33L75 43Q100 50 93 76Q88 111 0 97L4 70Q35 80 54 76Q66 73 56 68L20 57Q-5 49 3 22Q10 -9 95 5Z'],
    I: [38, 'M0 0H37L35 100H0Z'],
    G: [100, 'M96 5 91 31Q43 13 36 41Q26 82 66 75V61H51L54 42H99L96 95Q48 111 19 94Q-5 80 2 42Q8 -11 96 5Z'],
    N: [101, 'M0 0H33L68 51V0H100L98 100H66L32 52V100H0Z'],
    L: [84, 'M0 0H35V73H85L81 100H0Z']
  };
  function letters(word) {
    let x = 0;
    return Array.from(word, char => {
      const [width, path] = cuts[char];
      const offset = x;
      x += width + 5;
      return `<path transform="translate(${offset} 0)" d="${path}"/>`;
    }).join('');
  }
  function print(id, word, transform, colors) {
    let chips = '';
    for (let i = 1; i < 180; i++) {
      const x = (i * 131.27) % 538;
      const y = (i * i * 5.13) % 101;
      chips += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}l${1 + i % 6} -1 -2 ${1 + i % 2}Z"/>`;
    }
    return `<g transform="${transform}" fill-rule="evenodd" clip-rule="evenodd">
      <defs>
        <g id="${id}">${letters(word)}</g>
        <clipPath id="${id}-mask">${letters(word)}</clipPath>
        <linearGradient id="${id}-ink" x2="0" y2="1">
          ${colors.map((c, i) => `<stop offset="${[0,.48,.49,1][i]}" stop-color="${c}"/>`).join('')}
        </linearGradient>
      </defs>
      <g stroke="#03273d" stroke-width="14" fill="#03273d">
        <use href="#${id}" transform="translate(-5 12)"/>
        <use href="#${id}" transform="translate(-3 7)"/>
        <use href="#${id}"/>
      </g>
      <use href="#${id}" fill="#077083" transform="translate(-2 5)"/>
      <use href="#${id}" fill="url(#${id}-ink)" stroke="#05283b" stroke-width="3"/>
      <g clip-path="url(#${id}-mask)">
        <use href="#${id}" fill="none" stroke="#fffdeb" stroke-opacity=".64" stroke-width="6" transform="translate(1 3)"/>
        <path fill="#fff" opacity=".2" d="M28 103 119 0H155L60 103ZM171 0H182L89 103H78ZM305 102L402 0H472L374 102Z"/>
        <g fill="#072a3b" opacity=".29">${chips}</g>
      </g>
    </g>`;
  }
  document.getElementById('mark').innerHTML = `
    <svg viewBox="0 0 680 395" aria-hidden="true" stroke-linejoin="round">
      <defs>
        <path id="flare" d="M0 -22Q2 -2 17 0Q2 2 0 22Q-2 2 -17 0Q-2 -2 0 -22Z"/>
        <path id="radio" d="M0 0Q15 1 17 15M0 -20Q32 -18 37 14M0 -41Q51 -39 58 13"/>
      </defs>
      <g transform="rotate(-6 340 199)">
        <g fill="#fffbe2">
          <use href="#flare" transform="translate(92 80)"/>
          <use href="#flare" transform="translate(61 100) scale(.5)"/>
          <use href="#flare" transform="translate(612 257) scale(1.2)"/>
          <path d="M101 140 5 121 106 128ZM79 166 34 156 81 156ZM549 301Q629 294 657 263Q640 299 549 311Z"/>
        </g>
        <g transform="translate(588 59) rotate(-12)" stroke-linecap="round" fill="none">
          <use href="#radio" stroke="#04263a" stroke-width="21"/>
          <use href="#radio" stroke="#ff8c28" stroke-width="11"/>
          <use href="#radio" stroke="#ffdd62" stroke-width="4" transform="translate(0 -3)"/>
        </g>
        <g transform="translate(126 57) skewX(-12)">
          ${print('up', 'WAKE', 'scale(1.055 1.23)', ['#fffef0','#fffbe0','#fff3c9','#ffdf99'])}
          ${print('down', 'SIGNAL', 'translate(-31 136) scale(1 1.08)', ['#ffef77','#ffcf34','#ffbd18','#ff8024'])}
        </g>
        <path fill="#042940" d="M8 352Q158 296 563 311L535 330Q188 308 8 352Z"/>
        <path fill="#fff6d4" d="M16 348Q163 295 549 313Q122 314 16 348Z"/>
        <path fill="#ffac24" d="M58 352Q228 313 535 332L489 346Q270 319 58 352Z"/>
        <use href="#flare" transform="translate(170 53) scale(1.4)" fill="white"/>
      </g>
    </svg>`;
})();
