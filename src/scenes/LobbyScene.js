import Phaser from 'phaser';
import { PLAYER_COLORS, CHARACTER_SHAPES, WEAPONS } from '../../shared/constants.js';

/**
 * Paper.io 2 inspired lobby/start screen.
 * - Name input
 * - Character shape preview (cycling)
 * - Weapon selector (AK / Shotgun)
 * - Play button
 * - Leaderboard + rank display
 */
export class LobbyScene extends Phaser.Scene {
  constructor() { super({ key: 'LobbyScene' }); }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;

    // ─── Background ──────────────────────────────────────────────────
    this.cameras.main.setBackgroundColor('#1a1a2e');

    // Animated paint blobs in background
    for (let i = 0; i < 12; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      const color = parseInt(PLAYER_COLORS[i % PLAYER_COLORS.length].replace('#', ''), 16);
      const blob = this.add.circle(x, y, 20 + Math.random() * 40, color, 0.08);
      this.tweens.add({
        targets: blob,
        x: x + (Math.random() - 0.5) * 200,
        y: y + (Math.random() - 0.5) * 200,
        scaleX: 0.5 + Math.random(),
        scaleY: 0.5 + Math.random(),
        alpha: 0.03 + Math.random() * 0.08,
        duration: 4000 + Math.random() * 4000,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }

    // ─── Title ───────────────────────────────────────────────────────
    const title = this.add.text(W / 2, H * 0.08, 'CHECKPOINT', {
      fontSize: '48px',
      color: '#ffffff',
      fontStyle: 'bold',
      stroke: '#000',
      strokeThickness: 6
    }).setOrigin(0.5);

    this.add.text(W / 2, H * 0.08 + 52, 'PAINT.io', {
      fontSize: '36px',
      color: '#00E6E6',
      fontStyle: 'bold',
      stroke: '#000',
      strokeThickness: 4
    }).setOrigin(0.5);

    // ─── Character preview ───────────────────────────────────────────
    this._shapeIndex = 0;
    this._previewColor = parseInt(PLAYER_COLORS[Math.floor(Math.random() * 6)].replace('#', ''), 16);

    // Preview circle background
    this.add.circle(W / 2, H * 0.32, 50, 0x000000, 0.4);

    this._previewGfx = this.add.graphics().setDepth(5);
    this._drawShapePreview();

    const shapeName = this.add.text(W / 2, H * 0.32 + 60, CHARACTER_SHAPES[0], {
      fontSize: '14px', color: '#aaaaaa'
    }).setOrigin(0.5);
    this._shapeNameText = shapeName;

    // Shape arrows
    const prevBtn = this.add.text(W / 2 - 80, H * 0.32, '◀', {
      fontSize: '32px', color: '#ffffff'
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    prevBtn.on('pointerdown', () => {
      this._shapeIndex = (this._shapeIndex - 1 + CHARACTER_SHAPES.length) % CHARACTER_SHAPES.length;
      this._drawShapePreview();
      shapeName.setText(CHARACTER_SHAPES[this._shapeIndex]);
    });

    const nextBtn = this.add.text(W / 2 + 80, H * 0.32, '▶', {
      fontSize: '32px', color: '#ffffff'
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    nextBtn.on('pointerdown', () => {
      this._shapeIndex = (this._shapeIndex + 1) % CHARACTER_SHAPES.length;
      this._drawShapePreview();
      shapeName.setText(CHARACTER_SHAPES[this._shapeIndex]);
    });

    // ─── Name input ──────────────────────────────────────────────────
    this.add.text(W / 2, H * 0.44, 'YOUR NAME', {
      fontSize: '12px', color: '#888888'
    }).setOrigin(0.5);

    // Simple text-based name display (type to change)
    this._playerName = 'Player';
    this._nameText = this.add.text(W / 2, H * 0.48, this._playerName, {
      fontSize: '22px', color: '#ffffff', stroke: '#000', strokeThickness: 3,
      backgroundColor: '#222244', padding: { x: 16, y: 6 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    // Keyboard input for name
    this.input.keyboard.on('keydown', (e) => {
      if (e.key === 'Backspace') {
        this._playerName = this._playerName.slice(0, -1);
      } else if (e.key.length === 1 && this._playerName.length < 12) {
        this._playerName += e.key;
      }
      this._nameText.setText(this._playerName || '_');
    });

    // ─── Weapon selector ─────────────────────────────────────────────
    this.add.text(W / 2, H * 0.55, 'WEAPON', {
      fontSize: '12px', color: '#888888'
    }).setOrigin(0.5);

    this._selectedWeapon = 'AK';

    const akBtn = this.add.text(W / 2 - 70, H * 0.60, 'AK', {
      fontSize: '20px', color: '#ffffff', fontStyle: 'bold',
      backgroundColor: '#1A8CFF', padding: { x: 20, y: 8 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    const sgBtn = this.add.text(W / 2 + 70, H * 0.60, 'SHOTGUN', {
      fontSize: '20px', color: '#aaaaaa',
      backgroundColor: '#333344', padding: { x: 12, y: 8 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    const weaponDesc = this.add.text(W / 2, H * 0.66, 'Fast fire, tight spray, precise', {
      fontSize: '11px', color: '#666666'
    }).setOrigin(0.5);

    akBtn.on('pointerdown', () => {
      this._selectedWeapon = 'AK';
      akBtn.setStyle({ color: '#ffffff', fontStyle: 'bold', backgroundColor: '#1A8CFF' });
      sgBtn.setStyle({ color: '#aaaaaa', backgroundColor: '#333344' });
      weaponDesc.setText('Fast fire, tight spray, precise');
    });

    sgBtn.on('pointerdown', () => {
      this._selectedWeapon = 'SHOTGUN';
      sgBtn.setStyle({ color: '#ffffff', fontStyle: 'bold', backgroundColor: '#FF9900' });
      akBtn.setStyle({ color: '#aaaaaa', backgroundColor: '#333344' });
      weaponDesc.setText('5-pellet burst, wide spray, brawler');
    });

    // ─── PLAY button ─────────────────────────────────────────────────
    const playBtn = this.add.text(W / 2, H * 0.76, 'PLAY', {
      fontSize: '36px', color: '#111111', fontStyle: 'bold',
      backgroundColor: '#00E6E6', padding: { x: 50, y: 12 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    // Pulse animation
    this.tweens.add({
      targets: playBtn,
      scaleX: 1.05, scaleY: 1.05,
      duration: 800,
      yoyo: true, repeat: -1,
      ease: 'Sine.easeInOut'
    });

    playBtn.on('pointerover', () => playBtn.setStyle({ backgroundColor: '#33FFE6' }));
    playBtn.on('pointerout', () => playBtn.setStyle({ backgroundColor: '#00E6E6' }));

    playBtn.on('pointerdown', () => {
      // Store selection for GameScene
      this.registry.set('playerName', this._playerName || 'Player');
      this.registry.set('weaponType', this._selectedWeapon);

      this.scene.stop('LobbyScene');
      this.scene.start('GameScene');
      this.scene.start('HUDScene');
    });

    // ─── Rank + Leaderboard ──────────────────────────────────────────
    const rank = parseInt(localStorage.getItem('checkpoint_paint_rank') || '0');

    this.add.text(W / 2, H * 0.87, `RANK: ${rank}`, {
      fontSize: '16px', color: '#FFE000', stroke: '#000', strokeThickness: 3
    }).setOrigin(0.5);

    // Leaderboard
    const lb = JSON.parse(localStorage.getItem('checkpoint_paint_lb') || '[]');
    if (lb.length > 0) {
      this.add.text(20, H * 0.70, 'LEADERBOARD', {
        fontSize: '12px', color: '#888888'
      });
      lb.slice(0, 5).forEach((entry, i) => {
        this.add.text(20, H * 0.70 + 20 + i * 18, `${i + 1}. ${entry.name}  ${entry.rank}`, {
          fontSize: '12px', color: '#cccccc'
        });
      });
    }

    // ─── Version tag ─────────────────────────────────────────────────
    this.add.text(W - 10, H - 10, 'v1.0', {
      fontSize: '10px', color: '#444444'
    }).setOrigin(1, 1);
  }

  _drawShapePreview() {
    const W = this.scale.width;
    const cy = this.scale.height * 0.32;
    const gfx = this._previewGfx;
    const color = this._previewColor;
    const shape = CHARACTER_SHAPES[this._shapeIndex];
    const size = 36;

    gfx.clear();

    gfx.fillStyle(color, 1);

    switch (shape) {
      case 'circle':
        gfx.fillCircle(W / 2, cy, size);
        break;
      case 'roundedSquare':
        gfx.fillRoundedRect(W / 2 - size, cy - size, size * 2, size * 2, 12);
        break;
      case 'wideOval':
        gfx.fillEllipse(W / 2, cy, size * 2.4, size * 1.6);
        break;
      case 'triangle': {
        const cx = W / 2;
        gfx.fillTriangle(
          cx + size, cy,
          cx - size * 0.8, cy + size * 0.8,
          cx - size * 0.8, cy - size * 0.8
        );
        break;
      }
      case 'star': {
        const cx = W / 2;
        const points = 4;
        const inner = size * 0.55;
        const outer = size;
        const step = Math.PI / points;
        gfx.beginPath();
        for (let i = 0; i < points * 2; i++) {
          const r = (i % 2 === 0) ? outer : inner;
          const angle = (i * step) - Math.PI / 2;
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          if (i === 0) gfx.moveTo(x, y);
          else gfx.lineTo(x, y);
        }
        gfx.closePath();
        gfx.fillPath();
        break;
      }
      case 'tallOval':
        gfx.fillEllipse(W / 2, cy, size * 1.4, size * 2.2);
        break;
    }

    // Eyes
    gfx.fillStyle(0xffffff, 1);
    gfx.fillCircle(W / 2 - 8, cy - 4, 5);
    gfx.fillCircle(W / 2 + 8, cy - 4, 5);
    gfx.fillStyle(0x222222, 1);
    gfx.fillCircle(W / 2 - 7, cy - 3, 2.5);
    gfx.fillCircle(W / 2 + 9, cy - 3, 2.5);
  }
}
