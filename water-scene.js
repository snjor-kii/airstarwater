// Ink and light for the water scene. Coordinates are CSS pixels unless normalized.
const LagoonScene = (() => {
  const tau = Math.PI * 2;
  const {sin, cos} = Math;
  const jellyfish = [
    {x: .265, y: .676, size: .077, phase: .5, alpha: .88},
    {x: .42, y: .805, size: .052, phase: 2.3, alpha: .59},
    {x: .705, y: .425, size: .039, phase: 4, alpha: .48},
  ];

  function underwater(ctx, w, h, t) {
    ctx.clearRect(0, 0, w, h);
    for (const {x, y, size, phase, alpha} of jellyfish) {
      const pulse = t * 1.65 + phase;
      const open = .93 + .11 * sin(pulse);
      ctx.save();
      ctx.translate(w * (x + .025 * sin(t * .29 + phase)), h * (y + .025 * cos(t * .36 + phase) - .004 * sin(pulse)));
      ctx.rotate(.16 * sin(t * .56 + phase) - .12);
      ctx.scale(w * size, w * size);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';

      // Different lengths and amplitudes give each drifting filament its own wake.
      for (let i = 0; i < 10; i++) {
        const root = (i - 4.5) * open * .103;
        const length = .72 + .6 * (.5 + .5 * sin(i * 7.7 + phase));
        ctx.beginPath(); ctx.moveTo(root, .03);
        for (let j = 1; j <= 18; j++) {
          const p = j / 18;
          ctx.lineTo(root * (1 - .18 * p) + p * (.16 * sin(p * 7 - t * 2 + i * .54) - .13 * p), .03 + p * length);
        }
        const white = ctx.createLinearGradient(0, 0, 0, length);
        white.addColorStop(0, 'rgba(244,254,255,.65)');
        white.addColorStop(.48, 'rgba(203,246,248,.51)');
        white.addColorStop(1, 'rgba(172,229,246,0)');
        ctx.strokeStyle = white; ctx.lineWidth = i % 4 ? .014 : .028; ctx.stroke();
      }
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(i * .12, -.12);
        for (let j = 1; j <= 24; j++) {
          const p = j / 24;
          ctx.lineTo(i * (.11 + .09 * p) + .065 * sin(p * 15 - t * 2 + i) * p, p * (.78 - .13 * Math.abs(i)));
        }
        ctx.strokeStyle = 'rgba(230,254,255,.27)'; ctx.lineWidth = .065; ctx.stroke();
        ctx.strokeStyle = 'rgba(248,255,255,.36)'; ctx.lineWidth = .023; ctx.stroke();
      }
      ctx.scale(open, 1.09 - .13 * sin(pulse));
      ctx.beginPath(); ctx.moveTo(-.62, .015);
      ctx.bezierCurveTo(-.69, -.23, -.39, -.62, -.03, -.64);
      ctx.bezierCurveTo(.31, -.65, .64, -.35, .63, .018);
      for (let i = 6; i > 0; i--) {
        const x = -.62 + (i - 1) * (1.25 / 6);
        ctx.quadraticCurveTo(x + .1, .16 - .065 * Math.abs(i - 3.5), x, .02 + .07 * sin(i * .46));
      }
      ctx.closePath();
      const bell = ctx.createLinearGradient(0, -.66, .15, .16);
      bell.addColorStop(0, 'rgba(246,255,255,.93)');
      bell.addColorStop(.42, 'rgba(220,251,250,.48)');
      bell.addColorStop(.76, 'rgba(184,237,250,.14)');
      bell.addColorStop(1, 'rgba(232,254,252,.7)');
      ctx.fillStyle = bell; ctx.fill();
      ctx.strokeStyle = 'rgba(242,255,253,.54)'; ctx.lineWidth = .017; ctx.stroke();
      ctx.strokeStyle = 'rgba(230,255,252,.32)'; ctx.lineWidth = .017;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(-.068, -.60);
        ctx.quadraticCurveTo(i * .235, -.39, i * .21, .065);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(0, .026, .60, .077, 0, 0, tau);
      ctx.strokeStyle = 'rgba(235,255,251,.39)'; ctx.stroke();
      ctx.restore();
    }
    for (let i = 0; i < 19; i++) {
      const p = ((i * .1567 + t * (.017 + .003 * (i % 3))) % 1);
      const x = (i * .3583 % 1 * .7 + .12 + .014 * sin(i + t)) * w;
      const y = (.97 - .63 * p) * h;
      const r = (.0009 + (i % 4) * .00036) * w;
      ctx.beginPath(); ctx.arc(x, y, r, 0, tau);
      ctx.fillStyle = 'rgba(228,255,254,.6)';
      ctx.globalAlpha = sin(Math.PI * p) * (.25 + (i % 3) * .13); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const forewing = new Path2D('M0 3C6-10 16-21 28-23C34-24 37-21 36-16C34-8 31-6 27-4C26 0 20 0 16 2L0 5Z');
  const hindwing = new Path2D('M0 4C9-1 20-3 27 0C31 3 28 6 26 7Q25 11 21 11Q20 15 16 13Q13 17 9 13C5 14 2 10 0 6Z');
  const veins = new Path2D('M2 3Q17-7 31-21M7 0Q17-13 24-21M9 1Q23-5 34-15M12 1Q24-3 31-8M4 5Q14 0 26 1M4 6Q16 4 24 7M4 7Q12 8 17 13M18-9Q24-10 29-14');
  const palettes = [
    ['#1833a2', '#3659df', '#78b7fc', '#cdeeff', '#223e9f', '#d9f0ff'],
    ['#204eaa', '#498be4', '#a1d8fa', '#ddfaff', '#3064aa', '#e3f7ff'],
    ['#3686b5', '#6bbbe0', '#c3ecfa', '#edfaff', '#4c88ac', '#fff'],
  ];
  function wing(ctx, fold, side, palette, gleam) {
    ctx.save(); ctx.transform(side * fold, -.19 * (1 - fold) * gleam, .11 * (1 - fold), .9 + .1 * fold, 0, 0);
    const grad = ctx.createLinearGradient(0, 3, 30, -17);
    grad.addColorStop(0, palette[0]); grad.addColorStop(.38, palette[1]);
    grad.addColorStop(.80, palette[2]); grad.addColorStop(1, palette[4]);
    ctx.fillStyle = grad; ctx.strokeStyle = palette[4]; ctx.lineWidth = .9;
    ctx.fill(hindwing); ctx.stroke(hindwing); ctx.fill(forewing); ctx.stroke(forewing);
    ctx.strokeStyle = palette[5]; ctx.globalAlpha *= .69; ctx.lineWidth = .62; ctx.stroke(veins);
    ctx.globalAlpha *= .58;
    ctx.strokeStyle = palette[3]; ctx.lineWidth = 1.15;
    ctx.beginPath(); ctx.moveTo(12, -10); ctx.quadraticCurveTo(23, -24, 32, -22); ctx.stroke();
    ctx.restore();
  }
  function flight(i, t) {
    const f = t * (.56 + i * .06) + i * 2.53;
    const x = [.36, .70, .196][i] + [.165, .14, .09][i] * sin(f) + .025 * sin(2.12 * f);
    const y = [.285, .628, .45][i] + [.085, .095, .092][i] * cos(f * .94) - .012 * sin(f * 3.2);
    return {x, y, roll: -.31 * cos(f) + .2 * sin(f * .6), scale: [1, .70, .54][i]};
  }
  function butterfly(ctx, w, h, pose, i, t, alpha, reflection) {
    const {x, y, roll, scale} = pose;
    const flutter = sin(t * (i === 0 ? 22 : 27) + i * 1.5 + .7 * sin(t * 2.7));
    const fold = .21 + .76 * Math.abs(flutter);
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.translate(w * x, h * y + (reflection ? w * .045 : 0));
    const s = w * .00123 * scale;
    ctx.scale(s, reflection ? -.47 * s : s); ctx.rotate(roll);
    ctx.save(); ctx.globalAlpha *= .62; wing(ctx, fold * .78, -1, palettes[Math.min(2, i + 1)], flutter); ctx.restore();
    wing(ctx, fold, 1, palettes[i], flutter);
    ctx.strokeStyle = palettes[i][0]; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.quadraticCurveTo(-1, 5, 0, -4); ctx.stroke();
    ctx.lineWidth = .52; ctx.beginPath(); ctx.moveTo(0, -3); ctx.quadraticCurveTo(-3, -8, -5, -7);
    ctx.moveTo(0, -3); ctx.quadraticCurveTo(2, -9, 5, -9); ctx.stroke();
    ctx.restore();
  }

  // Used only without WebGL: slow reflections under the jellyfish and clean pools.
  function fallbackBed(ctx, w, h, t, under) {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1.05;
    for (let pass = 0; pass < 2; pass++) for (let i = -5; i < 17; i++) {
      const light = ctx.createLinearGradient(0, h * .1, w, h * .94);
      light.addColorStop(0, 'rgba(243,255,252,0)');
      light.addColorStop(.45, 'rgba(208,255,247,.27)');
      light.addColorStop(1, 'rgba(199,245,252,.03)');
      ctx.strokeStyle = light;
      ctx.beginPath();
      for (let j = 0; j <= 50; j++) {
        const v = j / 50;
        const u = i * .111 + .18 * v + .033 * sin(v * 15 + i * .77 + t * .69) + .023 * cos(v * 29 - i * .52 - t * .47);
        const x = (pass ? v : u) * w, y = (pass ? u : v) * h;
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.drawImage(under, 0, 0, w, h);
  }
  function ripple(ctx, w, h, event, t, gpu, visible) {
    const {x, y, born, strong} = event;
    const age = t - born;
    if (age < 0 || age > 2.6) return;
    const life = Math.exp(-1.6 * age) * visible;
    const cx = w * x, cy = h * y;
    if (!gpu) {
      for (let j = 0; j < 3; j++) {
        const r = w * ((age - j * .096) * (strong ? .47 : .27) + .007);
        if (r <= 0) continue;
        ctx.beginPath(); ctx.arc(cx, cy + 1.6, r, 0, tau);
        ctx.lineWidth = strong ? 2 : 1.2; ctx.strokeStyle = 'rgba(13,81,128,' + .25 * life + ')'; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, tau);
        ctx.lineWidth = strong ? 1.6 : .85; ctx.strokeStyle = 'rgba(222,255,253,' + .66 * life + ')'; ctx.stroke();
      }
    }
    if (!strong || age > .58) return;
    // Beads leave the crown on ballistic paths and fall back into the surface.
    const l = age / .58;
    ctx.fillStyle = '#f5ffff';
    for (let i = 0; i < 11; i++) {
      const a = i * tau / 11;
      const radius = w * (.021 + l * (.03 + (i % 4) * .012));
      const z = w * l * (1 - l) * (.20 + (i % 3) * .045);
      ctx.globalAlpha = (.86 - .57 * l) * visible;
      ctx.beginPath(); ctx.arc(cx + radius * cos(a), cy + .41 * radius * sin(a) - z, w * (.0015 + .0013 * (i % 3)) * (1 - .6 * l), 0, tau); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function fallingDrop(ctx, w, h, x, y, p, alpha) {
    ctx.save();
    ctx.translate(w * x, h * y - w * .12 * (1 - p * p));
    ctx.globalAlpha = Math.min(1, p * 4) * alpha;
    ctx.beginPath(); ctx.ellipse(0, 0, w * .0031, w * (.0055 + p * .004), .15, 0, tau);
    ctx.fillStyle = '#ecffffb5'; ctx.fill();
    ctx.strokeStyle = '#347c9a78'; ctx.lineWidth = .66; ctx.stroke();
    ctx.restore();
  }
  return {underwater, fallbackBed, flight, butterfly, ripple, fallingDrop};
})();
