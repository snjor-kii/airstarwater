// The wave solver uses square cells in the 1200:1754 coordinates of the original art.
function lagoonWaves() {
  const nx = 106, ny = 155;
  let curr = new Float32Array(nx * ny), prev = new Float32Array(curr.length);
  const decay = curr.map((_, i) => {
    const x = i % nx, y = Math.floor(i / nx);
    const edge = Math.min(x, nx - x - 1, y, ny - y - 1);
    return .994 - .15 * Math.max(0, 1 - edge / 9) ** 2;
  });
  const pixels = new Uint8Array(curr.length * 4);
  return {
    nx, ny, pixels,
    drop(x, y, strength, size = 2.25, direction) {
      const cx = x * (nx - 1), cy = y * (ny - 1), r = Math.ceil(size * 3.1);
      for (let j = Math.max(1, Math.floor(cy) - r); j <= Math.min(ny - 2, Math.ceil(cy) + r); j++) {
        for (let i = Math.max(1, Math.floor(cx) - r); i <= Math.min(nx - 2, Math.ceil(cx) + r); i++) {
          const dx = (i - cx) / size, dy = (j - cy) / size, d = dx * dx + dy * dy;
          const profile = direction ? (dx * direction[0] + dy * direction[1]) : 1 - d * .5;
          prev[j * nx + i] += strength * profile * Math.exp(-d * .5);
        }
      }
    },
    step() {
      // Isotropic nine-point Laplacian; the outer rows absorb returning waves.
      for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
        const i = y * nx + x, c = curr[i];
        const axes = curr[i - 1] + curr[i + 1] + curr[i - nx] + curr[i + nx];
        const diagonals = curr[i - nx - 1] + curr[i - nx + 1] + curr[i + nx - 1] + curr[i + nx + 1];
        const laplace = (4 * axes + diagonals - 20 * c) / 6;
        prev[i] = (c + (c - prev[i]) * decay[i] + .28 * laplace) * (decay[i] * .1 + .9);
      }
      [curr, prev] = [prev, curr];
    },
    pack() {
      for (let i = 0; i < curr.length; i++) {
        const dx = curr[i + 1] - curr[i - 1], dy = curr[i + nx] - curr[i - nx];
        pixels[i * 4] = Math.min(255, Math.max(0, 128 + (dx || 0) * 190));
        pixels[i * 4 + 1] = Math.min(255, Math.max(0, 128 + (dy || 0) * 190));
        pixels[i * 4 + 2] = Math.min(255, Math.max(0, 128 + curr[i] * 140));
        pixels[i * 4 + 3] = 255;
      }
    },
    clear() { curr.fill(0); prev.fill(0); },
  };
}

function createWaterSurface(sky, spots) {
  const surface = sky.querySelector('.water-surface');
  const art = sky.querySelector('.sky-art');
  const film = surface.querySelector('.water-film');
  const bed = surface.querySelector('.water-bed');
  const canvas = surface.querySelector('.water-over');
  const overlay = canvas.getContext('2d');
  const bg = bed.getContext('2d');
  const under = document.createElement('canvas');
  under.width = 336; under.height = 491;
  const seaLife = under.getContext('2d');
  const clearings = surface.querySelector('.water-clearings');
  const motionButton = sky.querySelector('.water-motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const svgs = spots.map(s => sky.querySelector(`.star[data-id="${s.id}"] svg`));
  const patches = spots.map(() => {
    const pool = document.createElement('div');
    pool.className = 'water-clearing'; pool.hidden = true; clearings.append(pool);
    return pool;
  });
  const waves = lagoonWaves();
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
  const smooth = n => (n = clamp(n), n * n * (3 - 2 * n));
  const lerp = (a, b, n) => a + (b - a) * n;
  let w = 1, h = 1, ar = 1.462, points = [], marks = spots.map(() => false);
  let gpu = null, paused = false, visible = true, frame = 0, last = 0, time = .43;
  let phase = null, impacts = [], nextDrop = 4.4, nextKiss = 7.5, carry = 0;
  let pointer = null, lastWake = 0;
  const isStill = () => paused || reduced.matches;
  const complete = () => marks.length > 0 && marks.every(Boolean);
  function radius(i) { return [.44, .405, .425][i] ?? .42; }
  function measure() {
    const b = sky.getBoundingClientRect();
    w = b.width || 1; h = b.height || 1; ar = h / w;
    points = svgs.map((svg, i) => {
      const r = svg?.getBoundingClientRect();
      return r?.width ? [(r.left + r.width / 2 - b.left) / w, (r.top + r.height / 2 - b.top) / h] : [spots[i].x / 100, spots[i].y / 100];
    });
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    for (const c of [canvas, bed, film]) {
      const scale = c === film ? Math.min(dpr, 1.12) : dpr;
      c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    }
    overlay?.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    bg?.setTransform(bed.width / w, 0, 0, bed.height / h, 0, 0);
    refresh();
  }
  function drop(x, y, strength, strong = false, size, direction) {
    if (gpu) waves.drop(x, y, strength, size, direction);
    impacts.push({x, y, strong, born: time});
    if (impacts.length > 24) impacts.shift();
  }
  function poolState(progress, finale) {
    return points.map(([x, y], i) => {
      if (!marks[i]) return [x, y, -1];
      if (phase?.index === i) {
        const far = Math.hypot(Math.max(x, 1 - x), Math.max(y, 1 - y) * ar);
        return [x, y, (finale ? far + .135 : radius(i)) * (1 - (1 - progress) ** (finale ? 1.12 : 1.8))];
      }
      return [x, y, radius(i)];
    });
  }
  function fallbackPools(poolData) {
    patches.forEach((el, i) => {
      const [x, y, r] = poolData[i];
      el.hidden = r <= 0;
      if (!el.hidden) {
        el.style.cssText = `--cx:${x*100}%;--cy:${y*100}%;--inner:${Math.max(0,r-.11)*w}px;--outer:${r*w}px;opacity:${smooth(r/.09)}`;
      }
    });
  }
  function clearAt(x, y, poolData) {
    return poolData.reduce((max, [px, py, r]) => Math.max(max, smooth((r - Math.hypot(px - x, (py - y) * ar)) / .12)), 0);
  }
  function flight(i) {
    const pose = LagoonScene.flight(i, time);
    if (i === 1) {
      const along = clamp((time - (nextKiss - 9.4)) / .9);
      const dip = Math.sin(Math.PI * along);
      pose.y += .036 * dip;
      pose.roll += .16 * dip;
    }
    return pose;
  }
  function raindrop() {
    return {x: .12 + .75 * (.5 + .5 * Math.sin(nextDrop * 1.89)),
            y: .35 + .52 * (.5 + .5 * Math.cos(nextDrop * 1.22))};
  }
  function draw(now, dt = 0) {
    const finale = complete();
    const age = phase ? (now - phase.born) / 1000 : 0;
    const progress = phase ? clamp((age - .07) / phase.duration) : 1;
    const finished = finale && (!phase || progress >= 1);
    surface.hidden = finished;
    if (sky.classList.contains('water-complete') !== finished) sky.classList.toggle('water-complete', finished);
    motionButton.hidden = finished || reduced.matches;
    if (finished) { phase = null; impacts = []; waves.clear(); return false; }
    if (!isStill()) {
      time += dt;
      if (phase && !phase.echoed && age > .32) {
        phase.echoed = true;
        const [x, y] = points[phase.index];
        if (gpu) waves.drop(x, y, -.79, 3.35);
        if (finale) points.forEach(([px, py], i) => { if (i !== phase.index) drop(px, py, .61, false, 2.4); });
      }
      if (!phase && time > nextDrop) {
        const {x, y} = raindrop();
        if (clearAt(x, y, poolState(1, false)) < .45) drop(x, y, .34);
        nextDrop = time + 4.3 + 2.2 * (.5 + .5 * Math.sin(time));
      }
      if (!phase && time > nextKiss) {
        nextKiss = time + 9;
        const {x, y} = flight(1);
        if (clearAt(x, y, poolState(1, false)) < .25) drop(x, y + .028, .29);
      }
      if (gpu) {
        carry += dt;
        while (carry >= 1 / 120) { waves.step(); carry -= 1 / 120; }
      }
    }
    const poolData = poolState(progress, finale);
    const finish = finale ? smooth((progress - .74) / .26) : 0;
    if (seaLife) LagoonScene.underwater(seaLife, under.width, under.height, time);
    if (gpu) {
      waves.pack();
      gpu.draw(poolData, time, ar, finish);
    } else {
      if (bg) LagoonScene.fallbackBed(bg, w, h, time, under);
      fallbackPools(poolData);
      bed.style.opacity = 1 - finish;
    }
    if (overlay) {
      impacts = impacts.filter(e => time - e.born < 2.6);
      overlay.clearRect(0, 0, w, h);
      if (!isStill()) impacts.forEach(e => LagoonScene.ripple(overlay, w, h, e, time, gpu, 1 - finish));
      if (!phase && !isStill() && nextDrop - time < .47) {
        const {x, y} = raindrop();
        LagoonScene.fallingDrop(overlay, w, h, x, y, clamp(1 - (nextDrop - time) / .47), 1 - clearAt(x, y, poolData));
      }
      for (let i = 2; i >= 0; i--) {
        let pose = flight(i);
        let alpha = [1, .84, .76][i] * (1 - finish) * (1 - .85 * clearAt(pose.x, pose.y, poolData));
        // The last live butterfly meets the one painted into the original art.
        if (finale && i === 0) {
          const home = smooth((progress - .08) / .86), start = phase.home;
          pose = {x: lerp(start.x, .298, home) + .072 * Math.sin(Math.PI * home), y: lerp(start.y, .206, home) - .092 * Math.sin(Math.PI * home),
            roll: lerp(start.roll, -.32, home), scale: lerp(1, .9, home)};
          alpha = 1 - smooth((progress - .82) / .18);
        }
        if (alpha <= .008) continue;
        LagoonScene.butterfly(overlay, w, h, pose, i, time, alpha * .24, true);
        LagoonScene.butterfly(overlay, w, h, pose, i, time, alpha, false);
      }
    }
    if (progress >= 1) phase = null;
    return !isStill();
  }
  function tick(now) {
    if (now - last < 32) { frame = requestAnimationFrame(tick); return; }
    const dt = Math.min(.042, (now - last) / 1000);
    last = now;
    frame = visible && !document.hidden && draw(now, dt) ? requestAnimationFrame(tick) : 0;
  }
  function refresh() {
    cancelAnimationFrame(frame); frame = 0;
    last = performance.now();
    if (points.length && draw(last) && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function settle() {
    if (!phase) return;
    phase = null;
    refresh();
  }
  function sync(starsState, id) {
    marks = spots.map(s => !!starsState[s.id]);
    const index = spots.findIndex(s => s.id === id);
    if (index < 0) { waves.clear(); impacts = []; carry = 0; }
    const finale = complete();
    const duration = finale ? 2.23 : 1.48;
    phase = index < 0 || isStill() ? null : {index, duration, born: performance.now(), home: LagoonScene.flight(0, time), echoed: false};
    if (phase) drop(...points[index], finale ? 2.25 : 1.85, true, 2.05);
    refresh();
    return isStill() ? {reveal: 420, hold: 0} : {reveal: duration * 1000 + 70, hold: finale ? 850 : 250};
  }
  function disturb(e, force, direction) {
    if (surface.hidden || isStill() || e.target.closest('button')) return;
    const r = sky.getBoundingClientRect();
    const x = (e.clientX - r.left) / w, y = (e.clientY - r.top) / h;
    if (x <= 0 || x >= 1 || y <= 0 || y >= 1) return;
    if (clearAt(x, y, poolState(1, complete())) < .78) drop(x, y, force, false, 1.85, direction);
  }
  sky.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
    pointer = {id: e.pointerId, x: e.clientX, y: e.clientY};
    lastWake = performance.now(); disturb(e, .98);
  });
  sky.addEventListener('pointermove', e => {
    if (pointer?.id !== e.pointerId || !e.buttons) return;
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    const dist = Math.hypot(dx, dy);
    const now = performance.now();
    if (dist > 9 && now - lastWake > 48) {
      lastWake = now; pointer = {id: e.pointerId, x: e.clientX, y: e.clientY};
      disturb(e, Math.min(.68, .19 + dist / 92), [dx / dist, dy / dist]);
    }
  });
  for (const type of ['pointercancel', 'pointerup', 'pointerleave']) sky.addEventListener(type, () => { pointer = null; });
  function motionChanged() {
    if (isStill()) { phase = null; impacts = []; waves.clear(); }
    motionButton.setAttribute('aria-pressed', String(paused));
    motionButton.title = paused ? '播放水面动效' : '暂停水面动效';
    refresh();
  }
  motionButton.onclick = () => { paused = !paused; motionChanged(); };
  motionButton.setAttribute('aria-pressed', 'false');
  reduced.addEventListener?.('change', motionChanged);
  document.addEventListener('visibilitychange', refresh);
  measure();
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(sky);
  else window.addEventListener('resize', measure);
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting; refresh();
  }).observe(sky);

  function useFallback() { gpu = null; film.hidden = true; clearings.hidden = false; bed.hidden = false; refresh(); }
  async function prepare() {
    if (location.protocol === 'file:' || spots.length !== 3) return;
    try {
      await art.decode();
      gpu = lagoonOptics(film, art, under, waves);
      if (!gpu) return;
      bed.hidden = true; clearings.hidden = true; film.hidden = false; refresh();
    } catch (error) { console.warn('Water optics unavailable; using canvas.', error); useFallback(); }
  }
  film.addEventListener('webglcontextlost', e => { e.preventDefault(); useFallback(); });
  film.addEventListener('webglcontextrestored', prepare);
  prepare();
  return {sync, settle};
}

function lagoonOptics(canvas, art, under, waves) {
  const gl = canvas.getContext('webgl', {alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'low-power'});
  if (!gl) return null;
  const vertex = 'attribute vec2 xy; varying vec2 uv; void main(){uv=vec2(xy.x*.5+.5,.5-xy.y*.5); gl_Position=vec4(xy,0.,1.);}';
  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D painting, displacement, underwater;
    uniform vec3 pools[3];
    uniform float time, aspect, finish;

    // Two crossing wave trains bend a second train into fine strings of light.
    // Breaking their symmetry keeps the reflected sky from reading as a tile.
    vec2 swell(vec2 p, float t) {
      return vec2(
        sin(17.*p.y+2.5*sin(p.x*5.-t)+p.x*4.+t*1.23),
        cos(25.*p.y-p.x*9.+1.8*sin(p.x*7.+p.y*2.+t*.6)-t*.95)
      );
    }
    float net(vec2 p, float t) {
      vec2 v = p * mat2(.97,-.23,.23,.97);
      v += .11*vec2(sin(v.y*3.2+t*.36),cos(v.x*3.6-t*.28));
      v += .045*vec2(cos(v.y*6.7-v.x*2.1-t*.71),sin(v.x*8.+v.y*3.+t*.58));
      float a = sin(v.x*19. + 1.16*cos(v.y*9. - t*.57)) + .63*cos(v.y*27. + v.x*7. + t*.79);
      return .038 / (.101 + abs(a));
    }
    float hash(vec2 p) { return fract(sin(dot(p,vec2(12.9898,78.233))) * 43758.5453); }

    void main() {
      vec2 ratio = vec2(1., aspect);
      vec2 p = uv * ratio;
      float t = time * .67;
      vec3 field = (texture2D(displacement, uv).rgb - vec3(128./255.)) * 1.5;
      vec2 drift = swell(p,t);
      vec2 normal = field.xy + drift * .039;
      vec2 refractAt = normal * vec2(.058, .058 / aspect);
      vec2 floorPos = p + normal*.12;

      // Shallow mint light turns into muted ultramarine in the deeper right corner.
      float depth = smoothstep(.02,1.12,uv.y*.77+uv.x*.26);
      float windowLight = exp(-1.7*length((uv-vec2(.11,.015))*vec2(.97,1.65)));
      float cloud = .5+.5*sin(p.x*5.5+p.y*4.2+1.7*cos(p.y*6.-p.x*3.+t*.30)+t*.28);
      float wash = .5+.5*sin(p.x*15.-p.y*9.+2.3*sin(p.y*10.+p.x*3.1-t*.57));
      vec3 col = mix(vec3(.61,.83,.865), vec3(.16,.43,.65), depth);
      col = mix(col, vec3(.89,.965,.967), windowLight*.88);
      col += vec3(.085,.135,.123)*cloud*(.35+.65*depth);
      col -= vec3(.020,.041,.042)*(1.-wash)*smoothstep(.06,.48,uv.y);
      float rays = sin((uv.x-.15)/(uv.y+.24)*9.+t*.24+cos(uv.x*4.-t*.29));
      col += vec3(.073,.102,.074)*pow(.5+.5*rays,3.)*exp(-uv.y*2.25);

      float shallow = smoothstep(.07,.32,uv.y)*mix(.85,.39,depth);
      float glow = .66*net(floorPos, t) + .34*net(floorPos*1.48+vec2(3.7,1.), t*1.17);
      col += vec3(.43,.64,.59)*glow*shallow;
      vec4 life = texture2D(underwater, uv + refractAt*1.2);
      col = mix(col, life.rgb * mix(.91,1.09,glow), life.a*.94);

      float show = 0., rim = 0.;
      for (int i=0; i<3; i++) {
        vec3 pool = pools[i];
        vec2 delta = (uv-pool.xy)*ratio;
        float dist = length(delta);
        float wobble = .014*sin(p.x*20.+p.y*7.+t*.49) + .011*sin(p.y*26.-p.x*14.-t*.51);
        float edge = dist + wobble + clamp(field.z, -.37, .37) * .055;
        float feather = max(.027,min(.105,pool.z*.45));
        float clear = smoothstep(0.,feather,pool.z-edge) * smoothstep(0.,.065,pool.z);
        show = max(show, clear);
        float band = (edge-pool.z+feather*.29)/.015;
        float gleam = .47+.30*cos(p.x*10.+p.y*13.-t*.63)+.23*cos(p.x*27.-p.y*8.+t*1.08);
        rim = max(rim, exp(-band*band)*gleam*smoothstep(.022,.12,pool.z));
      }
      vec3 ink = texture2D(painting, clamp(uv+refractAt*(1.-show*.87),.001,.999)).rgb;
      col = mix(col, ink, show);
      col += vec3(.54,.83,.81)*rim*(1.-show)*.56;
      float glint = dot(field.xy,vec2(-.68,-.735));
      float crest = max(glint-.012, 0.);
      float trough = max(-glint-.008, 0.);
      col *= 1.-min(.22,trough*.54)*(1.-show*.73);
      col += vec3(.58,.89,.86)*min(.28,crest*.68)*(1.-show*.56);
      col += (hash(gl_FragCoord.xy)-.5)*.015;
      col = mix(col, texture2D(painting,uv).rgb,finish);
      gl_FragColor = vec4(col,1.);
    }`;
  function shader(kind, source) {
    const s = gl.createShader(kind);
    gl.shaderSource(s, source); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const msg = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(msg);
    }
    return s;
  }
  const program = gl.createProgram();
  const v = shader(gl.VERTEX_SHADER, vertex), f = shader(gl.FRAGMENT_SHADER, fragment);
  gl.attachShader(program, v); gl.attachShader(program, f); gl.linkProgram(program);
  gl.deleteShader(v); gl.deleteShader(f);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(program, 'xy');
  gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['painting','displacement','underwater','time','aspect','finish','pools[0]']
    .map(name => [name, gl.getUniformLocation(program, name)]));
  for (const [i, name] of ['painting','displacement','underwater'].entries()) {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(u[name], i);
    if (i === 1) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,waves.nx,waves.ny,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,i === 0 ? art : under);
  }
  const packed = new Float32Array(9);
  return {draw(pools, time, aspect, finish) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE1);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,waves.nx,waves.ny,gl.RGBA,gl.UNSIGNED_BYTE,waves.pixels);
    gl.activeTexture(gl.TEXTURE2);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,under);
    pools.forEach((p,i) => packed.set(p,i*3)); gl.uniform3fv(u['pools[0]'],packed);
    gl.uniform1f(u.time,time); gl.uniform1f(u.aspect,aspect); gl.uniform1f(u.finish,finish);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }};
}
