import {
  AnimatedFilmProject,
  CameraMotion,
  CharacterAction,
  CharacterEmotion,
  FilmCharacter,
  FilmScene,
  FilmSceneActor,
  FilmStyle,
  ParticleEffect,
  SceneEnvironment,
  SceneLighting,
} from '../types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function mixHex(hex: string, ratio: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const adjust = (c: number) =>
    clamp(Math.round(ratio > 0 ? c + (255 - c) * ratio : c * (1 + ratio)), 0, 255);
  return `rgb(${adjust(r)}, ${adjust(g)}, ${adjust(b)})`;
}

function getSkyPalette(lighting: SceneLighting, style: FilmStyle): [string, string, string] {
  if (style === 'scifi_neon') {
    return lighting === 'storm'
      ? ['#0B071C', '#1D1142', '#311B6B']
      : ['#090D24', '#1E1B4B', '#312E81'];
  }
  switch (lighting) {
    case 'golden_hour':
      return ['#1E3A8A', '#F97316', '#FDE68A'];
    case 'sunset':
      return ['#311042', '#BE185D', '#FB923C'];
    case 'moonlight':
      return ['#060B1E', '#0F172A', '#1E3A5F'];
    case 'aurora':
      return ['#041C2C', '#0F766E', '#6D28D9'];
    case 'storm':
      return ['#111827', '#334155', '#475569'];
    case 'daylight':
    default:
      return ['#1D4ED8', '#60A5FA', '#BAE6FD'];
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawEnvironmentLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  env: SceneEnvironment,
  lighting: SceneLighting,
  style: FilmStyle,
  t: number,
  parallaxX: number
) {
  const [skyTop, skyMid, skyLow] = getSkyPalette(lighting, style);
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  skyGrad.addColorStop(0, skyTop);
  skyGrad.addColorStop(0.55, skyMid);
  skyGrad.addColorStop(1, skyLow);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Twinkling stars for night, aurora, space
  if (lighting === 'moonlight' || lighting === 'aurora' || env === 'space' || env === 'night_stars') {
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197.3 + parallaxX * 0.1) % w + w) % w;
      const sy = ((i * 89.7) % (h * 0.58));
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + i));
      ctx.fillStyle = `rgba(255,255,255,${twinkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3 === 0 ? 2.1 : 1.2), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sun / Moon / Planet volumetric glow
  const orbX = w * (env === 'space' ? 0.74 : 0.78) + parallaxX * 0.12;
  const orbY = h * 0.22;
  const isNight = lighting === 'moonlight' || lighting === 'aurora' || env === 'space' || env === 'night_stars';
  const orbRadius = Math.min(w, h) * (env === 'space' ? 0.11 : 0.085);
  const halo = ctx.createRadialGradient(orbX, orbY, orbRadius * 0.2, orbX, orbY, orbRadius * 3.1);
  if (env === 'space') {
    halo.addColorStop(0, 'rgba(56, 189, 248, 0.95)');
    halo.addColorStop(0.45, 'rgba(139, 92, 246, 0.45)');
    halo.addColorStop(1, 'rgba(139, 92, 246, 0)');
  } else if (isNight) {
    halo.addColorStop(0, 'rgba(248, 250, 252, 0.96)');
    halo.addColorStop(0.4, 'rgba(147, 197, 253, 0.38)');
    halo.addColorStop(1, 'rgba(147, 197, 253, 0)');
  } else {
    halo.addColorStop(0, 'rgba(254, 249, 195, 0.98)');
    halo.addColorStop(0.45, 'rgba(251, 146, 60, 0.38)');
    halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
  }
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbRadius * 3.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = env === 'space' ? '#7DD3FC' : isNight ? '#F8FAFC' : '#FEF08A';
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbRadius * 0.75, 0, Math.PI * 2);
  ctx.fill();

  if (env === 'space') {
    // Ring around sci-fi planet
    ctx.save();
    ctx.translate(orbX, orbY);
    ctx.rotate(-0.28);
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.75)';
    ctx.lineWidth = Math.max(3, orbRadius * 0.14);
    ctx.beginPath();
    ctx.ellipse(0, 0, orbRadius * 1.45, orbRadius * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Soft drifting clouds (non-space)
  if (env !== 'space') {
    ctx.fillStyle = isNight ? 'rgba(148, 163, 184, 0.16)' : 'rgba(255, 255, 255, 0.34)';
    for (let c = 0; c < 4; c++) {
      const cx = ((w * (0.18 + c * 0.25) + t * (8 + c * 2) + parallaxX * 0.2) % (w + 180)) - 90;
      const cy = h * (0.14 + (c % 2) * 0.09);
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.arc(cx + 24, cy - 8, 32, 0, Math.PI * 2);
      ctx.arc(cx + 52, cy, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const horizonY = h * 0.68;

  // Distant mountain silhouette layer
  ctx.fillStyle =
    env === 'desert'
      ? '#9A3412'
      : env === 'space'
        ? '#1E1B4B'
        : isNight
          ? '#1E293B'
          : 'rgba(30, 58, 138, 0.42)';
  ctx.beginPath();
  ctx.moveTo(-40, horizonY + 12);
  const peaks = [0, 0.15, 0.32, 0.48, 0.67, 0.84, 1.05];
  const heights = [0.56, 0.44, 0.55, 0.39, 0.52, 0.42, 0.58];
  peaks.forEach((px, i) => {
    ctx.lineTo(px * w + parallaxX * 0.28, h * heights[i]);
  });
  ctx.lineTo(w + 40, horizonY + 12);
  ctx.closePath();
  ctx.fill();

  // Environment-specific midground architecture / trees / palace / ocean / classroom
  if (env === 'palace' || env === 'fort') {
    const baseColor = env === 'palace' ? (isNight ? '#312E81' : '#FDE68A') : isNight ? '#334155' : '#94A3B8';
    const trimColor = env === 'palace' ? '#F59E0B' : '#475569';
    const px = w * 0.5 + parallaxX * 0.45;
    ctx.fillStyle = baseColor;
    // Main wall + towers
    drawRoundedRect(ctx, px - w * 0.24, horizonY - h * 0.22, w * 0.48, h * 0.24, 8);
    ctx.fill();
    // Domes or battlements
    ctx.fillStyle = trimColor;
    for (let tIdx = -1; tIdx <= 1; tIdx++) {
      const tx = px + tIdx * w * 0.14;
      const th = tIdx === 0 ? h * 0.13 : h * 0.09;
      ctx.beginPath();
      ctx.arc(tx, horizonY - h * 0.22, w * 0.048, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(tx - 2, horizonY - h * 0.22 - th * 0.55, 4, th * 0.4);
    }
    // Glowing arched gate
    ctx.fillStyle = isNight ? '#FBBF24' : '#78350F';
    ctx.beginPath();
    ctx.arc(px, horizonY - h * 0.05, w * 0.036, Math.PI, 0);
    ctx.lineTo(px + w * 0.036, horizonY + 4);
    ctx.lineTo(px - w * 0.036, horizonY + 4);
    ctx.closePath();
    ctx.fill();
  } else if (env === 'village') {
    const houses = [0.22, 0.78];
    houses.forEach((hxRatio) => {
      const hx = w * hxRatio + parallaxX * 0.45;
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(hx - 42, horizonY - 58, 84, 62);
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.moveTo(hx - 54, horizonY - 56);
      ctx.lineTo(hx, horizonY - 98);
      ctx.lineTo(hx + 54, horizonY - 56);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(hx - 14, horizonY - 38, 22, 24);
    });
  } else if (env === 'classroom') {
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(0, 0, w, horizonY);
    ctx.fillStyle = '#065F46';
    drawRoundedRect(ctx, w * 0.18, h * 0.14, w * 0.64, h * 0.38, 12);
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 8;
    ctx.stroke();
  } else if (env === 'forest' || env === 'night_stars') {
    const treeSpots = [0.08, 0.19, 0.82, 0.92];
    treeSpots.forEach((txRatio, idx) => {
      const tx = w * txRatio + parallaxX * 0.55;
      const th = h * (0.28 + (idx % 2) * 0.06);
      ctx.fillStyle = '#5C3A21';
      ctx.fillRect(tx - 10, horizonY - th * 0.55, 20, th * 0.6);
      ctx.fillStyle = isNight ? '#065F46' : '#15803D';
      ctx.beginPath();
      ctx.arc(tx, horizonY - th * 0.68, th * 0.34, 0, Math.PI * 2);
      ctx.arc(tx - 24, horizonY - th * 0.52, th * 0.25, 0, Math.PI * 2);
      ctx.arc(tx + 24, horizonY - th * 0.52, th * 0.25, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Ground plane
  const groundGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  if (env === 'desert') {
    groundGrad.addColorStop(0, '#F59E0B');
    groundGrad.addColorStop(1, '#B45309');
  } else if (env === 'ocean') {
    groundGrad.addColorStop(0, '#0284C7');
    groundGrad.addColorStop(0.45, '#0369A1');
    groundGrad.addColorStop(1, '#FDE68A');
  } else if (env === 'space') {
    groundGrad.addColorStop(0, '#312E81');
    groundGrad.addColorStop(1, '#0F172A');
  } else if (env === 'classroom') {
    groundGrad.addColorStop(0, '#B45309');
    groundGrad.addColorStop(1, '#78350F');
  } else if (isNight) {
    groundGrad.addColorStop(0, '#064E3B');
    groundGrad.addColorStop(1, '#022C22');
  } else {
    groundGrad.addColorStop(0, '#22C55E');
    groundGrad.addColorStop(1, '#15803D');
  }
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Subtle wavy water highlight for ocean
  if (env === 'ocean') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.5;
    for (let r = 0; r < 4; r++) {
      const y = horizonY + 18 + r * 20;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 28) {
        const wy = y + Math.sin(x * 0.03 + t * 3 + r) * 4;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  }
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  effect: ParticleEffect,
  t: number
) {
  if (effect === 'none') return;
  const count = effect === 'rain' ? 55 : 28;
  for (let i = 0; i < count; i++) {
    const seed = i * 93.7;
    if (effect === 'rain') {
      const x = ((seed * 7 + t * 140) % (w + 60)) - 30;
      const y = ((seed * 11 + t * 520) % (h + 60)) - 30;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 8, y + 18);
      ctx.stroke();
    } else if (effect === 'snow' || effect === 'petals') {
      const x = ((seed * 5 + Math.sin(t * 1.4 + i) * 28) % w + w) % w;
      const y = ((seed * 9 + t * (effect === 'snow' ? 68 : 52)) % (h + 20)) - 10;
      ctx.fillStyle = effect === 'snow' ? 'rgba(255,255,255,0.82)' : 'rgba(244,114,182,0.82)';
      ctx.beginPath();
      ctx.ellipse(x, y, effect === 'petals' ? 5 : 3.2, 3.2, t + i, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // fireflies, sparkles, stars, dust
      const x = ((seed * 13 + Math.sin(t * 0.8 + i) * 25) % w + w) % w;
      const y = ((seed * 17 + Math.cos(t * 0.7 + i) * 22) % (h * 0.82));
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.8 + i));
      ctx.fillStyle =
        effect === 'fireflies'
          ? `rgba(253, 224, 71, ${alpha.toFixed(2)})`
          : effect === 'sparkles'
            ? `rgba(125, 211, 252, ${alpha.toFixed(2)})`
            : `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, effect === 'fireflies' ? 3.4 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  prop: FilmCharacter['prop'],
  x: number,
  y: number,
  scale: number,
  accent: string,
  t: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (prop === 'sword') {
    ctx.rotate(-0.35);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(-3, -46, 6, 38);
    ctx.beginPath();
    ctx.moveTo(-3, -46);
    ctx.lineTo(0, -56);
    ctx.lineTo(3, -46);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-10, -10, 20, 5);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-2.5, -5, 5, 11);
  } else if (prop === 'staff') {
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-2.5, -54, 5, 68);
    const glow = 0.7 + 0.3 * Math.sin(t * 5);
    ctx.fillStyle = `rgba(56, 189, 248, ${glow})`;
    ctx.beginPath();
    ctx.arc(0, -58, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(-2, -60, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop === 'lantern') {
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-7, -14, 14, 18);
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, -5, 11 + Math.sin(t * 6) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop === 'book') {
    ctx.fillStyle = '#1D4ED8';
    drawRoundedRect(ctx, -12, -10, 24, 18, 3);
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-9, -7, 18, 12);
  } else if (prop === 'shield') {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFilmCharacter(
  ctx: CanvasRenderingContext2D,
  char: FilmCharacter,
  actor: FilmSceneActor,
  stageX: number,
  groundY: number,
  baseSize: number,
  style: FilmStyle,
  t: number,
  isSpeaker: boolean
) {
  const s = baseSize * clamp(actor.scale || 1, 0.7, 1.35);
  const action: CharacterAction = actor.action || 'idle';
  const emotion: CharacterEmotion = actor.emotion || 'happy';

  let bounceY = Math.sin(t * 3.2 + stageX * 0.01) * 3;
  let tilt = 0;
  let legSwing = 0;
  let armSwing = 0;

  if (action === 'walk') {
    bounceY = Math.abs(Math.sin(t * 6.5)) * -7;
    legSwing = Math.sin(t * 6.5) * 0.42;
    armSwing = -legSwing * 0.85;
  } else if (action === 'run') {
    bounceY = Math.abs(Math.sin(t * 11)) * -12;
    legSwing = Math.sin(t * 11) * 0.65;
    armSwing = -legSwing;
    tilt = 0.1;
  } else if (action === 'jump') {
    bounceY = -Math.abs(Math.sin(t * 4.5)) * s * 0.28;
    armSwing = -0.7;
  } else if (action === 'fly') {
    bounceY = -s * 0.26 + Math.sin(t * 4) * 10;
    tilt = 0.14;
    armSwing = Math.sin(t * 7) * 0.35;
  } else if (action === 'fight') {
    bounceY = -Math.abs(Math.sin(t * 7)) * 6;
    armSwing = -0.9 + Math.sin(t * 10) * 0.5;
    tilt = 0.08;
  } else if (action === 'dance') {
    bounceY = Math.abs(Math.sin(t * 7.5)) * -9;
    tilt = Math.sin(t * 3.7) * 0.1;
    armSwing = Math.sin(t * 7.5) * 0.6;
    legSwing = Math.sin(t * 7.5) * 0.28;
  } else if (action === 'talk') {
    armSwing = Math.sin(t * 6) * 0.28;
    bounceY = Math.sin(t * 4) * 2.5;
  } else if (action === 'hero_pose') {
    armSwing = -0.55;
    bounceY = Math.sin(t * 2.6) * 2;
  } else if (action === 'sad') {
    bounceY = 4;
    tilt = 0.09;
  }

  ctx.save();
  // Cast ground shadow beneath character
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  const shadowScale = clamp(1 + bounceY / (s * 0.9), 0.55, 1.1);
  ctx.beginPath();
  ctx.ellipse(stageX, groundY + 4, s * 0.28 * shadowScale, s * 0.075 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(stageX, groundY + bounceY);
  if (actor.facing === 'left') {
    ctx.scale(-1, 1);
  }
  ctx.rotate(tilt);

  const outlineColor = style === 'desi_folk' || style === 'anime_fantasy' ? '#1E293B' : 'rgba(15,23,42,0.45)';
  ctx.lineWidth = style === 'desi_folk' ? 3 : 1.8;

  // Wings behind character if dragon, bird, or prop === 'wings'
  if (char.archetype === 'dragon' || char.archetype === 'bird' || char.prop === 'wings') {
    const flap = Math.sin(t * (action === 'fly' ? 12 : 4.2)) * 0.35;
    ctx.save();
    ctx.translate(-s * 0.12, -s * 0.48);
    ctx.rotate(-0.4 + flap);
    ctx.fillStyle = char.archetype === 'dragon' ? mixHex(char.primaryColor, -0.15) : char.accentColor;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-s * 0.45, -s * 0.36, -s * 0.52, s * 0.06);
    ctx.quadraticCurveTo(-s * 0.25, s * 0.14, 0, s * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outlineColor;
    ctx.stroke();
    ctx.restore();
  }

  // Flowing royal cape for prince, princess, king, warrior
  if (
    char.archetype === 'prince' ||
    char.archetype === 'princess' ||
    char.archetype === 'king' ||
    char.archetype === 'warrior'
  ) {
    const wave = Math.sin(t * 5) * 6;
    ctx.fillStyle = mixHex(char.accentColor, -0.18);
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, -s * 0.56);
    ctx.quadraticCurveTo(-s * 0.34, -s * 0.32, -s * 0.3 + wave * 0.5, -s * 0.08);
    ctx.lineTo(-s * 0.04, -s * 0.1);
    ctx.closePath();
    ctx.fill();
  }

  // Tail for lion, rabbit, dragon
  if (char.archetype === 'lion' || char.archetype === 'dragon') {
    ctx.strokeStyle = char.skinOrFurColor;
    ctx.lineWidth = Math.max(4, s * 0.055);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.14, -s * 0.24);
    ctx.quadraticCurveTo(-s * 0.38, -s * 0.32 + Math.sin(t * 5) * 8, -s * 0.35, -s * 0.44);
    ctx.stroke();
    ctx.fillStyle = char.accentColor;
    ctx.beginPath();
    ctx.arc(-s * 0.35, -s * 0.44, s * 0.05, 0, Math.PI * 2);
    ctx.fill();
  } else if (char.archetype === 'rabbit') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-s * 0.18, -s * 0.24, s * 0.065, 0, Math.PI * 2);
    ctx.fill();
  }

  // Legs
  const drawLeg = (offsetX: number, angle: number, darker: boolean) => {
    ctx.save();
    ctx.translate(offsetX, -s * 0.22);
    ctx.rotate(angle);
    ctx.fillStyle = darker ? mixHex(char.primaryColor, -0.35) : mixHex(char.primaryColor, -0.2);
    drawRoundedRect(ctx, -s * 0.055, 0, s * 0.11, s * 0.21, s * 0.05);
    ctx.fill();
    ctx.strokeStyle = outlineColor;
    ctx.stroke();
    // Shoe / paw
    ctx.fillStyle = char.archetype === 'lion' || char.archetype === 'rabbit' ? char.skinOrFurColor : '#1E293B';
    ctx.beginPath();
    ctx.ellipse(s * 0.02, s * 0.21, s * 0.08, s * 0.042, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawLeg(-s * 0.075, -legSwing, true);
  drawLeg(s * 0.075, legSwing, false);

  // Back arm
  ctx.save();
  ctx.translate(-s * 0.16, -s * 0.5);
  ctx.rotate(-armSwing * 0.7);
  ctx.fillStyle = mixHex(char.primaryColor, -0.15);
  drawRoundedRect(ctx, -s * 0.045, 0, s * 0.09, s * 0.24, s * 0.045);
  ctx.fill();
  ctx.fillStyle = char.skinOrFurColor;
  ctx.beginPath();
  ctx.arc(0, s * 0.25, s * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3D-shaded Torso
  const torsoGrad = ctx.createRadialGradient(
    s * 0.04,
    -s * 0.44,
    s * 0.03,
    0,
    -s * 0.38,
    s * 0.26
  );
  torsoGrad.addColorStop(0, mixHex(char.primaryColor, 0.28));
  torsoGrad.addColorStop(0.65, char.primaryColor);
  torsoGrad.addColorStop(1, mixHex(char.primaryColor, -0.28));
  ctx.fillStyle = torsoGrad;
  drawRoundedRect(ctx, -s * 0.17, -s * 0.56, s * 0.34, s * 0.36, s * 0.13);
  ctx.fill();
  ctx.strokeStyle = outlineColor;
  ctx.stroke();

  // Belt / Chest Emblem / Robot Core
  if (char.archetype === 'robot') {
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, -s * 0.41, s * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(-s * 0.02, -s * 0.43, s * 0.028, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = char.accentColor;
    ctx.fillRect(-s * 0.165, -s * 0.32, s * 0.33, s * 0.045);
  }

  // Head position
  const headY = -s * 0.72;
  const headR = s * 0.21;

  // Lion mane behind head
  if (char.archetype === 'lion') {
    ctx.fillStyle = '#92400E';
    for (let m = 0; m < 10; m++) {
      const ang = (m / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * headR * 0.92, headY + Math.sin(ang) * headR * 0.92, headR * 0.44, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rabbit tall ears
  if (char.archetype === 'rabbit') {
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(side * s * 0.085, headY - headR * 0.75);
      ctx.rotate(side * 0.12 + Math.sin(t * 4) * 0.05);
      ctx.fillStyle = char.skinOrFurColor;
      ctx.beginPath();
      ctx.ellipse(0, -headR * 0.55, s * 0.05, headR * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = outlineColor;
      ctx.stroke();
      ctx.fillStyle = '#FBCFE8';
      ctx.beginPath();
      ctx.ellipse(0, -headR * 0.52, s * 0.026, headR * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // Head sphere with 3D lighting gradient
  const headGrad = ctx.createRadialGradient(
    -headR * 0.28,
    headY - headR * 0.28,
    headR * 0.12,
    0,
    headY,
    headR * 1.08
  );
  headGrad.addColorStop(0, mixHex(char.skinOrFurColor, 0.24));
  headGrad.addColorStop(0.7, char.skinOrFurColor);
  headGrad.addColorStop(1, mixHex(char.skinOrFurColor, -0.22));
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  if (char.archetype === 'robot') {
    drawRoundedRect(ctx, -headR, headY - headR * 0.9, headR * 2, headR * 1.8, headR * 0.42);
  } else {
    ctx.arc(0, headY, headR, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.strokeStyle = outlineColor;
  ctx.stroke();

  // Hair / Crown / Hat
  if (char.archetype === 'hero_girl' || char.archetype === 'princess') {
    ctx.fillStyle = '#311042';
    ctx.beginPath();
    ctx.arc(0, headY - headR * 0.16, headR * 1.03, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();
  } else if (
    char.archetype === 'hero_boy' ||
    char.archetype === 'prince' ||
    char.archetype === 'warrior' ||
    char.archetype === 'farmer'
  ) {
    ctx.fillStyle = char.archetype === 'farmer' ? '#F59E0B' : '#1E293B';
    ctx.beginPath();
    ctx.arc(0, headY - headR * 0.22, headR * 1.02, Math.PI, 0);
    ctx.fill();
  } else if (char.archetype === 'wizard') {
    // Wizard pointed hat
    ctx.fillStyle = '#1D4ED8';
    ctx.beginPath();
    ctx.moveTo(-headR * 1.25, headY - headR * 0.65);
    ctx.lineTo(0, headY - headR * 2.1);
    ctx.lineTo(headR * 1.25, headY - headR * 0.65);
    ctx.closePath();
    ctx.fill();
    // White beard
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.55, headY + headR * 0.45);
    ctx.quadraticCurveTo(0, headY + headR * 1.5, headR * 0.55, headY + headR * 0.45);
    ctx.closePath();
    ctx.fill();
  }

  if (char.archetype === 'king' || char.archetype === 'prince' || char.archetype === 'princess' || char.prop === 'crown') {
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.58, headY - headR * 0.85);
    ctx.lineTo(-headR * 0.42, headY - headR * 1.42);
    ctx.lineTo(-headR * 0.14, headY - headR * 1.08);
    ctx.lineTo(0, headY - headR * 1.52);
    ctx.lineTo(headR * 0.14, headY - headR * 1.08);
    ctx.lineTo(headR * 0.42, headY - headR * 1.42);
    ctx.lineTo(headR * 0.58, headY - headR * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.stroke();
  }

  if (char.archetype === 'robot') {
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, headY - headR * 0.9);
    ctx.lineTo(0, headY - headR * 1.42);
    ctx.stroke();
    ctx.fillStyle = Math.sin(t * 8) > 0 ? '#38BDF8' : '#F43F5E';
    ctx.beginPath();
    ctx.arc(0, headY - headR * 1.48, s * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive Eyes with periodic blink
  const blink = (t * 0.9 + stageX * 0.03) % 4.2 > 4.04;
  const eyeY = headY - headR * 0.05;
  [-1, 1].forEach((side) => {
    const ex = side * headR * 0.34 + headR * 0.08;
    if (blink) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ex - headR * 0.16, eyeY);
      ctx.lineTo(ex + headR * 0.16, eyeY);
      ctx.stroke();
    } else if (char.archetype === 'robot') {
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(ex, eyeY, headR * 0.17, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, headR * 0.19, headR * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(ex + headR * 0.03, eyeY, headR * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + headR * 0.06, eyeY - headR * 0.05, headR * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
    // Eyebrows based on emotion
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const tiltBrow = emotion === 'angry' ? side * 4 : emotion === 'sad' ? -side * 4 : 0;
    ctx.moveTo(ex - headR * 0.17, eyeY - headR * 0.3 - tiltBrow);
    ctx.lineTo(ex + headR * 0.17, eyeY - headR * 0.3 + tiltBrow);
    ctx.stroke();
  });

  if (char.prop === 'glasses') {
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-headR * 0.05, eyeY - headR * 0.2, headR * 0.42, headR * 0.36);
    ctx.strokeRect(-headR * 0.52, eyeY - headR * 0.2, headR * 0.42, headR * 0.36);
  }

  // Animated lip-synced mouth
  const mouthY = headY + headR * 0.42;
  const mouthOpen = isSpeaker || action === 'talk' ? Math.abs(Math.sin(t * 14)) * headR * 0.2 : 0;
  ctx.strokeStyle = '#7C2D12';
  ctx.fillStyle = '#991B1B';
  ctx.lineWidth = 2.2;
  if (mouthOpen > 2) {
    ctx.beginPath();
    ctx.ellipse(headR * 0.06, mouthY, headR * 0.18, mouthOpen, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    if (emotion === 'sad') {
      ctx.arc(headR * 0.06, mouthY + headR * 0.12, headR * 0.18, Math.PI * 1.15, Math.PI * 1.85);
    } else {
      ctx.arc(headR * 0.06, mouthY - headR * 0.04, headR * 0.18, Math.PI * 0.15, Math.PI * 0.85);
    }
    ctx.stroke();
  }

  // Front Arm + Prop
  ctx.save();
  ctx.translate(s * 0.16, -s * 0.5);
  ctx.rotate(armSwing);
  ctx.fillStyle = char.primaryColor;
  drawRoundedRect(ctx, -s * 0.045, 0, s * 0.09, s * 0.24, s * 0.045);
  ctx.fill();
  ctx.strokeStyle = outlineColor;
  ctx.stroke();
  ctx.fillStyle = char.skinOrFurColor;
  ctx.beginPath();
  ctx.arc(0, s * 0.25, s * 0.05, 0, Math.PI * 2);
  ctx.fill();
  if (char.prop !== 'none' && char.prop !== 'crown' && char.prop !== 'glasses' && char.prop !== 'wings') {
    drawProp(ctx, char.prop, 0, s * 0.25, s / 160, char.accentColor, t);
  }
  ctx.restore();

  ctx.restore();

  // Character name tag cleanly below shadow
  ctx.save();
  ctx.font = `600 ${Math.max(11, Math.round(baseSize * 0.08))}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  const labelW = ctx.measureText(char.name).width + 16;
  drawRoundedRect(ctx, stageX - labelW / 2, groundY + 12, labelW, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(char.name, stageX, groundY + 27);
  ctx.restore();
}

function applyCameraTransform(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  motion: CameraMotion,
  progress: number,
  t: number
): number {
  let zoom = 1;
  let offsetX = 0;
  let offsetY = 0;

  switch (motion) {
    case 'zoom_in':
      zoom = 1 + progress * 0.16;
      break;
    case 'zoom_out':
      zoom = 1.16 - progress * 0.16;
      break;
    case 'pan_left':
      zoom = 1.08;
      offsetX = (0.5 - progress) * w * 0.07;
      break;
    case 'pan_right':
      zoom = 1.08;
      offsetX = (progress - 0.5) * w * 0.07;
      break;
    case 'dolly_hero':
      zoom = 1.04 + Math.sin(progress * Math.PI) * 0.1;
      offsetY = -progress * 10;
      break;
    case 'action_shake':
      zoom = 1.06;
      offsetX = Math.sin(t * 36) * 4.5;
      offsetY = Math.cos(t * 29) * 3.5;
      break;
    case 'wide_establishing':
    default:
      zoom = 1 + progress * 0.04;
      break;
  }

  ctx.translate(w / 2 + offsetX, h / 2 + offsetY);
  ctx.scale(zoom, zoom);
  ctx.translate(-w / 2, -h / 2);
  return offsetX;
}

export function renderFilmFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: AnimatedFilmProject,
  sceneIndex: number,
  sceneElapsedSec: number,
  totalElapsedSec: number,
  cameoImageMap: Record<string, HTMLImageElement>,
  showIntroCard: boolean,
  showEndCard: boolean
) {
  ctx.clearRect(0, 0, width, height);

  if (showIntroCard) {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(0.5, '#312E81');
    grad.addColorStop(1, '#1E1B4B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    drawParticles(ctx, width, height, 'sparkles', totalElapsedSec);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE047';
    ctx.font = `700 ${Math.round(Math.min(width, height) * 0.036)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('SMART ZONE ANIMATED CINEMA', width / 2, height * 0.34);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(Math.min(width, height) * 0.072)}px "Bricolage Grotesque", sans-serif`;
    ctx.fillText(project.title.slice(0, 44), width / 2, height * 0.48);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = `500 ${Math.round(Math.min(width, height) * 0.034)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(project.subtitle.slice(0, 62), width / 2, height * 0.58);
    return;
  }

  if (showEndCard) {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#1E1B4B');
    grad.addColorStop(1, '#0F172A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    drawParticles(ctx, width, height, 'fireflies', totalElapsedSec);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE047';
    ctx.font = `700 ${Math.round(Math.min(width, height) * 0.075)}px "Bricolage Grotesque", sans-serif`;
    ctx.fillText('THE END', width / 2, height * 0.38);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = `600 ${Math.round(Math.min(width, height) * 0.035)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(project.moralOrTagline.slice(0, 74), width / 2, height * 0.52);

    ctx.fillStyle = '#94A3B8';
    ctx.font = `500 ${Math.round(Math.min(width, height) * 0.028)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      `Cast: ${project.characters.map((c) => c.name).join(' · ')}`,
      width / 2,
      height * 0.64
    );
    return;
  }

  const scene: FilmScene | undefined = project.scenes[sceneIndex] || project.scenes[0];
  if (!scene) return;

  const progress = clamp(sceneElapsedSec / Math.max(2, scene.durationSec), 0, 1);

  ctx.save();
  const parallaxOffset = applyCameraTransform(ctx, width, height, scene.camera, progress, totalElapsedSec);

  drawEnvironmentLayer(
    ctx,
    width,
    height,
    scene.environment,
    scene.lighting,
    project.style,
    totalElapsedSec,
    parallaxOffset
  );

  // Optional Cameo Photo Frame inside the scene (from Live Camera or Photo Studio!)
  if (scene.cameoImageUrl && cameoImageMap[scene.cameoImageUrl]) {
    const img = cameoImageMap[scene.cameoImageUrl];
    const fw = Math.min(width * 0.22, 190);
    const fh = fw * 0.75;
    const fx = width * 0.5 - fw / 2;
    const fy = height * 0.14;
    ctx.save();
    ctx.fillStyle = '#FDE68A';
    drawRoundedRect(ctx, fx - 6, fy - 6, fw + 12, fh + 12, 12);
    ctx.fill();
    ctx.beginPath();
    drawRoundedRect(ctx, fx, fy, fw, fh, 8);
    ctx.clip();
    ctx.drawImage(img, fx, fy, fw, fh);
    ctx.restore();
  }

  // Draw animated characters on ground plane
  const groundY = height * 0.72;
  const charSize = Math.min(width, height) * 0.3;

  scene.actors.forEach((actor) => {
    const char = project.characters.find((c) => c.id === actor.characterId) || project.characters[0];
    if (!char) return;
    const stageX = (clamp(actor.xPct, 14, 86) / 100) * width;
    const isSpeaker = scene.dialogueSpeakerId === char.id && Boolean(scene.dialogueText);
    drawFilmCharacter(
      ctx,
      char,
      actor,
      stageX,
      groundY,
      charSize,
      project.style,
      totalElapsedSec,
      isSpeaker
    );
  });

  drawParticles(ctx, width, height, scene.particles, totalElapsedSec);
  ctx.restore();

  // Cinema Letterbox Bars + Scene Badge
  const barH = Math.round(height * 0.065);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
  ctx.fillRect(0, 0, width, barH);
  ctx.fillRect(0, height - barH * 1.85, width, barH * 1.85);

  ctx.fillStyle = '#CBD5E1';
  ctx.textAlign = 'left';
  ctx.font = `600 ${Math.max(11, Math.round(barH * 0.42))}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(`Scene ${sceneIndex + 1}/${project.scenes.length} — ${scene.title}`, 18, barH * 0.65);

  // Subtitles: Narration in first half of scene, Dialogue in second half
  const showDialogue = Boolean(scene.dialogueText && sceneElapsedSec > scene.durationSec * 0.42);
  const speakerChar = project.characters.find((c) => c.id === scene.dialogueSpeakerId);
  const subtitleText = showDialogue
    ? `${speakerChar ? `${speakerChar.name}: ` : ''}${scene.dialogueText}`
    : scene.narration;

  ctx.textAlign = 'center';
  ctx.fillStyle = showDialogue ? '#FDE047' : '#F8FAFC';
  const fontSize = Math.max(13, Math.round(Math.min(width, height) * 0.032));
  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;

  const maxSubW = width * 0.88;
  const words = subtitleText.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(test).width > maxSubW && cur) {
      lines.push(cur);
      cur = word;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);

  const bottomStartY = height - barH * 1.15;
  lines.slice(0, 2).forEach((ln, i) => {
    ctx.fillText(ln, width / 2, bottomStartY + (i - (lines.length > 1 ? 0.45 : 0)) * (fontSize * 1.25));
  });
}
