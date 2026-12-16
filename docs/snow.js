const canvas = document.querySelector("#winter-scene");
const { width, height } = canvas;
const view = canvas.getContext("2d");
const scene = document.createElement("canvas");
scene.width = width;
scene.height = height;
const ink = scene.getContext("2d");
const dark = matchMedia("(prefers-color-scheme: dark)");
const still = matchMedia("(prefers-reduced-motion: reduce)");

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function rect(c, x, y, w = 1, h = 1) {
  ink.fillStyle = c;
  ink.fillRect(Math.round(x), Math.round(y), w, h);
}

// Fill horizontal spans so the silhouettes keep their stair-stepped edges.
function shape(c, points) {
  const ys = points.map(p => p[1]);
  const bottom = Math.max(...ys);
  for (let y = Math.min(...ys); y < bottom; y++) {
    const hits = [];
    for (let i = 0; i < points.length; i++) {
      const [a, b] = points[i], [x, t] = points[(i + 1) % points.length];
      if ((b > y) !== (t > y)) hits.push(Math.round(a + (x-a) * (y-b) / (t-b)));
    }
    hits.sort((a,b) => a-b);
    for (let i = 0; i < hits.length; i += 2) rect(c, hits[i], y, hits[i+1]-hits[i]);
  }
}

const slider = document.querySelector("#opacity");
const displays = [...document.querySelectorAll(".winter button")];
let bright = 0;

function drawDesk() {
  const rand = seededRandom(513);
  const [night, plum, berry, rose, pink, milk] = dark.matches
    ? ["#210e1a", "#441923", "#71303c", "#a9575c", "#ea9e8d", "#ffdcc0"]
    : ["#2d101c", "#56202e", "#823b47", "#bd6467", "#f3ae96", "#ffe4be"];
  const black = "#1c0c16";
  const sky = [plum, berry, rose, pink];
  for (let y=0; y<96; y++) {
    const band = y/32;
    rect(sky[Math.floor(band)], 0, y, width);
    for (let x=0; x<width; x++)
      if (rand()<band%1) rect(sky[Math.ceil(band)], x, y);
  }
  for (let i=0; i<85; i++) rect(rand()>.7?milk:pink, rand()*width, rand()*42);
  for (let y=-11; y<=11; y++) {
    const span = Math.round(Math.sqrt(121-y*y));
    rect(milk, 183-span, 19+y, span*2+1);
  }
  for (const [x,y,w] of [[160,23,14],[169,24,20],[184,26,21],[201,17,17],[74,19,27],[54,21,28]])
    rect(rose,x,y,w);
  shape(berry, [[0,39],[20,25],[31,30],[61,11],[87,29],[99,25],[139,51],[184,43],[226,24],[264,42],[264,96],[0,96]]);
  shape(pink, [[24,34],[61,11],[52,22],[55,21],[47,29],[42,26]]);
  shape(rose, [[61,11],[87,29],[70,23],[68,24]]);
  for (let x=0; x<width; x+=8) {
    const y = Math.floor(38+rand()*25);
    rect(plum,x,y,8,96-y);
    rect(rose,x,y,8);
    for (let row=y+3; row<89; row+=5)
      for (let col=x+1; col<x+8; col+=3)
        if (rand()<.48) rect(rand()>.7?milk:rose,col,row,1,2);
  }
  // Window frame and sill
  for (const x of [5,112,229,258]) {
    rect(night,x,0,5,96);
    rect(berry,x+4,0,1,96);
  }
  rect(plum,0,90,width,16);
  rect(pink,0,91,width);
  rect(black,0,94,width,13);
  rect(berry,0,105,width,39);
  rect(rose,0,105,width);
  for (let i=0; i<170; i++) rect(rand()>.5?plum:rose,rand()*width,107+rand()*37,Math.floor(2+rand()*17));
  for (const x of [34,136]) {
    rect(plum,x-2,110,100,5);
    rect(black,x+39,91,18,18);
    rect(berry,x+41,94,13,12);
    rect(night,x+24,107,48,4);
    rect(rose,x+26,107,43);
    rect(black,x,36,94,61);
    rect(rose,x+1,36,92);
    rect(plum,x+1,37,92,2);
    rect(berry,x+1,93,92,3);
    rect(pink,x+87,94,2);
    // A ridgeline mirrored in the lake on each display.
    ink.save();
    ink.translate(x+3,40);
    rect(rose,0,0,88,51);
    for (let y=0; y<30; y++) {
      rect(y<9?rose:y<18?pink:milk,0,y,88);
      for(let i=0;i<12;i++) rect(y<12?pink:milk,rand()*86,y,2);
    }
    shape(berry, [[0,27],[18,15],[24,18],[42,4],[57,16],[61,14],[88,27],[88,35],[0,35]]);
    shape(milk, [[8,29],[42,4],[39,11],[30,16],[32,17],[26,22],[23,22]]);
    shape(pink, [[42,4],[57,16],[46,11],[46,14]]);
    shape(plum, [[0,21],[16,27],[37,33],[65,24],[75,26],[88,20],[88,37],[0,37]]);
    rect(rose,0,35,88,16);
    for(let y=35;y<51;y++) {
      rect(pink,36+rand()*7,y,Math.round(4+rand()*9));
      for(let i=0;i<9;i++) rect(rand()<.7?berry:milk,rand()*83,y,Math.round(rand()*5));
    }
    for (let i=0;i<10;i++) {
      const h=10+Math.floor(rand()*14), left=i<5;
      const tx=left?3+i*4:85-(i-5)*4;
      const bottom=left?49-i*2:41+(i-5)*2;
      for(let dy=0;dy<h;dy++){
        const w=Math.min(3,Math.floor(dy/8+dy%4/2));
        rect(night,tx-w,bottom-h+dy,w*2+1);
      }
    }
    shape(night, [[0,45],[24,43],[34,51],[0,51]]);
    shape(night, [[59,51],[78,44],[88,43],[88,51]]);
    ink.restore();
  }
  // Keyboard, mouse, mug and plant
  rect(plum,76,132,106,5);
  shape(black, [[83,117],[170,117],[180,134],[76,134]]);
  for (let row=0;row<4;row++)
    for(let i=0;i<15;i++)
      rect(row===3 && i>3 && i<11?pink:rose,85-row*2+i*(5.55+row*.26),119+row*4,5,2);
  rect(plum,191,130,16,3);
  rect(night,192,117,13,14);
  rect(rose,193,117,10,10);
  rect(pink,194,117,7);
  rect(plum,198,117,1,5);
  rect(plum,15,123,31,4);
  rect(night,17,104,22,19);
  rect(pink,18,105,20,16);
  rect(rose,18,105,5,16);
  rect(milk,18,104,20,2);
  rect(milk,39,108,5,2);
  rect(pink,43,109,2,8);
  rect(pink,39,116,5,2);
  for (let i=0;i<15;i++) {
    const x=242+Math.sin(i*2.53)*17,y=84-Math.floor(rand()*21);
    shape(i%3===0?berry:night, [[241,95],[x-4,y+9],[x,y],[x+3,y+9],[244,95]]);
  }
  rect(black,229,94,26,17);
  rect(rose,229,92,27,4);
  rect(berry,231,96,20,14);
  rect(pink,230,92,25);
}

const random = seededRandom(44);
const flakes = Array.from({length: 106}, () => ({
  x:random()*width, y:random()*90, speed:2+random()*8, opacity:.3+random()*.65
}));

function drawSnow(time) {
  view.drawImage(scene,0,0);
  view.fillStyle = "#fff0da";
  for (const flake of flakes) {
    const x = Math.floor(((flake.x - time*flake.speed*.23)%width+width)%width);
    const y = Math.floor((flake.y+time*flake.speed)%90);
    if (y>=36 && (x>=34 && x<128 || x>=136 && x<230 || x>=225 && y>65)) continue;
    if ([5,112,229,258].some(start=>x>=start && x<start+5)) continue;
    view.globalAlpha=flake.opacity;
    view.fillRect(x,y,1,1);
  }
  view.globalAlpha=.65;
  for(let i=0;i<12;i++) view.fillRect(Math.round(29+2*Math.sin(i*.45-time*2)),100-i,1,1);
  view.globalAlpha=slider.valueAsNumber/100;
  view.fillStyle="#100611";
  if(bright!==-1) view.fillRect(bright===0?139:37,40,88,51);
  view.globalAlpha=1;
}

displays.forEach((button,i)=>button.addEventListener("click",()=>{
  bright=bright===i ? -1 : i;
  displays.forEach((item,index)=>item.setAttribute("aria-pressed",String(index===bright)));
  updateMotion();
}));
slider.addEventListener("input",()=>{
  document.querySelector("output").value=slider.value+"%";
  if(bright===-1) displays[0].click();
  else drawSnow(elapsed);
});
let frame, last, elapsed=0;
function animate(now) {
  if(now-last>=1000/24) {
    elapsed=now/1000;
    drawSnow(elapsed);
    last=now;
  }
  frame=requestAnimationFrame(animate);
}
function updateMotion() {
  cancelAnimationFrame(frame);
  last=-Infinity;
  drawSnow(elapsed);
  if (!still.matches && !document.hidden) frame=requestAnimationFrame(animate);
}
dark.addEventListener("change",()=>{ drawDesk(); updateMotion(); });
still.addEventListener("change",updateMotion);
document.addEventListener("visibilitychange",updateMotion);
drawDesk();
updateMotion();
