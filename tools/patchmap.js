const fs = require('fs');
const d = JSON.parse(fs.readFileSync('mapdata.json', 'utf8'));
const file = process.argv[2];
let s = fs.readFileSync(file, 'utf8');
let fails = [];
function rep(re, to, label) {
  const before = s;
  s = s.replace(re, to);
  if (s === before) fails.push(label);
}

// 1. land: real continent (canonical TX coast spliced) + Cuba + islets
const landBlock = `<!-- land: Natural Earth 50m, canonical Texas coast spliced in -->
    <g filter="url(#handdrawn)">
` + d.landPaths.map(p =>
`      <path d="${p}" fill="#eedfba" opacity="0.88" style="mix-blend-mode:multiply" stroke="#6b5334" stroke-width="2.2"/>`
).join('\n') + `
    </g>`;
rep(/<!-- land -->[\s\S]*?<\/g>/, landBlock, 'land');

// 2. rivers: real Mississippi + Rio Grande courses
const riverBlock = `<!-- rivers: Natural Earth 50m centerlines -->
    <g fill="none" stroke="#4d6a7c" opacity="0.55" filter="url(#handdrawn)">
` + d.mississippi.map(p => `      <path d="${p}" stroke-width="2.4"/>`).join('\n') + '\n'
  + d.rioGrande.map(p => `      <path d="${p}" stroke-width="2"/>`).join('\n') + `
    </g>`;
rep(/<!-- rivers -->[\s\S]*?<\/g>/, riverBlock, 'rivers');

// 3. Texas outline: canonical geometry
rep(/<!-- Texas today, dotted -->\s*<path d="[\s\S]*?"\s*\n?\s*fill="none" stroke="#7a5c34"/,
  `<!-- Texas today, dotted (canonical outline) -->\n    <path d="${d.texasPath}"\n      fill="none" stroke="#7a5c34"`, 'texas outline');

// 4. Cabeza de Vaca: coastal leg re-fit to the real shoreline (4 copies)
const oldCab = 'M 462,296 C 440,315 415,330 396,348 C 382,362 368,374 352,382 C 330,392 305,388 286,376 C 255,368 225,362 200,360 C 170,356 140,342 120,330 C 108,318 100,306 95,295 C 75,300 40,306 4,310';
const newCab = 'M 462,296 C 445,306 430,311 415,318 C 402,323 385,335 370,350 C 358,362 348,372 336,381 C 318,390 300,388 293,381 C 268,370 238,362 200,360 C 170,356 140,342 120,330 C 108,318 100,306 95,295 C 75,300 40,306 4,310';
const nCab = s.split(oldCab).length - 1;
s = s.split(oldCab).join(newCab);
if (nCab !== 4) fails.push('cabeza x' + nCab);

// 5. La Salle: search west along the coast, landfall at the real Matagorda Bay (4 copies)
const oldLs = 'M 996,608 C 940,597 870,590 815,584 C 782,564 750,505 712,448 C 700,420 678,370 660,345 C 630,330 590,328 550,331 C 505,336 465,342 430,348 L 412,347';
const newLs = 'M 996,608 C 940,597 870,590 815,584 C 782,564 750,505 712,448 C 700,420 678,370 660,345 C 630,330 590,328 550,331 C 505,336 470,338 442,336 C 425,334 415,332 405,330';
const nLs = s.split(oldLs).length - 1;
s = s.split(oldLs).join(newLs);
if (nLs !== 4) fails.push('lasalle x' + nLs);
rep('<path class="arrow" data-route="lasalle" d="M 412,347 l 13,-3 l -6,12 Z"',
    '<path class="arrow" data-route="lasalle" d="M 405,330 l 13,-4 l -5,12 Z"', 'lasalle arrow');

// 6. Rio Grande label off the real river course
rep('x="170" y="276" font-size="13" transform="rotate(-6 170 276)"',
    'x="168" y="262" font-size="13" transform="rotate(-6 168 262)"', 'rg label');

fs.writeFileSync(file, s);
console.log(fails.length ? 'FAILED: ' + fails.join(', ') : 'ALL PATCHES OK', '| new size', s.length);
