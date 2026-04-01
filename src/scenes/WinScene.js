import Phaser from 'phaser';

export class WinScene extends Phaser.Scene {
  constructor() { super({ key: 'WinScene' }); }

  init(data) { this.data2 = data; }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;
    const { winnerId, winnerColor, scores, selfId } = this.data2 || {};

    // Background overlay
    this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.85);

    // Title
    const isWinner = winnerId === selfId;
    this.add.text(W / 2, H * 0.12, isWinner ? 'VICTORY!' : 'GAME OVER', {
      fontSize: '42px',
      color: isWinner ? '#FFE000' : '#ffffff',
      fontStyle: 'bold',
      stroke: '#000',
      strokeThickness: 6
    }).setOrigin(0.5);

    // Winner badge
    const badgeColor = winnerColor || '#ffffff';
    const badgeInt = parseInt(badgeColor.replace('#', ''), 16);
    this.add.circle(W / 2, H * 0.26, 30, badgeInt, 1);
    this.add.text(W / 2, H * 0.26, '1st', {
      fontSize: '18px', color: '#ffffff', fontStyle: 'bold',
      stroke: '#000', strokeThickness: 3
    }).setOrigin(0.5);

    this.add.text(W / 2, H * 0.34, `Winner: ${winnerId || '???'}`, {
      fontSize: '20px', color: badgeColor,
      stroke: '#000', strokeThickness: 3
    }).setOrigin(0.5);

    // Rank points
    if (isWinner) {
      const oldRank = parseInt(localStorage.getItem('checkpoint_paint_rank') || '0');
      const newRank = oldRank + 30;
      localStorage.setItem('checkpoint_paint_rank', String(newRank));

      // Update leaderboard
      const name = this.registry.get('playerName') || 'Player';
      const lb = JSON.parse(localStorage.getItem('checkpoint_paint_lb') || '[]');
      lb.push({ name, rank: newRank, date: Date.now() });
      lb.sort((a, b) => b.rank - a.rank);
      localStorage.setItem('checkpoint_paint_lb', JSON.stringify(lb.slice(0, 20)));

      const rankText = this.add.text(W / 2, H * 0.40, '+30 RANK POINTS!', {
        fontSize: '24px', color: '#FFE000', fontStyle: 'bold',
        stroke: '#000', strokeThickness: 4
      }).setOrigin(0.5).setAlpha(0);

      this.tweens.add({
        targets: rankText,
        alpha: 1, scaleX: 1.2, scaleY: 1.2,
        duration: 600,
        yoyo: true, hold: 1500,
        ease: 'Back.easeOut'
      });
    }

    // Scores list
    if (scores) {
      const sorted = [...scores].sort((a, b) => b.score - a.score).slice(0, 6);
      sorted.forEach((s, i) => {
        const name = s.id ? String(s.id).slice(0, 10) : '???';
        this.add.text(W / 2, H * 0.48 + i * 26, `${i + 1}. ${name}  -  ${s.score} tiles`, {
          fontSize: '15px', color: s.color || '#ffffff',
          stroke: '#000', strokeThickness: 2
        }).setOrigin(0.5);
      });
    }

    // Play Again button
    const btn = this.add.text(W / 2, H * 0.86, 'PLAY AGAIN', {
      fontSize: '28px', color: '#111111', fontStyle: 'bold',
      backgroundColor: '#00E6E6', padding: { x: 30, y: 10 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    this.tweens.add({
      targets: btn,
      scaleX: 1.05, scaleY: 1.05,
      duration: 800,
      yoyo: true, repeat: -1,
      ease: 'Sine.easeInOut'
    });

    btn.on('pointerover', () => btn.setStyle({ backgroundColor: '#33FFE6' }));
    btn.on('pointerout', () => btn.setStyle({ backgroundColor: '#00E6E6' }));
    btn.on('pointerdown', () => {
      // Return to lobby
      this.scene.stop('WinScene');
      this.scene.stop('HUDScene');
      this.scene.stop('GameScene');
      this.scene.start('LobbyScene');
    });
  }
}
