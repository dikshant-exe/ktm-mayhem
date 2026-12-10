import * as THREE from 'three';
import { roads, WORLD_HALF } from './city.js';

// 2D canvas minimap: roads, traffic, cows, mission target, player.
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

  draw(player, traffic, cows, missions, police = null, story = null) {
    const ctx = this.ctx;
    const s = this.size;
    ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = '#1c2333';
    ctx.fillRect(0, 0, s, s);

    // Roads
    ctx.strokeStyle = '#3d465c';
    ctx.lineWidth = 4;
    const half = WORLD_HALF * this.scale;
    for (const r of roads) {
      const [mx] = this._toMap(r, 0);
      ctx.beginPath();
      ctx.moveTo(mx, s / 2 - half);
      ctx.lineTo(mx, s / 2 + half);
      ctx.stroke();
      const [, mz] = this._toMap(0, r);
      ctx.beginPath();
      ctx.moveTo(s / 2 - half, mz);
      ctx.lineTo(s / 2 + half, mz);
      ctx.stroke();
    }

    // Traffic (small dots)
    ctx.fillStyle = '#c8cfd9';
    for (const v of traffic.vehicles) {
      const [x, y] = this._toMap(v.getPos(_t1).x, _t1.z);
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
    // Cows
    ctx.fillStyle = '#f2e8cf';
    for (const c of cows.cows) {
      const [x, y] = this._toMap(c.pos.x, c.pos.z);
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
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

    // Player: rotated triangle
    const [px, py] = this._toMap(player.pos.x, player.pos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.heading);
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.4, 4);
    ctx.lineTo(-3.4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

const _t1 = new THREE.Vector3();
