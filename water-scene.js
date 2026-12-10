// Ink and light for the water scene. Coordinates are CSS pixels unless normalized.
const LagoonScene = (() => {
  const tau = Math.PI * 2;
  const {sin, cos} = Math;
  // Print the jellyfish into the paper wash once. The only movement they can
  // receive is the same local surface refraction as the pigment around them.
  function paintWater(ctx, w, h, wash) {
    if (wash) {
      ctx.drawImage(wash, 0, 0, w, h);
    } else {
      const blue = ctx.createLinearGradient(w*.08, 0, w*.92, h);
      blue.addColorStop(0, '#ecfaff');
      blue.addColorStop(.46, '#caedf9');
      blue.addColorStop(1, '#9cd9f4');
      ctx.fillStyle = blue;
      ctx.fillRect(0, 0, w, h);
    }
    jellyfishPrint(ctx, w*.194, h*.743, w*.094, -.24, .71);
    jellyfishPrint(ctx, w*.405, h*.858, w*.056, .16, .43);
  }

  function jellyfishPrint(ctx, x, y, size, tilt, opacity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(size, size);
    ctx.globalAlpha = opacity;
    ctx.lineCap = 'round';

    for (let i = 0; i < 8; i++) {
      const root = (i - 3.5) * .127;
      const length = .78 + .53 * (.5 + .5 * sin(i * 8.2 + tilt));
      const ink = ctx.createLinearGradient(0, 0, 0, length);
      ink.addColorStop(0, 'rgba(91,151,202,.49)');
      ink.addColorStop(.34, 'rgba(130,180,216,.36)');
      ink.addColorStop(1, 'rgba(197,233,249,0)');
      ctx.beginPath();
      ctx.moveTo(root, .04);
      ctx.bezierCurveTo(root+.17, length*.31, root-.17, length*.62, root+.14*sin(i*5.1), length);
      ctx.strokeStyle = ink;
      ctx.lineWidth = i % 3 ? .017 : .026;
      ctx.stroke();
    }
    for (let i = -1; i <= 1; i++) {
      const x = i * .115;
      ctx.beginPath();
      ctx.moveTo(x, -.08);
      ctx.bezierCurveTo(x + .18, .18, x - .14, .32, x + .1*i, .69 - .11*Math.abs(i));
      ctx.strokeStyle = 'rgba(234,250,255,.46)';
      ctx.lineWidth = .061;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-.62, .045);
    ctx.bezierCurveTo(-.66, -.24, -.36, -.64, -.045, -.647);
    ctx.bezierCurveTo(.27, -.66, .62, -.36, .64, .012);
    ctx.quadraticCurveTo(.54, .169, .39, .094);
    ctx.quadraticCurveTo(.2, .178, .04, .112);
    ctx.quadraticCurveTo(-.12, .183, -.28, .104);
    ctx.quadraticCurveTo(-.52, .159, -.62, .045);
    ctx.closePath();
    const bell = ctx.createLinearGradient(-.16, -.63, .1, .15);
    bell.addColorStop(0, 'rgba(246,253,255,.9)');
    bell.addColorStop(.33, 'rgba(222,244,253,.61)');
    bell.addColorStop(.72, 'rgba(133,188,225,.16)');
    bell.addColorStop(1, 'rgba(101,158,208,.42)');
    ctx.fillStyle = bell;
    ctx.fill();
    ctx.strokeStyle = 'rgba(116,174,215,.37)';
    ctx.lineWidth = .019;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(247,254,255,.53)';
    ctx.lineWidth = .028;
    ctx.beginPath();
    ctx.moveTo(-.47, -.23);
    ctx.quadraticCurveTo(-.31, -.53, -.063, -.565);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(132,183,219,.33)';
    ctx.lineWidth = .015;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-.047, -.61);
      ctx.quadraticCurveTo(i * .19, -.41, i * .24 + .02, .079);
      ctx.stroke();
    }
    ctx.restore();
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

  function splashPaths(strength) {
    return Array.from({length: strength > .80 ? 5 : 3}, (_, i) => ({
      dx: cos(i * 2.39 + .64), dy: sin(i * 2.39 + .64) * .51,
      reach: .024 + .008 * (i % 3), lift: (.068 + .027 * (i % 3)) * strength,
      time: .21 + .04 * i, size: .00155 + (i % 3) * .00055,
    }));
  }
  function splash(ctx, w, h, {x, y, born, paths}, t, opacity) {
    for (const path of paths) {
      const p = (t - born) / path.time;
      if (p < 0 || p >= 1) continue;
      const r = w * (.006 + path.reach * p);
      const z = w * p * (1 - p) * path.lift;
      droplet(ctx, w*x + r*path.dx, h*y + r*path.dy - z, w*path.size, 0, opacity * (1-p*.46));
    }
  }
  function droplet(ctx, x, y, r, tail, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y);
    if (tail > 0) {
      const light = ctx.createLinearGradient(0, -tail, 0, 0);
      light.addColorStop(0, 'rgba(239,248,255,0)');
      light.addColorStop(1, 'rgba(229,245,253,.86)');
      ctx.strokeStyle = light; ctx.lineWidth = r * 1.15;
      ctx.beginPath(); ctx.moveTo(r*.65, -tail); ctx.lineTo(0, 0); ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(0, 0, r, r*(tail ? 1.44 : 1.10), .16, 0, tau);
    ctx.fillStyle = 'rgba(70,103,138,.63)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(-r*.12, -r*.31, r*.71, r*.57, .16, 0, tau);
    ctx.fillStyle = '#f1f9ff'; ctx.fill();
    ctx.restore();
  }
  function fallingDrop(ctx, w, h, x, y, p, alpha, strong) {
    const fall = w * (strong ? .29 : .23);
    const a = strong ? 1 : .67;
    droplet(ctx, w*x + w*.017*(1-p), h*y - fall*(1-p*p), w*.0038*a, w*(.007+.025*p)*a, Math.min(1, p*5)*alpha);
  }
  return {paintWater, flight, butterfly, splashPaths, splash, fallingDrop};
})();
