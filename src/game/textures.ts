import * as THREE from 'three';
import { EnvironmentTheme } from './types';

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createGroundTexture(
  theme: EnvironmentTheme,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512);
  const w = canvas.width;
  const h = canvas.height;

  const baseColors: Record<EnvironmentTheme, string> = {
    street: '#1f242d',
    hospital: '#253238',
    cemetery: '#1b241c',
    school: '#2b2523',
    forest: '#162016',
    lab: '#1a2426',
    ruined_city: '#241e1f',
    military: '#262922',
    kingdom: '#1f1522',
    boss_citadel: '#211315',
  };

  ctx.fillStyle = baseColors[theme];
  ctx.fillRect(0, 0, w, h);

  // Subtle organic / stone grit
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = Math.random() * 3 + 0.6;
    const shade = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.16)';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, r, r);
  }

  if (theme === 'hospital' || theme === 'lab' || theme === 'school') {
    // Tiled floor grid
    ctx.strokeStyle =
      theme === 'lab' ? 'rgba(52, 211, 153, 0.14)' : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    const step = 64;
    for (let i = 0; i <= w; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  } else if (theme === 'street' || theme === 'ruined_city') {
    // Cracked asphalt + faded road markings
    ctx.fillStyle = 'rgba(234, 179, 8, 0.14)';
    ctx.fillRect(w * 0.48, 24, w * 0.04, 160);
    ctx.fillRect(w * 0.48, 260, w * 0.04, 160);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 2;
    for (let c = 0; c < 12; c++) {
      ctx.beginPath();
      let cx = Math.random() * w;
      let cy = Math.random() * h;
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 48;
        cy += (Math.random() - 0.5) * 48;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  } else if (theme === 'kingdom' || theme === 'boss_citadel') {
    // Dark stone runes & cracks
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.18)';
    ctx.lineWidth = 2;
    const step = 128;
    for (let x = 0; x < w; x += step) {
      for (let y = 0; y < h; y += step) {
        ctx.strokeRect(x + 4, y + 4, step - 8, step - 8);
      }
    }
  } else if (theme === 'military') {
    // Concrete tarmac slabs
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= w; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  }

  // Occasional cartoon blood / grime splatter marks
  for (let b = 0; b < 5; b++) {
    const bx = Math.random() * w;
    const by = Math.random() * h;
    const br = 8 + Math.random() * 14;
    ctx.fillStyle =
      theme === 'lab' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(127, 29, 29, 0.18)';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  texture.anisotropy = Math.min(8, maxAnisotropy || 4);
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createBuildingFacadeTexture(accentHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = '#1b202b';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal concrete bands
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 3);
  }

  // Cartoon lit & darkened windows
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const wx = 20 + col * 58;
      const wy = 20 + row * 58;
      const lit = (row * 7 + col * 3) % 5 === 0;
      ctx.fillStyle = lit ? accentHex : '#0d1017';
      ctx.fillRect(wx, wy, 36, 38);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, wy, 36, 38);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
