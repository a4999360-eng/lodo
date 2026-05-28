/**
 * Luxury Ludo Engine
 * Handles game state, rules, and core logic.
 */

export const PLAYERS = {
    RED: 'red',
    GREEN: 'green',
    YELLOW: 'yellow',
    BLUE: 'blue'
};

export const STAGES = {
    SETUP: 'setup',
    ROLLING: 'rolling',
    MOVING: 'moving',
    CAPTURING: 'capturing',
    FINISHED: 'finished'
};

export class LudoEngine {
    constructor() {
        this.reset();
    }

    reset() {
        this.turn = PLAYERS.RED;
        this.diceRoll = null;
        this.stage = STAGES.SETUP;
        this.players = []; // List of active player colors
        this.pieces = {}; // { player: [ {pos: -1, step: -1, done: false} ] }
        this.winner = null;
        this.consecutiveSixes = 0;
    }

    initGame(playerCount) {
        this.reset();
        const colors = [PLAYERS.RED, PLAYERS.GREEN, PLAYERS.YELLOW, PLAYERS.BLUE];
        this.players = colors.slice(0, playerCount);
        
        this.players.forEach(color => {
            this.pieces[color] = [0, 1, 2, 3].map(id => ({
                id,
                pos: -1, // -1 means in base
                step: -1, // step count from start
                done: false
            }));
        });
        
        this.turn = this.players[0];
        this.stage = STAGES.ROLLING;
    }

    rollDice() {
        if (this.stage !== STAGES.ROLLING) return null;
        
        const roll = Math.floor(Math.random() * 6) + 1;
        this.diceRoll = roll;
        
        if (roll === 6) {
            this.consecutiveSixes++;
            if (this.consecutiveSixes === 3) {
                this.diceRoll = null;
                this.consecutiveSixes = 0;
                this.nextTurn();
                return 0; // Invalidated roll
            }
        } else {
            this.consecutiveSixes = 0;
        }

        // Check if player has any legal moves
        const legalMoves = this.getLegalMoves(this.turn, roll);
        if (legalMoves.length === 0) {
            this.stage = STAGES.MOVING; // Briefly to trigger UI, then auto-pass
            setTimeout(() => this.nextTurn(), 1000);
        } else {
            this.stage = STAGES.MOVING;
        }
        
        return roll;
    }

    getLegalMoves(player, roll) {
        return this.pieces[player].filter(piece => {
            if (piece.done) return false;
            
            // If in base, need a 6 to start
            if (piece.pos === -1) {
                return roll === 6;
            }
            
            // Check if move exceeds home
            const nextStep = piece.step + roll;
            return nextStep <= 57; // 51 path steps + 6 home steps
        });
    }

    movePiece(player, pieceId) {
        if (this.stage !== STAGES.MOVING || player !== this.turn) return null;
        
        const piece = this.pieces[player].find(p => p.id === pieceId);
        const roll = this.diceRoll;
        
        // Validation
        if (!piece || piece.done) return null;
        if (piece.pos === -1 && roll !== 6) return null;
        if (piece.step + roll > 57) return null;

        let capture = false;
        
        if (piece.pos === -1) {
            piece.step = 0;
            piece.pos = this.getStartingPos(player);
        } else {
            piece.step += roll;
            if (piece.step === 57) {
                piece.done = true;
                piece.pos = 99; // Finished
            } else {
                piece.pos = this.getPositionAtStep(player, piece.step);
                
                // Check capture (only if not in safe zone or home stretch)
                if (piece.step < 52 && !this.isSafePos(piece.pos)) {
                    capture = this.checkCapture(player, piece.pos);
                }
            }
        }

        // Check if player won
        if (this.pieces[player].every(p => p.done)) {
            this.winner = player;
            this.stage = STAGES.FINISHED;
            return { type: 'win', player };
        }

        // Handle sequential turns
        if (roll === 6 || capture) {
            this.stage = STAGES.ROLLING;
        } else {
            this.nextTurn();
        }

        return { type: capture ? 'capture' : 'move', nextStage: this.stage };
    }

    checkCapture(player, pos) {
        let captured = false;
        for (const otherPlayer of this.players) {
            if (otherPlayer === player) continue;
            
            this.pieces[otherPlayer].forEach(p => {
                if (p.pos === pos && !p.done) {
                    p.pos = -1;
                    p.step = -1;
                    captured = true;
                }
            });
        }
        return captured;
    }

    nextTurn() {
        const currentIndex = this.players.indexOf(this.turn);
        const nextIndex = (currentIndex + 1) % this.players.length;
        this.turn = this.players[nextIndex];
        this.diceRoll = null;
        this.stage = STAGES.ROLLING;
        this.consecutiveSixes = 0;
    }

    // Coordinate Mapping logic
    getStartingPos(player) {
        switch(player) {
            case PLAYERS.RED: return 1;
            case PLAYERS.GREEN: return 14;
            case PLAYERS.YELLOW: return 27;
            case PLAYERS.BLUE: return 40;
        }
    }

    getPositionAtStep(player, step) {
        if (step > 51) return 100 + step; // Home stretch
        const start = this.getStartingPos(player);
        return ((start + step - 1) % 52) + 1;
    }

    isSafePos(pos) {
        const safeSpots = [1, 9, 14, 22, 27, 35, 40, 48];
        return safeSpots.includes(pos);
    }
}
