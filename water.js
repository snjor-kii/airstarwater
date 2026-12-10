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
    drop(x, y, strength, size, direction) {
      const cx = x * (nx - 1), cy = y * (ny - 1), r = Math.ceil(size * 3.1);
      for (let j = Math.max(1, Math.floor(cy) - r); j <= Math.min(ny - 2, Math.ceil(cy) + r); j++) {
        for (let i = Math.max(1, Math.floor(cx) - r); i <= Math.min(nx - 2, Math.ceil(cx) + r); i++) {
          const dx = (i - cx) / size, dy = (j - cy) / size, d = dx * dx + dy * dy;
          const profile = direction ? (dx * direction[0] + dy * direction[1]) * 1.4 : 1 - d * .5;
          const displace = strength * profile * Math.exp(-d * .5);
          const k = j * nx + i;
          curr[k] += displace;
          prev[k] += displace;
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
      const encode = n => Math.max(0, Math.min(255, Math.round(128 + n * 170)));
      pixels.fill(128);
      for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
        const i = y * nx + x, l = curr[i-1], r = curr[i+1], u = curr[i-nx], d = curr[i+nx];
        const dx = r - l, dy = d - u, soft = 1 / (1 + .8 * Math.hypot(dx, dy));
        pixels[i * 4] = encode(dx * soft);
        pixels[i * 4 + 1] = encode(dy * soft);
        pixels[i * 4 + 2] = encode(l + r + u + d - curr[i] * 4);
        pixels[i * 4 + 3] = encode(curr[i]);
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
  const shade = surface.querySelector('.water-shade');
  const reflection = document.createElement('canvas');
  reflection.width = 336; reflection.height = 491;
  LagoonScene.paintWater(reflection.getContext('2d'), reflection.width, reflection.height);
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
  const paintFallback = bg && lagoonCanvas(bg, shade, reflection, waves);
  const step = 1 / 120;
  const fall = .30;
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
  const smooth = n => (n = clamp(n), n * n * (3 - 2 * n));
  const lerp = (a, b, n) => a + (b - a) * n;
  let w = 1, h = 1, ar = 1.462, points = [], marks = spots.map(() => false);
  let gpu = null, paused = false, visible = true, frame = 0, last = 0, time = .43;
  let phase = null, splashes = [], force = [], nextDrop = 1.33, nextKiss = 7.5, carry = 0, simTime = time;
  let pointer = null, lastWake = 0, touched = false;
  const isStill = () => paused || reduced.matches;
  const complete = () => marks.length > 0 && marks.every(Boolean);
  function radius(i) { return [.49, .46, .485][i] ?? .47; }
  function measure() {
    const b = sky.getBoundingClientRect();
    w = b.width || 1; h = b.height || 1; ar = h / w;
    points = svgs.map((svg, i) => {
      const r = svg?.getBoundingClientRect();
      return r?.width ? [(r.left + r.width / 2 - b.left) / w, (r.top + r.height / 2 - b.top) / h] : [spots[i].x / 100, spots[i].y / 100];
    });
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    for (const c of [canvas, bed, shade, film]) {
      const scale = c === film ? Math.min(dpr, 1.12) : dpr;
      c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    }
    overlay?.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    bg?.setTransform(bed.width / w, 0, 0, bed.height / h, 0, 0);
    refresh();
  }
  function push(x, y, amplitude, size, delay = 0, direction) {
    force.push({x, y, amplitude: amplitude / 4, size, direction, at: simTime + delay, remaining: 4});
  }
  function land(x, y, strength, splash = false, delay = 0) {
    const size = 1.95 + .66 * strength;
    push(x, y, -strength, size, delay);
    push(x, y, strength * .56, size * .94, delay + .17);
    push(x, y, -strength * .25, size * .81, delay + .39);
    if (splash) {
      const paths = LagoonScene.splashPaths(strength);
      splashes.push({x, y, paths, born: time + delay});
      if (strength >= 1) for (const path of paths.slice(-2)) {
        const reach = .006 + path.reach;
        push(x + path.dx * reach, y + path.dy * reach / ar, -.057 * strength, 1.45, delay + path.time);
      }
    }
  }
  function quiet() {
    waves.clear(); splashes = []; force = []; carry = 0; simTime = time;
  }
  function poolState(progress, finale) {
    return points.map(([x, y], i) => {
      if (!marks[i]) return [x, y, -1];
      if (phase?.index === i) {
        const far = Math.hypot(Math.max(x, 1 - x), Math.max(y, 1 - y) * ar);
        const reach = finale ? far + .27 : radius(i);
        return [x, y, reach * (1 - (1 - progress) ** (finale ? 1.24 : 1.65))];
      }
      return [x, y, radius(i)];
    });
  }
  function fallbackPools(poolData, exposure, finish) {
    patches.forEach((el, i) => {
      const [x, y, r] = poolData[i];
      el.hidden = r <= 0;
      if (!el.hidden) {
        el.style.cssText = `--cx:${x*100}%;--cy:${y*100}%;--inner:${Math.max(0,r-.21)*w}px;--outer:${r*w}px;opacity:${exposure * smooth(r/.12)}`;
      }
    });
    surface.style.setProperty('--open', finish);
  }
  function clearAt(x, y, poolData) {
    return poolData.reduce((max, [px, py, r]) => Math.max(max, smooth((r - Math.hypot(px - x, (py - y) * ar)) / .20)), 0);
  }
  function flight(i) {
    const pose = LagoonScene.flight(i, time);
    if (i === 1) {
      const along = clamp((time - nextKiss + .41) / .82);
      const dip = Math.sin(Math.PI * along);
      pose.y += .036 * dip;
      pose.roll += .16 * dip;
    }
    return pose;
  }
  function raindrop() {
    return {x: .16 + .68 * (.5 + .5 * Math.sin(nextDrop * 3.82)),
            y: .34 + .46 * (.5 + .5 * Math.cos(nextDrop * 1.11))};
  }
  function draw(now, dt = 0) {
    const finale = complete();
    const age = phase ? (now - phase.born) / 1000 : 0;
    const progress = phase ? clamp((age - fall) / phase.duration) : 1;
    const finished = finale && (!phase || progress >= 1);
    surface.hidden = finished;
    if (sky.classList.contains('water-complete') !== finished) sky.classList.toggle('water-complete', finished);
    motionButton.hidden = finished || reduced.matches;
    if (finished) { phase = null; quiet(); return false; }
    if (!isStill()) {
      time += dt;
      if (phase && !phase.landed && age >= fall) {
        phase.landed = true;
        const [x, y] = points[phase.index];
        land(x, y, finale ? 1.57 : 1.25, true);
        if (finale) points.forEach(([px, py], i) => {
          if (i !== phase.index) land(px, py, .49, false, .34 + .075 * i);
        });
      }
      if (!phase && time > nextDrop) {
        const {x, y} = raindrop();
        land(x, y, .48 + .11 * Math.sin(time), true);
        nextDrop = time + 3.4 + 1.7 * (.5 + .5 * Math.sin(time));
      }
      if (!phase && !touched && time >= nextKiss) {
        touched = true;
        const {x, y} = flight(1);
        if (clearAt(x, y, poolState(1, false)) < .68) land(x, y + .012, .25);
      }
      if (time > nextKiss + .41) {
        nextKiss = time + 9;
        touched = false;
      }
      carry += dt;
      while (carry >= step) {
        for (let i = force.length - 1; i >= 0; i--) {
          const impulse = force[i];
          if (simTime < impulse.at) continue;
          waves.drop(impulse.x, impulse.y, impulse.amplitude, impulse.size, impulse.direction);
          if (--impulse.remaining === 0) force.splice(i, 1);
        }
        waves.step(); carry -= step; simTime += step;
      }
    }
    const poolData = poolState(progress, finale);
    const count = marks.filter(Boolean).length;
    const levels = [0, .73, .91, 1];
    const exposure = phase ? lerp(levels[count - 1], levels[count], smooth(progress * 2.2)) : levels[count];
    const finish = finale ? smooth((progress - .69) / .31) : 0;
    if (seaLife) LagoonScene.underwater(seaLife, under.width, under.height, time);
    waves.pack();
    if (gpu) {
      gpu.draw(poolData, ar, exposure, finish);
    } else {
      paintFallback?.(w, h, under, finish);
      fallbackPools(poolData, exposure, finish);
    }
    if (overlay) {
      splashes = splashes.filter(e => time - e.born < .41);
      overlay.clearRect(0, 0, w, h);
      if (!isStill()) splashes.forEach(e => LagoonScene.splash(overlay, w, h, e, time, 1 - finish));
      if (phase && age < fall) {
        LagoonScene.fallingDrop(overlay, w, h, ...points[phase.index], clamp(age / fall), 1, true);
      } else if (!phase && !isStill() && nextDrop - time < .51) {
        const {x, y} = raindrop();
        LagoonScene.fallingDrop(overlay, w, h, x, y, clamp(1 - (nextDrop - time) / .51), .86, false);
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
        LagoonScene.butterfly(overlay, w, h, pose, i, time, alpha * .11, true);
        LagoonScene.butterfly(overlay, w, h, pose, i, time, alpha, false);
      }
    }
    if (progress >= 1) phase = null;
    return !isStill();
  }
  function tick(now) {
    if (now - last < (gpu ? 15 : 32)) { frame = requestAnimationFrame(tick); return; }
    const dt = Math.min(.055, (now - last) / 1000);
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
    if (index < 0) { quiet(); nextDrop = time + .90; }
    const finale = complete();
    const duration = finale ? 2.02 : 1.43;
    phase = index < 0 || isStill() ? null : {index, duration, born: performance.now(), home: LagoonScene.flight(0, time), landed: false};
    if (phase) nextDrop = Math.max(nextDrop, time + duration + fall + .77);
    refresh();
    return isStill() ? {reveal: 420, hold: 0} : {reveal: (duration + fall) * 1000, hold: finale ? 950 : 200};
  }
  function disturb(clientX, clientY, pressure, direction) {
    const r = sky.getBoundingClientRect();
    const x = (clientX - r.left) / w, y = (clientY - r.top) / h;
    if (x <= 0 || x >= 1 || y <= 0 || y >= 1) return;
    if (direction) push(x, y, pressure, 2.3, 0, direction);
    else land(x, y, pressure, true);
  }
  sky.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('button') || surface.hidden || isStill()) return;
    pointer = {id: e.pointerId, x: e.clientX, y: e.clientY};
    lastWake = performance.now(); disturb(e.clientX, e.clientY, .99);
  });
  sky.addEventListener('pointermove', e => {
    if (pointer?.id !== e.pointerId || !e.buttons || surface.hidden || isStill()) return;
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    const dist = Math.hypot(dx, dy);
    const now = performance.now();
    if (dist > 5 && now - lastWake > 30) {
      const n = Math.min(8, Math.ceil(dist / 7));
      const direction = [dx / dist, dy / dist];
      const pressure = Math.min(.35, .13 + dist / 140);
      for (let j = 1; j <= n; j++) disturb(pointer.x + dx*j/n, pointer.y + dy*j/n, pressure, direction);
      lastWake = now; pointer = {id: e.pointerId, x: e.clientX, y: e.clientY};
    }
  });
  for (const type of ['pointercancel', 'pointerup', 'pointerleave']) sky.addEventListener(type, () => { pointer = null; });
  function motionChanged() {
    if (isStill()) { pointer = null; phase = null; quiet(); }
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

  function useFallback() { gpu = null; film.hidden = true; clearings.hidden = false; bed.hidden = false; shade.hidden = false; refresh(); }
  async function prepare() {
    if (location.protocol === 'file:' || spots.length !== 3) return;
    try {
      await art.decode();
      gpu = lagoonOptics(film, art, under, reflection, waves);
      if (!gpu) return;
      bed.hidden = true; shade.hidden = true; clearings.hidden = true; film.hidden = false; refresh();
    } catch (error) { console.warn('Water optics unavailable; using canvas.', error); useFallback(); }
  }
  film.addEventListener('webglcontextlost', e => { e.preventDefault(); useFallback(); });
  film.addEventListener('webglcontextrestored', prepare);
  prepare();
  return {sync, settle};
}

// Canvas keeps the same moving slopes when WebGL is unavailable. The clearings
// stay in CSS so an index.html file opened directly can still use the painting.
function lagoonCanvas(ctx, shade, reflection, waves) {
  const light = document.createElement('canvas');
  light.width = waves.nx; light.height = waves.ny;
  const low = light.getContext('2d');
  const target = shade.getContext('2d');
  if (!low || !target) return null;
  const colors = low.createImageData(waves.nx, waves.ny);
  return (w, h, under, finish) => {
    ctx.drawImage(reflection, 0, 0, w, h);
    ctx.drawImage(under, 0, 0, w, h);
    for (let i = 0; i < waves.pixels.length; i += 4) {
      const x = (waves.pixels[i]-128)/170, y = (waves.pixels[i+1]-128)/170, curve = (waves.pixels[i+2]-128)/170;
      const light = (-.43 * x - .90 * y) * 2.6 - curve * 1.48;
      colors.data[i] = light > 0 ? 239 : 34;
      colors.data[i+1] = light > 0 ? 249 : 56;
      colors.data[i+2] = light > 0 ? 253 : 87;
      colors.data[i+3] = 255 * Math.min(light > 0 ? .52 : .37, Math.abs(light) * (light > 0 ? .89 : .66)) * (1 - finish);
    }
    low.putImageData(colors, 0, 0);
    target.clearRect(0, 0, shade.width, shade.height);
    target.drawImage(light, 0, 0, shade.width, shade.height);
  };
}

function lagoonOptics(canvas, art, under, reflection, waves) {
  const gl = canvas.getContext('webgl', {alpha: false, depth: false, stencil: false, antialias: false});
  if (!gl) return null;
  const vertex = 'attribute vec2 xy; varying vec2 uv; void main(){uv=vec2(xy.x*.5+.5,.5-xy.y*.5); gl_Position=vec4(xy,0.,1.);}';
  const fragment = `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D painting, displacement, underwater, reflection;
    uniform vec3 pools[3];
    uniform float aspect, exposure, finish;

    void main() {
      vec4 wave = (texture2D(displacement, uv) * 255. - 128.) / 170.;
      vec2 ratio = vec2(1., aspect);
      vec2 warp = clamp(wave.xy * .106, vec2(-.032), vec2(.032)) / ratio;
      vec2 displaced = uv + warp;
      vec3 color = texture2D(reflection, displaced).rgb;
      vec4 life = texture2D(underwater, uv + warp * 1.28);
      color = mix(color, life.rgb, life.a * .86);

      // A broad transition in depth under the wave, without an edge overlay.
      float show = 0.;
      for (int i=0; i<3; i++) {
        vec3 pool = pools[i];
        vec2 fromStar = (uv + warp * .52 - pool.xy) * ratio;
        float dist = length(fromStar);
        float edge = dist + .014 * sin(14.*uv.x + 16.*uv.y) + .018 * wave.w;
        float feather = min(.215, max(.063, pool.z*.75));
        float opening = smoothstep(-.018, feather, pool.z-edge) * smoothstep(.01,.14,pool.z);
        show = max(show, opening);
      }
      vec3 ink = texture2D(painting, displaced).rgb;
      color = mix(color, ink, show * exposure);
      // One light across the surface: a bright shoulder above a shaded slope.
      float strike = dot(wave.xy,vec2(-.43,-.90)) * 2.6 - wave.z * 1.48;
      color = mix(color, vec3(.133,.22,.34), min(.37,max(0.,-strike)*.66));
      color = mix(color, vec3(.937,.977,.993), min(.52,max(0.,strike)*.89));
      color = mix(color, texture2D(painting,uv).rgb,finish);
      gl_FragColor = vec4(color,1.);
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
  const u = Object.fromEntries(['painting','displacement','underwater','reflection','aspect','exposure','finish','pools[0]']
    .map(name => [name, gl.getUniformLocation(program, name)]));
  for (const [i, name] of ['painting','displacement','underwater','reflection'].entries()) {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(u[name], i);
    if (i === 1) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,waves.nx,waves.ny,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,i === 0 ? art : i === 2 ? under : reflection);
  }
  const packed = new Float32Array(9);
  return {draw(pools, aspect, exposure, finish) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE1);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,waves.nx,waves.ny,gl.RGBA,gl.UNSIGNED_BYTE,waves.pixels);
    gl.activeTexture(gl.TEXTURE2);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,under);
    pools.forEach((p,i) => packed.set(p,i*3)); gl.uniform3fv(u['pools[0]'],packed);
    gl.uniform1f(u.aspect,aspect); gl.uniform1f(u.exposure,exposure); gl.uniform1f(u.finish,finish);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }};
}
