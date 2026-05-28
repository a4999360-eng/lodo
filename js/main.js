/**
 * Luxury Ludo Main Entry Point
 * Orchestrates engine, UI, and audio.
 */

import { LudoEngine, STAGES } from './ludoEngine.js';
import { UIController } from './uiController.js';
import { AudioManager } from './audioManager.js';

class GameController {
    constructor() {
        this.engine = new LudoEngine();
        this.ui = new UIController();
        this.audio = new AudioManager();
        
        this.init();
    }

    init() {
        // Setup Screen
        const setupOverlay = document.getElementById('setup-overlay');
        const confirmBtn = document.getElementById('confirm-setup');
        const countButtons = document.querySelectorAll('.player-count-select button');
        let selectedCount = 4;

        countButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                countButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                selectedCount = parseInt(btn.dataset.players);
            });
        });

        confirmBtn.addEventListener('click', () => {
            setupOverlay.classList.add('hidden');
            this.startGame(selectedCount);
        });

        // Game Controls
        this.ui.rollBtn.addEventListener('click', () => this.handleRoll());
        
        document.getElementById('reset-btn').addEventListener('click', () => {
            location.reload();
        });

        document.getElementById('play-again-btn').addEventListener('click', () => {
            document.getElementById('winner-overlay').classList.add('hidden');
            setupOverlay.classList.remove('hidden');
        });
    }

    startGame(count) {
        this.engine.initGame(count);
        this.ui.initBoard(this.engine.players);
        this.updateUI();
        this.ui.setStatus(`${this.engine.turn.toUpperCase()}'s turn to roll`);
        this.ui.rollBtn.disabled = false;
        this.audio.init();
    }

    handleRoll() {
        if (this.engine.stage !== STAGES.ROLLING) return;
        
        this.ui.rollBtn.disabled = true;
        
        // Visual dice roll
        const rollValue = this.engine.rollDice();
        this.audio.playDice();
        
        this.ui.animateDice(rollValue || 1, () => {
            if (rollValue === 0) {
                this.ui.setStatus("Triple 6! Turn skipped.");
                setTimeout(() => this.updateUI(), 1000);
            } else {
                this.updateUI();
                const moves = this.engine.getLegalMoves(this.engine.turn, rollValue);
                if (moves.length === 0) {
                    this.ui.setStatus("No legal moves available.");
                } else {
                    this.ui.setStatus(`Roll: ${rollValue} - Move a piece`);
                }
            }
        });
    }

    handlePieceClick(player, pieceId) {
        if (this.engine.stage !== STAGES.MOVING || player !== this.engine.turn) return;
        
        const result = this.engine.movePiece(player, pieceId);
        if (result) {
            this.audio.playMove();
            if (result.type === 'capture') {
                this.audio.playCapture();
                this.ui.setStatus("A Royal Capture!");
            }
            
            this.updateUI();

            if (result.type === 'win') {
                this.handleWin(player);
            }
        }
    }

    updateUI() {
        this.ui.updatePieces(
            this.engine.pieces, 
            this.engine.turn, 
            (p, id) => this.handlePieceClick(p, id)
        );
        
        this.ui.setActivePlayer(this.engine.turn);
        
        if (this.engine.stage === STAGES.ROLLING) {
            this.ui.rollBtn.disabled = false;
            this.ui.setStatus(`${this.engine.turn.toUpperCase()}'s turn to roll`);
        }
        
        // Update scores
        this.engine.players.forEach(p => {
            const homeCount = this.engine.pieces[p].filter(pc => pc.done).length;
            const scoreEl = document.querySelector(`#card-${p} .score`);
            if (scoreEl) scoreEl.textContent = `Pieces Home: ${homeCount}/4`;
        });
    }

    handleWin(player) {
        this.audio.playWin();
        const overlay = document.getElementById('winner-overlay');
        const text = document.getElementById('winner-text');
        text.textContent = `${player.toUpperCase()} Kingdom Reigns Supreme!`;
        overlay.classList.remove('hidden');
    }
}

// Start the game instance
window.addEventListener('DOMContentLoaded', () => {
    new GameController();
});
