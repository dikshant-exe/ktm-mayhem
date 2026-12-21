import * as THREE from 'three';
import { roads, WORLD_HALF, SPACING, LANDMARK_BLOCKS } from './city.js';

// 2D canvas minimap: roads, traffic, cows, mission target, player.
// s43 legibility pass — the old draw was a dark-navy square with near-
// invisible roads (#3d465c on #1c2333), no landmarks and a field of white
// vehicle dots that read as static noise. Now: block fills, readable road
// lines, landmark markers (plaza stupa + pagoda + east stupa), dimmed
// traffic, and an outlined player arrow.
export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.size = canvas.width;
    this.scale = this.size / (WORLD_HALF * 2 + 10);
  }

  _toMap(x, z) {
    return [
      this.size / 2 + x * this.scale,
      this.size / 2 + z * this.scale,
    ];
  }

  draw(player, traffic, cows, missions, police = null, story = null, city = null) {
    const ctx = this.ctx;
    const s = this.size;
    ctx.clearRect(0, 0, s, s);
    // base: dusty night-map ground
    ctx.fillStyle = '#2a3040';
    ctx.fillRect(0, 0, s, s);

    const half = WORLD_HALF * this.scale;
    const m0 = s / 2 - half;
    // blocks between the road lines (muted fills give the map its shape)
    for (let i = 0; i < roads.length - 1; i++) {
      for (let j = 0; j < roads.length - 1; j++) {
        const [x0] = this._toMap(roads[i] + 5, 0);
        const [x1] = this._toMap(roads[i + 1] - 5, 0);
        const [, y0] = this._toMap(0, roads[j] + 5);
        const [, y1] = this._toMap(0, roads[j + 1] - 5);
        const centre = `${i},${j}`;
        ctx.fillStyle = centre === '4,4' ? '#4a4234' : '#3a4152'; // plaza warm
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
    }
    // landmarks: plaza stupa + the two landmark squares
    const mark = (wx, wz, col, r) => {
      const [x, y] = this._toMap(wx, wz);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1;
      ctx.stroke();
    };
    const pzx = city ? city.plazaCenter.x : (roads[Math.floor(roads.length / 2)] + SPACING / 2);
    const pzz = city ? city.plazaCenter.z : (roads[Math.floor(roads.length / 2)] + SPACING / 2);
    mark(pzx, pzz, '#ffd94d', 4.5);
    for (const key of LANDMARK_BLOCKS) {
      const [bi, bj] = key.split(',').map(Number);
      mark((roads[bi] + roads[bi + 1]) / 2,
        (roads[bj] + roads[bj + 1]) / 2, '#e8a94d', 3);
    }

    // Roads — bright enough to read over the block fills
    ctx.strokeStyle = '#78849e';
    ctx.lineWidth = 3;
    ctx.lineCap = 'butt';
    for (const r of roads) {
      const [mx] = this._toMap(r, 0);
      ctx.beginPath();
      ctx.moveTo(mx, m0);
      ctx.lineTo(mx, m0 + half * 2);
      ctx.stroke();
      const [, mz] = this._toMap(0, r);
      ctx.beginPath();
      ctx.moveTo(m0, mz);
      ctx.lineTo(m0 + half * 2, mz);
      ctx.stroke();
    }

    // Traffic (small dots, dimmed — they were pure white noise)
    ctx.fillStyle = '#aeb6c6';
    for (const v of traffic.vehicles) {
      const [x, y] = this._toMap(v.getPos(_t1).x, _t1.z);
      ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
    }
    // Cows
    ctx.fillStyle = '#efe6c8';
    for (const c of cows.cows) {
      const [x, y] = this._toMap(c.pos.x, c.pos.z);
      ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
    }

    // Police cruisers (when wanted)
    if (police && police.stars > 0) {
      ctx.fillStyle = '#ff4444';
      for (const c of police.cruisers) {
        const [x, y] = this._toMap(c.pos.x, c.pos.z);
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
    }

    // Mission target
    if (missions.target) {
      const [x, y] = this._toMap(missions.target.x, missions.target.z);
      ctx.fillStyle = missions.state === 'toPickup' ? '#ffc94d' : '#4caf50';
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Story target (gold)
    if (story) {
      const t = story.currentTarget();
      if (t) {
        const [x, y] = this._toMap(t.x, t.z);
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // Player: outlined arrow (the bare orange triangle sank into the roads)
    const [px, py] = this._toMap(player.pos.x, player.pos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.heading);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.2, 4.6);
    ctx.lineTo(0, 2.4);
    ctx.lineTo(-4.2, 4.6);
    ctx.closePath();
    ctx.fillStyle = '#ff8b4a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,10,0.9)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
}

const _t1 = new THREE.Vector3();
