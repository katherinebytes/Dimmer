function mountPortfolio() {
const marker = "#k8i-from="
const rules = {"https://k8i.xyz":"{\"prefetch\":[{\"urls\":[\"https://k8i.xyz/#k8i-from=dimmer.k8i.xyz\"],\"eagerness\":\"immediate\"}]}"}
const allowLinkPrefetch = true
// The build supplies one rule per connected site. Never speculate on arbitrary
// links, downloads or app endpoints. All pointer samples stay in this document.
function warmLinks(destination) {
  const links = [...document.links].filter(destination)
  // WebKit can recognise the rule format but reject all cross-origin
  // prefetches. Use connection hints alone without resource prefetch support.
  const canPrefetch = document.createElement('link').relList.supports('prefetch')
  const native = canPrefetch && HTMLScriptElement.supports?.('speculationrules')
  const coarse = matchMedia('(pointer: coarse)')
  const connected = new Map(), fetched = new Map()
  let timer, candidate, since, samples = [], lastConnect = -Infinity
  let scrollY = window.scrollY, scrollTime = 0, scrollSpeed = 0, scrollWarmed = false

  function allowed() {
    const network = navigator.connection
    return !document.hidden && navigator.onLine && !network?.saveData &&
      !/(^|-)2g$/.test(network?.effectiveType)
  }

  function connect(link, explicit = false) {
    const origin = destination(link)
    if (!origin || !allowed() || connected.has(origin)) return
    // Crossing several rows in one motion should not open a socket to each host.
    const now = performance.now()
    if (!explicit && now - lastConnect < 350) return
    lastConnect = now
    const node = document.createElement('link')
    node.rel = 'preconnect'
    node.href = origin + '/'
    document.head.append(node)
    connected.set(origin, node)
  }

  function prefetch(link) {
    const origin = destination(link)
    if (!origin || !allowed() || !canPrefetch || (!native && !allowLinkPrefetch)) return
    // Limit guesses while someone scans the list. A sustained change of mind
    // can replace a stale prediction without fetching the entire portfolio.
    const now = performance.now()
    const existing = fetched.get(origin)
    if (existing) {
      if (now - existing.time < 30000) return
      existing.node.remove()
      fetched.delete(origin)
    }
    const oldest = fetched.keys().next().value
    if (fetched.size >= 2) {
      if (now - fetched.get(oldest).time < 10000) return
      fetched.get(oldest).node.remove()
      fetched.delete(oldest)
    }
    let node
    if (native) {
      node = document.createElement('script')
      node.type = 'speculationrules'
      node.textContent = rules[origin]
    } else {
      node = document.createElement('link')
      node.rel = 'prefetch'
      node.href = origin + '/'
      node.fetchPriority = 'low'
    }
    document.head.append(node)
    fetched.set(origin, { node, time: now })
  }

  function reset() {
    clearTimeout(timer)
    samples = []
    candidate = null
  }

  function dwell(link, delay) {
    clearTimeout(timer)
    connect(link)
    if (allowed()) timer = setTimeout(() => prefetch(link), delay)
  }

  // Fit velocity in CSS pixels/ms over the last 85ms. Use time instead of a
  // fixed event count so fast mice and trackpads share the same lookahead.
  function aim(event) {
    if (event.pointerType !== 'mouse' || event.buttons || !allowed()) return
    const { clientX:x, clientY:y } = event
    const t = performance.now()
    const last = samples.at(-1)
    if (last && t - last.t < 6) return
    if (last && t - last.t > 85) {
      samples = []
      candidate = null
    }
    samples = samples.filter(p => t - p.t <= 85)
    samples.push({x,y,t})
    if (samples.length < 2) return

    const mean = samples.reduce((sum,p) => sum + p.t, 0) / samples.length
    let xx = 0, yy = 0, tt = 0
    for (const p of samples) {
      const dt = p.t - mean
      xx += (p.x - x) * dt
      yy += (p.y - y) * dt
      tt += dt * dt
    }
    const vx = xx / tt, vy = yy / tt, speed = Math.hypot(vx,vy)
    if (speed <= .12) { candidate = null; return }
    let target, bounds, distance
    for (const link of links) {
      const r = link.getBoundingClientRect()
      const dx = (r.left + r.right) / 2 - x, dy = (r.top + r.bottom) / 2 - y
      const d = Math.hypot(dx,dy)
      if (d >= 250) continue
      const eta = (dx * vx + dy * vy) / (speed * speed)
      if (eta <= 0 || eta >= 160 || Math.abs(dx - eta * vx) >= r.width / 2 ||
          Math.abs(dy - eta * vy) >= r.height / 2) continue
      if (target) { candidate = null; return }
      target = link
      bounds = r
      distance = d
    }
    if (!target) { candidate = null; return }
    if (distance < 96 + bounds.width / 2) connect(target)
    if (candidate !== target) {
      candidate = target
      since = t
      return
    }
    if (x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom) return
    if (samples.length < 5 || t - since < 28 || distance / speed > 120 || fetched.has(target.origin)) return
    const mid = samples[Math.floor(samples.length / 2)]
    const velocity = (a,b) => Math.hypot(b.x - a.x, b.y - a.y) / (b.t - a.t)
    // Only spend bandwidth when the pointer brakes on its way to one link.
    if (velocity(mid, samples.at(-1)) <= .85 * velocity(samples[0], mid)) {
      connect(target)
      prefetch(target)
    }
  }

  document.addEventListener('pointermove', aim, { passive:true })
  document.addEventListener('pointerdown', () => {
    reset()
    scrollWarmed = false
  }, { capture:true, passive:true })
  for (const link of links) {
    link.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse' && !event.buttons) dwell(link, 90)
    })
    link.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      connect(link, true)
      if (event.pointerType !== 'mouse') dwell(link, 40)
    }, { passive:true })
    link.addEventListener('focus', () => { if (link.matches(':focus-visible')) dwell(link, 90) })
    for (const type of ['pointerleave', 'pointercancel', 'blur']) {
      link.addEventListener(type, () => clearTimeout(timer))
    }
  }

  // A slowing touch scroll can justify one connection, never an HTML fetch.
  window.addEventListener('scroll', event => {
    reset()
    if (!coarse.matches || scrollWarmed || !allowed()) return
    const dt = event.timeStamp - scrollTime, dy = window.scrollY - scrollY
    const speed = dy / Math.max(dt, 1)
    if (dt < 100 && speed * scrollSpeed > 0 && Math.abs(speed) < .8 * Math.abs(scrollSpeed)) {
      const center = innerHeight / 2
      let nearest, limit = Math.min(96, center / 3)
      for (const link of links) {
        const r = link.getBoundingClientRect()
        const gap = (r.top + r.bottom) / 2 - center
        if (gap * dy > 0 && Math.abs(gap) < limit) {
          nearest = link
          limit = Math.abs(gap)
        }
      }
      if (nearest) { connect(nearest); scrollWarmed = true }
    }
    scrollY = window.scrollY
    scrollTime = event.timeStamp
    scrollSpeed = speed
  }, { passive:true })

  window.addEventListener('blur', reset)
  window.addEventListener('pagehide', reset)
  document.addEventListener('visibilitychange', reset)
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return
    for (const {node} of fetched.values()) node.remove()
    for (const node of connected.values()) node.remove()
    fetched.clear()
    connected.clear()
    lastConnect = -Infinity
    scrollWarmed = false
    scrollSpeed = 0
  })
}

// The build supplies just the connected scenes, keyed by their HTTPS origins.
function startPortfolio(home, scene, scenes) {
  const root = document.documentElement
  const dark = matchMedia('(prefers-color-scheme: dark)')
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const mobile = matchMedia('(max-width: 720px)')
  const canvas = document.querySelector('#winter-scene')
  const view = canvas.getContext('2d')
  const here = location.origin
  const current = scene(canvas, dark, true)
  let frame, last = -Infinity, arrival, departedTo, pending

  // A shared clock keeps the car and snow moving across document boundaries.
  function draw(now) {
    const time = still.matches ? 0 : (performance.timeOrigin + now) / 1000
    current.draw(time)
    if (!arrival) return
    const t = arrival.elapsed / arrival.ms
    if (t >= 1) {
      finish()
      return
    }
    if (!arrival.previous) return
    const { previous, buffer } = arrival
    previous.draw(time)
    const p = t * t * (3 - 2 * t)
    const { width, height } = canvas
    for (let y = 0; y < height; y += 4) {
      const edge = (y / 4 * 71) % 11 - 5
      const revealed = 4 * Math.floor((width / 4 + 12) * p - 6 + edge)
      const w = Math.min(width, width - revealed)
      const x = here === home ? 0 : width - w
      if (w > 0) view.drawImage(buffer, x, y, w, 4, x, y, w, 4)
    }
  }

  function tick(now) {
    // A slow first paint or a stalled tab must not consume the whole sweep.
    if (arrival) {
      arrival.elapsed += Math.min(40, Math.max(0, now - (arrival.last ?? now)))
      arrival.last = now
    }
    if (arrival || !current.fps || now - last >= 1000 / current.fps) {
      draw(now)
      last = now
    }
    frame = requestAnimationFrame(tick)
  }

  function finish() {
    arrival = null
    delete root.dataset.arrival
  }

  function resume() {
    cancelAnimationFrame(frame)
    if (document.hidden) return
    last = performance.now()
    draw(last)
    if (!still.matches) frame = requestAnimationFrame(tick)
  }

  function enter(origin) {
    finish()
    pending = null
    if (!still.matches && origin !== here && Object.hasOwn(scenes, origin)) {
      if (document.hidden) {
        pending = origin
        return
      }
      if (mobile.matches) {
        arrival = { origin, elapsed: 0, ms: 170 }
        root.dataset.arrival = 'soft'
      } else {
        const buffer = canvas.cloneNode(false)
        const previous = scenes[origin](buffer, dark, false)
        arrival = { origin, elapsed: 0, ms: 260, buffer, previous }
        root.dataset.arrival = 'pixel'
      }
    }
    resume()
  }

  // Restoring a page from the back/forward cache can send media events just
  // after pageshow. Repaint both sides without cancelling a fresh sweep.
  dark.addEventListener('change', () => {
    current.repaint()
    arrival?.previous?.repaint()
    resume()
  })
  mobile.addEventListener('change', () => {
    const mode = mobile.matches ? 'soft' : 'pixel'
    if (arrival && root.dataset.arrival !== mode) enter(arrival.origin)
  })
  still.addEventListener('change', () => {
    if (still.matches) {
      pending = null
      finish()
    }
    resume()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && arrival) {
      pending = arrival.origin
      finish()
    }
    if (!document.hidden && pending) enter(pending)
    else resume()
  })
  window.addEventListener('pagehide', () => { pending = null; cancelAnimationFrame(frame); finish() })
  window.addEventListener('pageshow', event => {
    if (event.persisted) enter(departedTo || source)
  })

  const navigation = performance.getEntriesByType('navigation')[0]
  // Keep the handoff within this navigation, even with referrers disabled.
  // Only accept a known scene. Strip the fragment without adding a history entry.
  const from = Object.keys(scenes).find(origin => location.hash === marker + new URL(origin).hostname)
  if (from) {
    try {
      history.replaceState({ ...history.state, portfolioFrom: from }, '', location.pathname + location.search)
    } catch { /* History may be unavailable in a sandboxed preview. */ }
  }
  const referrer = document.referrer && new URL(document.referrer).origin
  const source = navigation?.type === 'back_forward'
    ? history.state?.portfolioTo || history.state?.portfolioFrom || from || referrer
    : from || referrer
  enter(navigation?.type === 'reload' ? null : source)

  function destination(anchor) {
    return anchor && !anchor.hasAttribute('download') && !anchor.target &&
      anchor.origin !== here && Object.hasOwn(scenes, anchor.origin) &&
      anchor.href === anchor.origin + '/' ? anchor.origin : null
  }

  // Never delay navigation or override browser link handling.
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const anchor = event.target.closest('a[href]')
    departedTo = destination(anchor)
    if (departedTo) {
      const href = anchor.getAttribute('href')
      anchor.hash = marker + location.hostname
      setTimeout(() => anchor.setAttribute('href', href), 0)
    }
    if (departedTo || history.state?.portfolioTo) {
      try {
        history.replaceState({ ...history.state, portfolioTo: departedTo }, '')
      } catch { /* History may be unavailable in a sandboxed preview. */ }
    }
  })

  document.addEventListener('DOMContentLoaded', () => warmLinks(destination), { once: true })
}

startPortfolio("https://k8i.xyz", function createScene(canvas, dark, interactive) {
  const { width, height } = canvas;
  const view = canvas.getContext("2d");
  const scene = document.createElement("canvas");
  scene.width = width;
  scene.height = height;
  const ink = scene.getContext("2d");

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

  const slider = interactive ? document.querySelector("#opacity") : null;
  let elapsed = 0;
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
    elapsed = time;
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
    view.globalAlpha=(slider?.valueAsNumber ?? 65)/100;
    view.fillStyle="#100611";
    if(bright!==-1) view.fillRect(bright===0?139:37,40,88,51);
    view.globalAlpha=1;
  }

  if (slider) {
    const displays = [...document.querySelectorAll(".winter button")];
    displays.forEach((button, i) => button.addEventListener("click", () => {
      bright = bright === i ? -1 : i;
      displays.forEach((item, index) => item.setAttribute("aria-pressed", String(index === bright)));
      drawSnow(elapsed);
    }));
    slider.addEventListener("input", () => {
      document.querySelector("output").value = slider.value + "%";
      if (bright === -1) displays[0].click();
      else drawSnow(elapsed);
    });
  }

  drawDesk();
  return { draw: drawSnow, fps: 24, repaint: drawDesk };
}, {
"https://k8i.xyz": function createScene(canvas, dark) {
  const context = canvas.getContext("2d");
  const { width, height } = canvas;
  const landscape = document.createElement("canvas");
  landscape.width = width;
  landscape.height = height;
  const ink = landscape.getContext("2d");


  function seededRandom(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function silhouette(color, points) {
    ink.fillStyle = color;
    ink.beginPath();
    ink.moveTo(...points[0]);
    for (const point of points.slice(1)) ink.lineTo(...point);
    ink.closePath();
    ink.fill();
  }

  function pine(x, ground, size, color, snowColor) {
    const tip = ground - size;
    ink.fillStyle = color;
    ink.fillRect(x, tip, 1, size + 1);
    for (let row = 2; row < size - 1; row++) {
      const branch = Math.floor(row / 4);
      const depth = row % 4;
      const reach = Math.max(0, Math.floor(branch * .75 + depth * .72));
      ink.fillStyle = color;
      ink.fillRect(x - reach, tip + row, reach * 2 + 1, 1);
      if (depth === 1 && reach > 1) {
        ink.fillStyle = snowColor;
        ink.fillRect(x - reach, tip + row, reach, 1);
      }
    }
  }

  function drawLandscape() {
    const random = seededRandom(103);
    const colors = dark.matches
      ? ["#35121b", "#572733", "#7f4850", "#b27375", "#edb2a2", "#ffddc1"]
      : ["#461922", "#6e333e", "#99535d", "#c68484", "#f0b8a9", "#ffdfbf"];
    const [sky, shadow, rock, ridge, snow, frost] = colors;

    ink.fillStyle = sky;
    ink.fillRect(0, 0, width, height);
    for (let y = 0; y < 104; y += 2) {
      for (let x = (y / 2) % 2; x < width; x += 2) {
        if (random() < .035 + (y / 117) ** 3 * .85) {
          ink.fillStyle = shadow;
          ink.fillRect(x, y, 1, 1);
        }
      }
    }

    // The ridge and its exposed faces share vertices, like layers of a small print.
    silhouette(rock, [[0, 101], [25, 92], [40, 78], [48, 78], [64, 65], [82, 76],
      [96, 76], [118, 62], [131, 55], [151, 35], [161, 30], [172, 43], [178, 43],
      [191, 61], [205, 65], [219, 75], [233, 76], [264, 93], [264, 144], [0, 144]]);
    silhouette(snow, [[69, 98], [99, 80], [118, 62], [131, 55], [151, 35], [161, 30],
      [158, 43], [149, 51], [153, 54], [147, 61], [134, 64], [121, 76], [125, 78],
      [108, 84], [97, 95]]);
    silhouette(ridge, [[162, 33], [172, 43], [178, 43], [191, 61], [205, 65],
      [219, 75], [204, 72], [187, 68], [176, 55], [168, 56], [162, 49]]);
    silhouette(ridge, [[24, 93], [47, 79], [64, 65], [82, 76], [90, 78], [72, 78],
      [64, 72], [60, 80], [48, 82]]);
    silhouette(frost, [[119, 67], [151, 35], [161, 30], [155, 39], [140, 50], [132, 60]]);
    silhouette(shadow, [[0, 111], [36, 101], [62, 103], [93, 99], [130, 89], [158, 90],
      [184, 96], [218, 93], [246, 80], [264, 77], [264, 144], [0, 144]]);
    silhouette(ridge, [[0, 124], [29, 119], [59, 123], [94, 116], [117, 106], [154, 102],
      [181, 106], [220, 110], [264, 100], [264, 144], [0, 144]]);
    silhouette(snow, [[0, 132], [46, 128], [72, 132], [97, 129], [134, 118], [160, 119],
      [183, 128], [223, 125], [264, 112], [264, 144], [0, 144]]);
    silhouette(frost, [[0, 139], [44, 137], [83, 140], [135, 126], [158, 126], [192, 138],
      [232, 136], [264, 129], [264, 144], [0, 144]]);

    for (let index = 0; index < 1600; index++) {
      const x = Math.floor(random() * width);
      const y = Math.floor(78 + random() * (height - 78));
      ink.fillStyle = random() > .48 ? frost : shadow;
      ink.globalAlpha = .12 + random() * .24;
      ink.fillRect(x, y, random() > .9 ? 3 : 1, 1);
    }
    ink.globalAlpha = 1;

    for (let x = 4; x < 98; x += 3 + Math.floor(random() * 5)) {
      const ground = Math.round(119 - x * .13 + random() * 4);
      pine(x, ground, 4 + Math.round(random() * 7), shadow, ridge);
    }

    const foreground = [[11, 140, 28], [23, 132, 22], [31, 136, 13], [43, 128, 16],
      [208, 136, 13], [219, 135, 18], [232, 132, 26], [242, 128, 31], [254, 135, 42]];
    for (const [x, ground, size] of foreground) pine(x, ground, size, sky, snow);
  }

  const random = seededRandom(44);
  const flakes = Array.from({ length: 95 }, () => ({
    x: random() * width,
    y: random() * height,
    speed: 2 + random() * 8,
    phase: random() * 6,
    opacity: .25 + random() * .68,
    size: random() < .13 ? 2 : 1
  }));

  function drawSnow(time) {
    context.drawImage(landscape, 0, 0);
    context.fillStyle = "#fff2df";

    for (const flake of flakes) {
      const drift = Math.sin(time * .46 + flake.phase) * 3 - time * flake.speed * .27;
      const x = ((flake.x + drift) % width + width) % width;
      const y = (flake.y + time * flake.speed) % height;
      context.globalAlpha = flake.opacity;
      context.fillRect(Math.floor(x), Math.floor(y), flake.size, flake.size);
    }

    context.globalAlpha = 1;
  }

  drawLandscape();
  return { draw: drawSnow, repaint: drawLandscape };
}
})
}
mountPortfolio()
