// One surface, in the coordinates of the original illustration, underneath the UI.
// The photograph provides the reflections; a moving normal bends both it and the art.
function createWaterSurface(sky, spots) {
  const surface = sky.querySelector('.water-surface');
  const canvas = surface.querySelector('canvas');
  const clearings = surface.querySelector('.water-clearings');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const stars = spots.map(s => sky.querySelector(`.star[data-id="${s.id}"] svg`));
  const pools = spots.map(() => {
    const pool = document.createElement('div');
    pool.className = 'water-clearing'; clearings.append(pool);
    return pool;
  });
  const rings = Array.from({ length: 3 }, () => {
    const ring = document.createElement('i');
    ring.className = 'water-rings'; ring.hidden = true; clearings.append(ring);
    return ring;
  });
  let marks = spots.map(() => false), centers = [], width = 1, height = 1;
  let pulse = null, gpu = null, frame = 0, first = performance.now(), lastDraw = -Infinity;
  let inView = true;
  function measure() {
    const b = sky.getBoundingClientRect();
    width = b.width || 1; height = b.height || 1;
    centers = stars.map((star,i) => {
      const r = star.getBoundingClientRect();
      return r.width ? [(r.left + r.width/2 - b.left)/width, (r.top + r.height/2 - b.top)/height]
        : [spots[i].x/100, spots[i].y/100];
    });
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width*dpr); canvas.height = Math.round(height*dpr);
    refresh();
  }
  // Distances below are measured in illustration widths, so waves remain round
  // on a tall phone. The final wave has enough travel to reach the farthest corner.
  const clamp = x => Math.min(1, Math.max(0,x));
  function draw(now) {
    const age = pulse ? clamp((now-pulse.born)/pulse.length) : 1;
    const full = marks.every(Boolean);
    if (full && age >= 1) {
      surface.hidden = true; sky.classList.add('water-complete');
      pulse = null; return false;
    }
    surface.hidden = false; sky.classList.remove('water-complete');
    const ar = height/width;
    const local = .50;
    const poolData = centers.map(([x,y],i) => {
      let radius = local;
      if (pulse && i === pulse.id) {
        const far = Math.hypot(Math.max(x,1-x),Math.max(y,1-y)*ar);
        radius = (full ? far+.30 : local) * (1-Math.pow(1-age,1.38));
      }
      return [x,y,marks[i] ? radius : -1];
    });
    const pass = pulse ? pulse.id : -1;
    // The clearing settles early. The last few ripples continue past its edge.
    const travel = pass < 0 ? -1 : poolData[pass][2] + (full ? 0 : .38)*age;
    const time = still.matches ? 0 : Math.min(Math.max(0,(now-first)/1000),4.6);
    if (gpu) {
      gpu.draw(poolData, pass, travel, age, time, ar);
    } else {
      pools.forEach((pool,i) => {
        const [x,y,r] = poolData[i];
        pool.hidden = r <= 0;
        pool.style.cssText = `--cx:${x*100}%;--cy:${y*100}%;--inner:${Math.max(0,r-.19)*width}px;--outer:${Math.max(.001,r)*width}px;opacity:${clamp(r/.15)}`;
      });
      rings.forEach((ring,i) => {
        const r = travel-i*.048;
        ring.hidden = pass < 0 || r <= 0 || age >= 1;
        if (!ring.hidden) {
          const [x,y] = centers[pass];
          ring.style.cssText = `left:${x*100}%;top:${y*100}%;width:${2*r*width}px;height:${2*r*width}px;opacity:${(1-age)*(1-i*.17)}`;
        }
      });
    }
    if (age === 1) pulse = null;
    return !!pulse || (gpu && !still.matches && now-first < 4600);
  }
  function tick(now) {
    frame = 0;
    if (!inView || document.hidden) return;
    if (now-lastDraw < 30) { frame = requestAnimationFrame(tick); return; }
    lastDraw = now;
    if (draw(now)) frame = requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frame); frame = 0;
    if (centers.length && draw(performance.now()) && !document.hidden && inView)
      frame = requestAnimationFrame(tick);
  }
  function sync(starsState, id) {
    marks = spots.map(s => !!starsState[s.id]);
    const i = spots.findIndex(s => s.id === id);
    const length = marks.every(Boolean) ? 2500 : 1750;
    pulse = i < 0 || still.matches ? null : {id:i, born:performance.now(), length};
    refresh();
    return still.matches ? 450 : length + (marks.every(Boolean) ? 950 : 300);
  }

  measure();
  new ResizeObserver(measure).observe(sky);
  new IntersectionObserver(([v]) => { inView = v.isIntersecting; refresh(); }).observe(sky);
  document.addEventListener('visibilitychange', refresh);
  still.addEventListener?.('change', () => { if (still.matches) pulse = null; refresh(); });

  // CSS paints the same water and soft-edged clearings immediately, including on
  // devices without a GL context. An unavailable shader never blocks a check-in.
  async function prepare() {
    try {
      const water = new Image(); water.src = 'assets/water-dusk.jpg';
      const art = sky.querySelector('.sky-art');
      await Promise.all([water.decode(), art.decode()]);
      gpu = waterOptics(canvas,water,art);
      if (!gpu) return;
      clearings.hidden = true; canvas.hidden = false; refresh();
    } catch { gpu = null; clearings.hidden = false; canvas.hidden = true; refresh(); }
  }
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); gpu = null; canvas.hidden = true; clearings.hidden = false; refresh();
  });
  canvas.addEventListener('webglcontextrestored', prepare);
  if (spots.length === 3) prepare();
  return {sync};
}

function waterOptics(canvas,water,art) {
  const gl = canvas.getContext('webgl', {alpha:false, depth:false, stencil:false, antialias:false, powerPreference:'low-power'});
  if (!gl) return null;
  const vertex = 'attribute vec2 xy; varying vec2 uv; void main(){uv=vec2(xy.x*.5+.5,.5-xy.y*.5); gl_Position=vec4(xy,0.,1.);}';
  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D surface, painting;
    uniform float clock, aspect, front, age, sourceIndex, texAspect;
    uniform vec3 pools[3];
    void main() {
      vec2 q=uv*vec2(1.,aspect);
      float t=clock*.55, seed=sin(q.y*11.+sin(q.x*4.1)-t);
      vec2 swell=vec2(sin(q.y*18.+3.*seed+t), cos(q.x*12.-q.y*8.+t))*.0028;
      float show=0., light=0.;
      vec2 bend=vec2(0.);
      for(int i=0; i<3; ++i){
        vec3 p=pools[i];
        vec2 delta=q-p.xy*vec2(1.,aspect);
        float d=length(delta);
        // Gentle irregularities on the wet edge keep the reveal soft, like a wash.
        float edge=d+.020*sin(q.x*18.+q.y*5.)+.014*sin(q.y*17.-q.x*8.);
        float wet=1.-smoothstep(p.z-.19,p.z,edge);
        show=max(show,wet*smoothstep(0.,.12,p.z));
        if(abs(float(i)-sourceIndex)<.25){
          float behind=front-d;
          float packet=exp(-pow((behind-.067)/.096,2.))*smoothstep(-.06,.006,behind)
                      *smoothstep(0.,.065,front)*(1.-smoothstep(.56,1.,age));
          float phase=behind*151.+.28*sin(q.x*15.+q.y*9.);
          float slope=cos(phase)*packet;
          vec2 dir=delta/max(d,.002);
          bend+=dir*slope*.023;
          // A crest catches light on one side; its trough darkens the other.
          light+=slope*(.06+.075*dot(dir,vec2(-.55,-.835)));
        }
      }
      vec2 normal=(swell*(1.-show*.82)+bend)/vec2(1.,aspect);
      vec2 crop=vec2(min(1.,texAspect/aspect),min(1.,aspect/texAspect));
      vec3 reflection=texture2D(surface,clamp((uv-.5+normal)*crop+.5,.001,.999)).rgb;
      vec3 ink=texture2D(painting,clamp(uv+normal*(1.-show*.78),.001,.999)).rgb;
      vec3 col=mix(reflection,ink,show);
      col+=vec3(.90,.97,1.)*max(light,0.);
      col*=1.+min(light,0.)*1.3;
      gl_FragColor=vec4(col,1.);
    }`;
  function shader(kind,src) {
    const s=gl.createShader(kind); gl.shaderSource(s,src); gl.compileShader(s);
    if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const p=gl.createProgram();
  const vert=shader(gl.VERTEX_SHADER,vertex), frag=shader(gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(p,vert); gl.attachShader(p,frag); gl.linkProgram(p);
  if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  gl.deleteShader(vert); gl.deleteShader(frag); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(p,'xy'); gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  const u=Object.fromEntries(['surface','painting','clock','aspect','front','age','sourceIndex','texAspect','pools[0]']
    .map(k=>[k,gl.getUniformLocation(p,k)]));
  [water,art].forEach((image,i)=>{
    gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for (const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    for (const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
  });
  gl.uniform1i(u.surface,0); gl.uniform1i(u.painting,1);
  gl.uniform1f(u.texAspect,water.naturalHeight/water.naturalWidth);
  return {draw(points,active,front,age,time,aspect) {
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform1f(u.clock,time); gl.uniform1f(u.aspect,aspect); gl.uniform1f(u.age,age);
    gl.uniform1f(u.sourceIndex,active); gl.uniform1f(u.front,front);
    gl.uniform3fv(u['pools[0]'],points.flat());
    gl.drawArrays(gl.TRIANGLES,0,3);
  }};
}
