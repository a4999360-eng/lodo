/**
 * Luxury Ludo - Obsidian Series Game Script
 * Fully upgraded to professional standard, 60fps performance,
 * featuring step-by-step hopping, 3D dice, audio chimes, and canvas confetti.
 */

// --- ENGINE LOGIC ---
const PLAYERS = {
    RED: 'red',
    GREEN: 'green',
    YELLOW: 'yellow',
    BLUE: 'blue'
};

const STAGES = {
    SETUP: 'setup',
    ROLLING: 'rolling',
    MOVING: 'moving',
    FINISHED: 'finished'
};

class LudoEngine {
    constructor() {
        this.reset();
    }

    reset() {
        this.turn = PLAYERS.RED;
        this.diceRoll = null;
        this.stage = STAGES.SETUP;
        this.players = [];
        this.pieces = {};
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
                pos: -1,   // -1 = base yard
                step: -1,  // -1 = inactive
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
        
        // Handle three consecutive sixes rule
        if (roll === 6) {
            this.consecutiveSixes++;
            if (this.consecutiveSixes === 3) {
                this.diceRoll = null;
                this.consecutiveSixes = 0;
                this.nextTurn();
                return 0; // Skip turn
            }
        } else {
            this.consecutiveSixes = 0;
        }

        this.stage = STAGES.MOVING;
        return roll;
    }

    getLegalMoves(player, roll) {
        if (!this.pieces[player] || roll === null || roll === 0) return [];
        return this.pieces[player].filter(piece => {
            if (piece.done) return false;
            // From base requires exactly a 6
            if (piece.pos === -1) return roll === 6;
            // Check if within bounds
            const nextStep = piece.step + roll;
            return nextStep <= 57;
        });
    }

    // Pre-calculate step-by-step path coordinates for animations
    getPathForPiece(player, pieceId, roll) {
        const piece = this.pieces[player].find(p => p.id === pieceId);
        if (!piece || roll === null || roll === 0) return [];

        const path = [];
        const startStep = piece.step;

        if (piece.pos === -1) {
            // Releasing from base to start cell
            if (roll === 6) {
                path.push({ pos: this.getStartingPos(player), step: 0 });
            }
        } else {
            for (let s = startStep + 1; s <= startStep + roll; s++) {
                if (s === 57) {
                    path.push({ pos: 99, step: 57 }); // Goal / Home Triangle
                } else if (s > 51) {
                    path.push({ pos: 100 + s, step: s }); // Home stretch
                } else {
                    path.push({ pos: this.getPositionAtStep(player, s), step: s }); // Normal path
                }
            }
        }
        return path;
    }

    movePiece(player, pieceId) {
        if (this.stage !== STAGES.MOVING || player !== this.turn) return null;
        const piece = this.pieces[player].find(p => p.id === pieceId);
        const roll = this.diceRoll;
        
        if (!piece || piece.done) return null;
        if (piece.pos === -1 && roll !== 6) return null;
        if (piece.step + roll > 57) return null;

        let capture = false;
        let reachedHome = false;

        if (piece.pos === -1) {
            // Deploy piece
            piece.step = 0;
            piece.pos = this.getStartingPos(player);
        } else {
            piece.step += roll;
            if (piece.step === 57) {
                piece.done = true;
                piece.pos = 99;
                reachedHome = true;
            } else {
                piece.pos = this.getPositionAtStep(player, piece.step);
                
                // Safe Zone & Capture Check
                if (piece.step < 52 && !this.isSafePos(piece.pos)) {
                    capture = this.checkCapture(player, piece.pos);
                }
            }
        }

        // Check Victory
        if (this.pieces[player].every(p => p.done)) {
            this.winner = player;
            this.stage = STAGES.FINISHED;
            return { type: 'win', player };
        }

        // Ludo Turn Sequencing rules (Extra turn on 6, Capture, or Goal)
        if (roll === 6 || capture || reachedHome) {
            this.stage = STAGES.ROLLING;
            this.diceRoll = null;
        } else {
            this.nextTurn();
        }

        return { 
            type: reachedHome ? 'home' : (capture ? 'capture' : 'move'), 
            nextStage: this.stage 
        };
    }

    checkCapture(player, pos) {
        let captured = false;
        for (const otherPlayer of this.players) {
            if (otherPlayer === player) continue;
            this.pieces[otherPlayer].forEach(p => {
                if (p.pos === pos && !p.done) {
                    // Reset opponent piece to base yard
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

    getStartingPos(player) {
        switch(player) {
            case PLAYERS.RED: return 1;
            case PLAYERS.GREEN: return 14;
            case PLAYERS.YELLOW: return 27;
            case PLAYERS.BLUE: return 40;
        }
    }

    getPositionAtStep(player, step) {
        if (step > 51) return 100 + step;
        const start = this.getStartingPos(player);
        return ((start + step - 1) % 52) + 1;
    }

    isSafePos(pos) {
        const safeSpots = [1, 9, 14, 22, 27, 35, 40, 48];
        return safeSpots.includes(pos);
    }
}

// --- CONFETTI SYSTEM ---
class ConfettiController {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        this.particles = [];
        this.animationFrame = null;
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    burst(xGrid, yGrid, colors = ['#d4af37', '#ff4d6d', '#70e000', '#ffd166', '#48cae4']) {
        const board = document.getElementById('ludo-board');
        if (!board) return;
        const rect = board.getBoundingClientRect();
        const cellSize = rect.width / 15;
        const pxX = rect.left + window.scrollX + (xGrid * cellSize) + (cellSize / 2);
        const pxY = rect.top + window.scrollY + (yGrid * cellSize) + (cellSize / 2);
        
        this.createParticles(pxX, pxY, 60, colors);
    }

    victory(colors = ['#d4af37', '#ff4d6d', '#70e000', '#ffd166', '#48cae4']) {
        const shower = () => {
            this.createParticles(Math.random() * this.canvas.width, -20, 6, colors);
            if (this.particles.length < 350) {
                this.victoryTimeout = setTimeout(shower, 100);
            }
        };
        shower();
    }

    stop() {
        clearTimeout(this.victoryTimeout);
        this.particles = [];
    }

    createParticles(x, y, count, colors) {
        for (let i = 0; i < count; i++) {
            this.particles.push({
                x,
                y,
                size: Math.random() * 8 + 4,
                color: colors[Math.floor(Math.random() * colors.length)],
                speedX: (Math.random() - 0.5) * 14,
                speedY: (Math.random() - 0.5) * 14 - 6,
                gravity: 0.28,
                rotation: Math.random() * 360,
                rotationSpeed: (Math.random() - 0.5) * 12,
                opacity: 1
            });
        }
        this.startLoop();
    }

    startLoop() {
        if (!this.animationFrame) {
            const loop = () => {
                this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
                let active = false;

                for (let i = this.particles.length - 1; i >= 0; i--) {
                    const p = this.particles[i];
                    p.x += p.speedX;
                    p.y += p.speedY;
                    p.speedY += p.gravity;
                    p.rotation += p.rotationSpeed;
                    p.opacity -= 0.016;

                    if (p.opacity <= 0 || p.y > this.canvas.height) {
                        this.particles.splice(i, 1);
                    } else {
                        active = true;
                        this.ctx.save();
                        this.ctx.globalAlpha = p.opacity;
                        this.ctx.translate(p.x, p.y);
                        this.ctx.rotate((p.rotation * Math.PI) / 180);
                        this.ctx.fillStyle = p.color;
                        this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
                        this.ctx.restore();
                    }
                }

                if (active || this.particles.length > 0) {
                    this.animationFrame = requestAnimationFrame(loop);
                } else {
                    this.animationFrame = null;
                }
            };
            loop();
        }
    }
}

// --- UI CONTROLLER ---
class UIController {
    constructor() {
        this.board = document.getElementById('ludo-board');
        this.statusText = document.querySelector('.status-text');
        this.dice = document.getElementById('dice');
        this.rollBtn = document.getElementById('roll-btn');
        this.playerPanel = document.getElementById('player-panel');
        this.coordinates = this.generateCoordinates();
        this.homeStretches = this.generateHomeStretches();
    }

    generateCoordinates() {
        const path = [];
        for(let i=0; i<=5; i++) path.push([6, i]);
        for(let i=5; i>=0; i--) path.push([i, 6]);
        path.push([0, 7]);
        for(let i=0; i<=5; i++) path.push([i, 8]);
        for(let i=9; i<=14; i++) path.push([6, i]);
        path.push([7, 14]);
        for(let i=14; i>=9; i--) path.push([8, i]);
        for(let i=9; i<=14; i++) path.push([i, 8]);
        path.push([14, 7]);
        for(let i=14; i>=9; i--) path.push([i, 6]);
        for(let i=5; i>=0; i--) path.push([8, i]);
        path.push([7, 0]);
        return path;
    }

    generateHomeStretches() {
        return {
            red: Array.from({length: 6}, (_, i) => [7, i + 1]),
            green: Array.from({length: 6}, (_, i) => [i + 1, 7]),
            yellow: Array.from({length: 6}, (_, i) => [7, 13 - i]),
            blue: Array.from({length: 6}, (_, i) => [13 - i, 7])
        };
    }

    initBoard(players) {
        this.board.innerHTML = '';
        for (let r = 0; r < 15; r++) {
            for (let c = 0; c < 15; c++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.dataset.row = r;
                cell.dataset.col = c;
                this.styleCell(cell, r, c);
                this.board.appendChild(cell);
            }
        }
        this.renderBases(players);
        this.renderPlayers(players);
    }

    styleCell(cell, r, c) {
        if (r === 7 && c === 7) {
            cell.classList.add('center-home');
            
            const tRed = document.createElement('div');
            tRed.className = 'center-triangle red-tri';
            const tGreen = document.createElement('div');
            tGreen.className = 'center-triangle green-tri';
            const tYellow = document.createElement('div');
            tYellow.className = 'center-triangle yellow-tri';
            const tBlue = document.createElement('div');
            tBlue.className = 'center-triangle blue-tri';
            
            const crest = document.createElement('div');
            crest.className = 'center-crest';
            crest.innerHTML = '👑';
            
            cell.appendChild(tRed);
            cell.appendChild(tGreen);
            cell.appendChild(tYellow);
            cell.appendChild(tBlue);
            cell.appendChild(crest);
        }
        
        const safeArr = [[6,1], [1,8], [8,13], [13,6], [6,2], [2,8], [8,12], [12,6]];
        if(safeArr.some(([sr, sc]) => sr === r && sc === c)) cell.classList.add('safe-spot');
        if (r === 7 && c >= 1 && c <= 6) cell.classList.add('home-cell', 'red');
        if (c === 7 && r >= 1 && r <= 6) cell.classList.add('home-cell', 'green');
        if (r === 7 && c >= 8 && c <= 13) cell.classList.add('home-cell', 'yellow');
        if (c === 7 && r >= 8 && r <= 13) cell.classList.add('home-cell', 'blue');
    }

    renderBases(players) {
        const bases = [
            { id: 'red', r: 0, c: 0 },
            { id: 'green', r: 0, c: 9 },
            { id: 'yellow', r: 9, c: 9 },
            { id: 'blue', r: 9, c: 0 }
        ];
        bases.forEach(b => {
            if (!players.includes(b.id)) return;
            const container = document.createElement('div');
            container.className = `base ${b.id}`;
            container.style.gridArea = `${b.r + 1} / ${b.c + 1} / span 6 / span 6`;
            const inner = document.createElement('div');
            inner.className = 'base-inner';
            for(let i=0; i<4; i++) {
                const slot = document.createElement('div');
                slot.className = 'piece-slot';
                slot.id = `slot-${b.id}-${i}`;
                inner.appendChild(slot);
            }
            container.appendChild(inner);
            this.board.appendChild(container);
        });
    }

    renderPlayers(players) {
        this.playerPanel.innerHTML = '';
        players.forEach(p => {
            const card = document.createElement('div');
            card.className = `player-card ${p}`;
            card.id = `card-${p}`;
            card.innerHTML = `
                <div class="avatar"></div>
                <div class="info">
                    <div class="name">${p.toUpperCase()}</div>
                    <div class="score">Pieces Home: 0/4</div>
                </div>
            `;
            this.playerPanel.appendChild(card);
        });
    }

    updatePieces(piecesData, activePlayer, legalMoves = [], onPieceClick = null) {
        // Group tracks of overlapping tokens
        const cellGroups = {};

        Object.keys(piecesData).forEach(player => {
            piecesData[player].forEach(piece => {
                let cellId = null;
                let targetCell = null;

                if (piece.pos === -1) {
                    cellId = `slot-${player}-${piece.id}`;
                    targetCell = document.getElementById(cellId);
                } else if (piece.pos === 99) {
                    // Reached home, placed inside goal
                    targetCell = document.querySelector('.center-home');
                    cellId = 'center-home';
                } else if (piece.pos > 100) {
                    const step = piece.pos - 101;
                    const [r, c] = this.homeStretches[player][step];
                    cellId = `home-${player}-${step}`;
                    targetCell = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
                } else {
                    const [r, c] = this.coordinates[piece.pos - 1];
                    cellId = `cell-${r}-${c}`;
                    targetCell = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
                }

                if (targetCell) {
                    let el = document.getElementById(`piece-${player}-${piece.id}`);
                    if (!el) {
                        el = document.createElement('div');
                        el.id = `piece-${player}-${piece.id}`;
                        el.className = `piece ${player}`;
                    }

                    // Available actions highlights
                    const isPlayable = (player === activePlayer && legalMoves.some(m => m.id === piece.id));
                    if (isPlayable) {
                        el.classList.add('playable');
                    } else {
                        el.classList.remove('playable');
                    }

                    targetCell.appendChild(el);

                    // Click handler
                    if (onPieceClick) {
                        el.onclick = (e) => {
                            e.stopPropagation();
                            onPieceClick(player, piece.id);
                        };
                    }

                    // Store reference for stacking offsets calculation
                    if (piece.pos !== -1 && piece.pos !== 99) {
                        if (!cellGroups[cellId]) cellGroups[cellId] = [];
                        cellGroups[cellId].push(el);
                    } else {
                        // Reset offsets for base and goal
                        el.style.setProperty('--offset-x', '0px');
                        el.style.setProperty('--offset-y', '0px');
                    }
                }
            });
        });

        // Compute circular arrangement offset variables for stacked pieces
        Object.keys(cellGroups).forEach(cellId => {
            const list = cellGroups[cellId];
            const count = list.length;
            list.forEach((el, idx) => {
                if (count > 1) {
                    const angle = (idx / count) * 2 * Math.PI;
                    const radius = 6; // px radius circular offset
                    const ox = Math.round(Math.cos(angle) * radius);
                    const oy = Math.round(Math.sin(angle) * radius);
                    el.style.setProperty('--offset-x', `${ox}px`);
                    el.style.setProperty('--offset-y', `${oy}px`);
                } else {
                    el.style.setProperty('--offset-x', '0px');
                    el.style.setProperty('--offset-y', '0px');
                }
            });
        });
    }

    animatePiecePath(player, pieceId, pathList, audio, callback) {
        const el = document.getElementById(`piece-${player}-${pieceId}`);
        if (!el || pathList.length === 0) {
            callback();
            return;
        }

        // Temporarily clear pulses during path jumps
        el.classList.remove('playable');

        let stepIndex = 0;
        const moveNext = () => {
            if (stepIndex >= pathList.length) {
                el.classList.remove('hopping');
                callback();
                return;
            }

            const target = pathList[stepIndex];
            let targetCell = null;

            if (target.pos === -1) {
                targetCell = document.getElementById(`slot-${player}-${pieceId}`);
            } else if (target.pos === 99) {
                targetCell = document.querySelector('.center-home');
            } else if (target.pos > 100) {
                const step = target.pos - 101;
                const [r, c] = this.homeStretches[player][step];
                targetCell = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
            } else {
                const [r, c] = this.coordinates[target.pos - 1];
                targetCell = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
            }

            if (targetCell) {
                // Restart jump hopping animations
                el.classList.remove('hopping');
                void el.offsetWidth;
                el.classList.add('hopping');

                targetCell.appendChild(el);
                if (audio) audio.playMove();

                // Goal blast triggers
                if (target.pos === 99 && stepIndex === pathList.length - 1) {
                    if (window.confettiController) {
                        window.confettiController.burst(7, 7); // Center coordinates grid
                    }
                }
            }

            stepIndex++;
            setTimeout(moveNext, 240); // 240ms duration is optimal for dynamic game speed
        };

        moveNext();
    }

    animateDice(value, callback) {
        const rotations = {
            1: { x: 0, y: 0 },
            2: { x: -90, y: 0 },
            3: { x: 0, y: -90 },
            4: { x: 0, y: 90 },
            5: { x: 90, y: 0 },
            6: { x: 0, y: 180 }
        };
        
        const target = rotations[value];
        // Generate high velocity rotation values
        const extraX = (Math.floor(Math.random() * 3) + 4) * 360;
        const extraY = (Math.floor(Math.random() * 3) + 4) * 360;
        const extraZ = (Math.floor(Math.random() * 2) + 2) * 360;
        
        const targetX = target.x + extraX;
        const targetY = target.y + extraY;
        const targetZ = extraZ;
        
        this.dice.style.transition = 'transform 1.1s cubic-bezier(0.19, 1, 0.22, 1)';
        this.dice.style.transform = `rotateX(${targetX}deg) rotateY(${targetY}deg) rotateZ(${targetZ}deg)`;
        
        if (callback) {
            setTimeout(callback, 1150);
        }
    }

    setStatus(text) {
        this.statusText.textContent = text;
    }

    setActivePlayer(player) {
        document.querySelectorAll('.player-card').forEach(c => c.classList.remove('active'));
        document.getElementById(`card-${player}`)?.classList.add('active');
    }
}

// --- AUDIO SYNTHESIZER ---
class AudioManager {
    constructor() {
        this.ctx = null;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    playDice() {
        this.init();
        if (this.ctx.state === 'suspended') this.ctx.resume();

        const now = this.ctx.currentTime;
        // Dice rattle texture (random fast clicks)
        for (let i = 0; i < 6; i++) {
            const timeOffset = i * 0.08;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(120 + Math.random() * 80, now + timeOffset);
            osc.frequency.exponentialRampToValueAtTime(30, now + timeOffset + 0.06);
            
            gain.gain.setValueAtTime(0.04, now + timeOffset);
            gain.gain.exponentialRampToValueAtTime(0.001, now + timeOffset + 0.06);
            
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start(now + timeOffset);
            osc.stop(now + timeOffset + 0.06);
        }
    }

    playMove() {
        this.init();
        if (this.ctx.state === 'suspended') this.ctx.resume();

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(380, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(760, this.ctx.currentTime + 0.16);
        
        gain.gain.setValueAtTime(0.03, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.16);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start();
        osc.stop(this.ctx.currentTime + 0.16);
    }

    playCapture() {
        this.init();
        if (this.ctx.state === 'suspended') this.ctx.resume();

        const now = this.ctx.currentTime;
        
        // Deep power drop synthetics
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(580, now);
        osc.frequency.exponentialRampToValueAtTime(90, now + 0.35);
        
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(now + 0.35);

        // High frequency chime burst overlay
        const osc2 = this.ctx.createOscillator();
        const gain2 = this.ctx.createGain();
        osc2.type = 'square';
        osc2.frequency.setValueAtTime(1200, now);
        osc2.frequency.exponentialRampToValueAtTime(400, now + 0.2);
        
        gain2.gain.setValueAtTime(0.04, now);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        
        osc2.connect(gain2);
        gain2.connect(this.ctx.destination);
        osc2.start();
        osc2.stop(now + 0.2);
    }

    playWin() {
        this.init();
        if (this.ctx.state === 'suspended') this.ctx.resume();

        const now = this.ctx.currentTime;
        // Luxury major arpeggio sweeps
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.08);
            
            gain.gain.setValueAtTime(0.06, now + idx * 0.08);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.6);
            
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start(now + idx * 0.08);
            osc.stop(now + idx * 0.08 + 0.6);
        });
    }
}

// --- GAME SYSTEM CONTROLLER ---
class GameController {
    constructor() {
        this.engine = new LudoEngine();
        this.ui = new UIController();
        this.audio = new AudioManager();
        window.confettiController = new ConfettiController('confetti-canvas');
        this.init();
    }

    init() {
        const loginOverlay = document.getElementById('login-overlay');
        const setupOverlay = document.getElementById('setup-overlay');
        const confirmBtn = document.getElementById('confirm-setup');
        const countButtons = document.querySelectorAll('.player-count-select button');
        const guestBtn = document.getElementById('guest-login-btn');
        let selectedCount = 4;

        // Guest sign-in flow
        if (guestBtn) {
            guestBtn.addEventListener('click', () => {
                const profileContainer = document.getElementById("user-profile");
                if (profileContainer) {
                    profileContainer.innerHTML = `
                        <div class="user-avatar-wrapper">
                            <span style="font-size: 1.1rem; filter: drop-shadow(0 0 4px var(--gold));">👤</span>
                        </div>
                        <span class="user-name">Guest Player</span>
                    `;
                    profileContainer.style.display = 'flex';
                }
                
                // Swap Overlays smoothly
                if (loginOverlay) loginOverlay.classList.add('hidden');
                if (setupOverlay) setupOverlay.classList.remove('hidden');
                this.audio.init();
            });
        }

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

        this.ui.rollBtn.addEventListener('click', () => this.handleRoll());
        
        document.getElementById('reset-btn').addEventListener('click', () => {
            location.reload();
        });

        document.getElementById('play-again-btn').addEventListener('click', () => {
            window.confettiController.stop();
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

        const rollValue = this.engine.rollDice();
        this.audio.playDice();

        this.ui.animateDice(rollValue || 1, () => {
            if (rollValue === 0) {
                this.ui.setStatus("Triple 6! Turn skipped.");
                setTimeout(() => {
                    this.updateUI();
                }, 1000);
            } else {
                const legalMoves = this.engine.getLegalMoves(this.engine.turn, rollValue);
                if (legalMoves.length === 0) {
                    this.ui.setStatus(`${this.engine.turn.toUpperCase()} has no legal moves.`);
                    setTimeout(() => {
                        this.engine.nextTurn();
                        this.updateUI();
                    }, 1400);
                } else {
                    this.updateUI(legalMoves);
                    this.ui.setStatus(`Roll: ${rollValue} - Move a piece`);
                }
            }
        });
    }

    handlePieceClick(player, pieceId) {
        if (this.engine.stage !== STAGES.MOVING || player !== this.engine.turn) return;

        // Verify validity of target action
        const rollValue = this.engine.diceRoll;
        const legalMoves = this.engine.getLegalMoves(player, rollValue);
        if (!legalMoves.some(m => m.id === pieceId)) return;

        // Perform step-by-step navigation calculations
        const pathCoordinates = this.engine.getPathForPiece(player, pieceId, rollValue);

        // Terminate available actions pulse while animating
        this.ui.updatePieces(this.engine.pieces, this.engine.turn, []);

        this.ui.animatePiecePath(player, pieceId, pathCoordinates, this.audio, () => {
            const result = this.engine.movePiece(player, pieceId);
            if (result) {
                if (result.type === 'capture') {
                    this.audio.playCapture();
                    this.ui.setStatus("A Royal Capture!");
                } else if (result.type === 'home') {
                    this.ui.setStatus("Kingdom Piece Safe in Center!");
                }
                
                if (result.type === 'win') {
                    this.handleWin(player);
                } else {
                    this.updateUI();
                }
            }
        });
    }

    updateUI(legalMoves = []) {
        this.ui.updatePieces(
            this.engine.pieces, 
            this.engine.turn, 
            legalMoves,
            (p, id) => this.handlePieceClick(p, id)
        );
        this.ui.setActivePlayer(this.engine.turn);
        
        if (this.engine.stage === STAGES.ROLLING) {
            this.ui.rollBtn.disabled = false;
            this.ui.setStatus(`${this.engine.turn.toUpperCase()}'s turn to roll`);
        } else {
            this.ui.rollBtn.disabled = true;
        }

        this.engine.players.forEach(p => {
            const homeCount = this.engine.pieces[p].filter(pc => pc.done).length;
            const scoreEl = document.querySelector(`#card-${p} .score`);
            if (scoreEl) scoreEl.textContent = `Pieces Home: ${homeCount}/4`;
        });
    }

    handleWin(player) {
        this.audio.playWin();
        window.confettiController.victory();
        
        const overlay = document.getElementById('winner-overlay');
        const text = document.getElementById('winner-text');
        text.textContent = `${player.toUpperCase()} Kingdom Reigns Supreme!`;
        overlay.classList.remove('hidden');
    }
}

window.handleCredentialResponse = function(response) {
    const responsePayload = parseJwt(response.credential);
    
    // Smooth transition to display user info in luxury glass style
    const profileContainer = document.getElementById("user-profile");
    if (profileContainer) {
        profileContainer.style.opacity = 0;
        setTimeout(() => {
            profileContainer.innerHTML = `
                <div class="user-avatar-wrapper">
                    <img src="${responsePayload.picture}" alt="${responsePayload.name}">
                </div>
                <span class="user-name">Welcome, ${responsePayload.name}</span>
            `;
            profileContainer.style.display = 'flex';
            profileContainer.style.opacity = 1;
        }, 300);
    }
    
    // Transition overlays
    const loginOverlay = document.getElementById('login-overlay');
    const setupOverlay = document.getElementById('setup-overlay');
    if (loginOverlay) loginOverlay.classList.add('hidden');
    if (setupOverlay) setupOverlay.classList.remove('hidden');
    
    console.log("Successful entry from: " + responsePayload.email);
};

function parseJwt (token) {
    var base64Url = token.split('.')[1];
    var base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    var jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload);
}

window.onload = () => { 
    new GameController(); 
};

