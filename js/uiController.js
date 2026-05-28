/**
 * Luxury Ludo UI Controller
 * Manages DOM updates, animations, and coordinate mapping.
 */

export class UIController {
    constructor() {
        this.board = document.getElementById('ludo-board');
        this.statusText = document.querySelector('.status-text');
        this.dice = document.getElementById('dice');
        this.rollBtn = document.getElementById('roll-btn');
        this.playerPanel = document.getElementById('player-panel');
        
        // Coordinate mapping: 52 cells on loop, 1-indexed
        this.coordinates = this.generateCoordinates();
        this.homeStretches = this.generateHomeStretches();
    }

    generateCoordinates() {
        // Mapping step index (1-52) to [row, col]
        const path = [];
        // From [6,0] to [6,5]
        for(let i=0; i<=5; i++) path.push([6, i]);
        // From [5,6] to [0,6]
        for(let i=5; i>=0; i--) path.push([i, 6]);
        // [0,7], [0,8]
        path.push([0, 7]);
        for(let i=0; i<=5; i++) path.push([i, 8]);
        // [6,9] to [6,14]
        for(let i=9; i<=14; i++) path.push([6, i]);
        // [7,14], [8,14]
        path.push([7, 14]);
        for(let i=14; i>=9; i--) path.push([8, i]);
        // [9,8] to [14,8]
        for(let i=9; i<=14; i++) path.push([i, 8]);
        // [14,7], [14,6]
        path.push([14, 7]);
        for(let i=14; i>=9; i--) path.push([i, 6]);
        // [8,5] to [8,0]
        for(let i=5; i>=0; i--) path.push([8, i]);
        // [7,0]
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
        
        // Create 15x15 grid cells
        for (let r = 0; r < 15; r++) {
            for (let c = 0; c < 15; c++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.dataset.row = r;
                cell.dataset.col = c;
                
                // Identify cell type for styling
                this.styleCell(cell, r, c);
                this.board.appendChild(cell);
            }
        }

        // Add Piece Containers (Bases)
        this.renderBases(players);
        this.renderPlayers(players);
    }

    styleCell(cell, r, c) {
        // Base logic for coloring path/safe spots
        if (r === 7 && c === 7) cell.classList.add('center-home');
        
        // Safe spots
        const safeArr = [[6,1], [1,8], [8,13], [13,6], [6,2], [2,8], [8,12], [12,6]]; // Partial
        if(safeArr.some(([sr, sc]) => sr === r && sc === c)) {
            cell.classList.add('safe-spot');
        }

        // Home stretches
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
                <div class="avatar" style="background: var(--${p === 'yellow' ? 'topaz' : p})"></div>
                <div class="info">
                    <div class="name">${p.toUpperCase()}</div>
                    <div class="score">Pieces Home: 0/4</div>
                </div>
            `;
            this.playerPanel.appendChild(card);
        });
    }

    updatePieces(piecesData, activePlayer, onPieceClick) {
        // Remove existing pieces
        document.querySelectorAll('.piece').forEach(p => p.remove());
        
        Object.keys(piecesData).forEach(player => {
            piecesData[player].forEach(piece => {
                const el = document.createElement('div');
                el.className = `piece ${player}`;
                if (player === activePlayer) el.classList.add('active');
                
                let targetCell;
                if (piece.pos === -1) {
                    targetCell = document.getElementById(`slot-${player}-${piece.id}`);
                } else if (piece.pos === 99) {
                    // Piece is home, maybe just hide or place in center
                    return;
                } else if (piece.pos > 100) {
                    // Home stretch
                    const step = piece.pos - 101;
                    const [r, c] = this.homeStretches[player][step];
                    targetCell = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
                } else {
                    const [r, c] = this.coordinates[piece.pos - 1];
                    targetCell = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
                }

                if (targetCell) {
                    targetCell.appendChild(el);
                    el.onclick = () => onPieceClick(player, piece.id);
                }
            });
        });
    }

    animateDice(value, callback) {
        const rotations = {
            1: 'rotateX(0deg) rotateY(0deg)',
            2: 'rotateX(-90deg) rotateY(0deg)',
            3: 'rotateX(0deg) rotateY(-90deg)',
            4: 'rotateX(0deg) rotateY(90deg)',
            5: 'rotateX(90deg) rotateY(0deg)',
            6: 'rotateX(180deg) rotateY(0deg)'
        };
        
        this.dice.style.transform = `rotateX(${Math.random() * 360}deg) rotateY(${Math.random() * 360}deg)`;
        
        setTimeout(() => {
            this.dice.style.transform = rotations[value];
            if (callback) setTimeout(callback, 1000);
        }, 500);
    }

    setStatus(text) {
        this.statusText.textContent = text;
    }

    setActivePlayer(player) {
        document.querySelectorAll('.player-card').forEach(c => c.classList.remove('active'));
        document.getElementById(`card-${player}`)?.classList.add('active');
    }
}
