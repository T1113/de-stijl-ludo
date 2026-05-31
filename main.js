const app = {
        state: {
            games: [],
            currentGameIndex: 0,
        },
        replayGameIdx: -1,
        replayStepIdx: 0,
        replayTimer:   null,
        menuOpenId:    null,

        // Color metadata
        COLORS: [
            { color: 'red',    label: '红方', defaultName: '玩家 1 (红)' },
            { color: 'blue',   label: '蓝方', defaultName: '玩家 2 (蓝)' },
            { color: 'green',  label: '绿方', defaultName: '玩家 3 (绿)' },
            { color: 'yellow', label: '黄方', defaultName: '玩家 4 (黄)' },
        ],

        // ===== Cross-shape board path (19x19, 55 cells, clockwise from green TL) =====
        // Total outer track positions = 55. Each position is one move step.
        // Some positions are visually absorbed by takeoff buttons / merged cells but
        // remain valid move-positions so pieces can rest on them.
        TRACK_LEN: 48,
        trackCoords: [
            // ===== 48-CELL REFERENCE LAYOUT =====
            // Outer-corner cells share ONE physical cell between two consecutive trackIdx
            // (e.g. idx 0+1 both live in cell at row7,col1 — diagonal split with ✈ + corner number).
            // Wide cells (3-6/3, 5/7, etc) span multiple grid cells via CUSTOM_GRID.
            [7, 1],  [7, 1],                                  //  0,1   GREEN takeoff corner (seq 1+2, gradient yellow/green)
            [7, 2],                                            //  2     seq 3   GREEN start
            [7, 3],                                            //  3     seq 4   wide (cols 3-6)
            [4, 7],                                            //  4     seq 5   wide (rows 4-6)
            [2, 7],                                            //  5     seq 6   wide (rows 2-3)
            [1, 7],  [1, 8],  [1, 9],  [1, 10],               //  6-9   seq 7-10 (idx 9 = BLUE turn-in ▼)
            [1, 11], [1, 12],                                  // 10,11  seq 11-12
            [1, 13], [1, 13],                                  // 12,13  BLUE takeoff corner (seq 13+14, gradient green/blue)
            [2, 13],                                           // 14     seq 15  BLUE start
            [4, 13],                                           // 15     seq 16  wide (rows 4-6)
            [7, 14],                                           // 16     seq 17  wide (cols 14-16)
            [7, 17],                                           // 17     seq 18  wide (cols 17-18)
            [7, 19], [8, 19], [9, 19], [10, 19],              // 18-21  seq 19-22 (idx 21 = RED turn-in ◀)
            [11, 19], [12, 19],                                // 22,23  seq 23-24
            [13, 19], [13, 19],                                // 24,25  RED takeoff corner (seq 25+26, gradient red/blue)
            [13, 17],                                          // 26     seq 27  RED start (wide cols 17-18)
            [13, 14],                                          // 27     seq 28  wide (cols 14-16)
            [14, 13],                                          // 28     seq 29  wide (rows 14-17)
            [18, 13], [19, 13], [19, 12], [19, 11], [19, 10], // 29-33  seq 30-34 (idx 33 = YELLOW turn-in ▲)
            [19, 9],  [19, 8],                                 // 34,35  seq 35-36
            [19, 7],  [19, 7],                                 // 36,37  YELLOW takeoff corner (seq 37+38, gradient yellow/red)
            [18, 7],                                           // 38     seq 39  YELLOW start
            [14, 7],                                           // 39     seq 40  wide (rows 14-17)
            [13, 5],                                           // 40     seq 41  wide (cols 5-6)
            [13, 2],                                           // 41     seq 42  wide (cols 2-4)
            [13, 1], [12, 1], [11, 1], [10, 1],               // 42-45  seq 43-46 (idx 45 = GREEN turn-in ▶)
            [9, 1],  [8, 1]                                    // 46,47  seq 47-48
        ],

        // Per-cell grid-area overrides (wide / spanning cells).
        CUSTOM_GRID: {
            3:  '7/3/8/7',     // seq 4   wide cols 3-6
            4:  '4/7/7/8',     // seq 5   wide rows 4-6
            5:  '2/7/4/8',     // seq 6   wide rows 2-3
            15: '4/13/7/14',   // seq 16  wide rows 4-6
            16: '7/14/8/17',   // seq 17  wide cols 14-16
            17: '7/17/8/19',   // seq 18  wide cols 17-18
            26: '13/17/14/19', // seq 27  wide cols 17-18
            27: '13/14/14/17', // seq 28  wide cols 14-16
            28: '14/13/18/14', // seq 29  wide rows 14-17
            39: '14/7/18/8',   // seq 40  wide rows 14-17
            40: '13/5/14/7',   // seq 41  wide cols 5-6
            41: '13/2/14/5'    // seq 42  wide cols 2-4
        },

        // 4 outer-corner cells: ONE physical cell, TWO trackIdx, with diagonal-half gradient.
        // gradient: angle in deg + first color (takeoff side) + second color (corner side)
        // takeoffPos / cornerPos: positioning hints for the seq number labels.
        // idx is the lower (takeoff) trackIdx; partner = idx+1 (corner side).
        // Outer-corner = "机场 (airport) + 拐角" cell. Diagonal split line goes through base-facing
        // corner so the airport sector (with ✈) sits on the half adjacent to the player's base:
        //   GREEN base @ TL of board → airport at TL of cell, split BL→TR (135deg)
        //   BLUE  base @ TR of board → airport at TR of cell, split TL→BR (45deg)
        //   RED   base @ BR of board → airport at BR of cell, split BL→TR (135deg)
        //   YELLOW base @ BL of board → airport at BL of cell, split TL→BR (45deg)
        // takeoffSeq is the data-only seq (not displayed). cornerSeq IS displayed on the corner half.
        OUTER_CORNERS: {
            0:  { partner: 1,  area: '7/1/8/2',     gradient: '135deg, var(--m-green)  50%, var(--m-yellow) 50%', takeoffSeq: 1,  cornerSeq: 2,  takeoffColor: 'green',  takeoffPos: 'top:0;left:0;',         cornerPos: 'bottom:3px;right:4px;' },
            12: { partner: 13, area: '1/13/2/14',   gradient: '45deg,  var(--m-green)  50%, var(--m-blue)   50%', takeoffSeq: 13, cornerSeq: 14, takeoffColor: 'blue',   takeoffPos: 'top:0;right:0;',        cornerPos: 'bottom:3px;left:4px;'  },
            24: { partner: 25, area: '13/19/14/20', gradient: '135deg, var(--m-blue)   50%, var(--m-red)    50%', takeoffSeq: 25, cornerSeq: 26, takeoffColor: 'red',    takeoffPos: 'bottom:0;right:0;',     cornerPos: 'top:3px;left:4px;'     },
            36: { partner: 37, area: '19/7/20/8',   gradient: '45deg,  var(--m-yellow) 50%, var(--m-red)    50%', takeoffSeq: 37, cornerSeq: 38, takeoffColor: 'yellow', takeoffPos: 'bottom:0;left:0;',      cornerPos: 'top:3px;right:4px;'    }
        },

        // Decorative path-tile colors per trackIdx (null for outer-corners — gradient instead).
        // Mirrors the reference map's per-cell colorization exactly.
        TILE_COLOR_48: [
            null, null,                                                                                // 0,1  outer
            'green','blue','green','blue','red','yellow','green','blue','red','yellow',                // 2-11   GREEN ARM (top)
            null, null,                                                                                // 12,13 outer
            'blue','red','blue','red','yellow','green','blue','red','yellow','green',                  // 14-23  BLUE ARM (right)
            null, null,                                                                                // 24,25 outer
            'red','yellow','red','yellow','green','blue','red','yellow','green','blue',                // 26-35  RED ARM (bottom)
            null, null,                                                                                // 36,37 outer
            'yellow','green','yellow','green','blue','red','yellow','green','blue','red'               // 38-47  YELLOW ARM (left)
        ],

        // Sequence number to display per trackIdx (1-48). Outer-corners show their two numbers via OUTER_CORNERS.
        SEQ_OF: (() => { const a = []; for (let i = 0; i < 48; i++) a.push(i + 1); return a; })(),

        SKIP_INDICES: new Set(), // no hidden positions in new layout — every trackIdx maps to a visible cell

        // Home corridor coords (homeIdx 0=outer entry, 4=deepest before center).
        homeCoords: {
            'green':  [[10, 2],[10, 3],[10, 4],[10, 5],[10, 7]],
            'blue':   [[ 2,10],[ 3,10],[ 4,10],[ 5,10],[ 7,10]],
            'red':    [[10,18],[10,17],[10,16],[10,14],[10,12]],
            'yellow': [[18,10],[17,10],[16,10],[14,10],[12,10]]
        },
        HOME_GRID_OVERRIDE: {
            green:  { 3: '10/5/11/7',   4: '10/7/11/9'  },
            blue:   { 3: '5/10/7/11',   4: '7/10/9/11'  },
            red:    { 3: '10/14/11/16', 4: '10/12/11/14'},
            yellow: { 3: '14/10/16/11', 4: '12/10/14/11'}
        },

        // Crossing cells — turn-in arrows. Landing here as a non-matching color knocks out that color's home[0].
        CROSSING: { 45: 'green', 9: 'blue', 21: 'red', 33: 'yellow' },
        TURN_ARROW: { green: '▶', blue: '▼', red: '◀', yellow: '▲' },

        // Takeoff lands piece on the AIRPORT sector of its outer-corner cell — player must roll
        // again to advance into the colored arm. (rolling 6 grants the extra roll automatically.)
        START_IDX: { green: 0, blue: 12, red: 24, yellow: 36 },

        // Distance from airport (travelled=0) to turn-in cell (inclusive). Green: 0→45 = 45 cells.
        MAX_TRAVEL: 45,

        // Colored shortcut DASHED LINES through the inner square. Each color's player can use one.
        //   red    shortcut (col 7 vertical):    idx 4  ↔ idx 39
        //   green  shortcut (col 13 vertical):   idx 15 ↔ idx 28
        //   yellow shortcut (row 7 horizontal):  idx 4  ↔ idx 16
        //   blue   shortcut (row 13 horizontal): idx 28 ↔ idx 39
        // Piece of matching color landing on the entry warps to exit.
        SHORTCUTS: {
            red:    { 39: 4 },   // red: jump from bottom (idx 39) up to top (idx 4) via col 7
            green:  { 15: 28 },  // green: jump from top-right (idx 15) down to bottom-right (idx 28) via col 13
            yellow: { 4: 16 },   // yellow: jump along row 7 from top-left (idx 4) to top-right (idx 16)
            blue:   { 28: 39 }   // blue: jump along row 13 from bottom-right (idx 28) to bottom-left (idx 39)
        },
        // Visual rendering data for shortcuts (grid-area for dashed line + endpoint badge numbers).
        SHORTCUT_LINES: [
            { color: 'red',    area: '8/7/13/8',   dir: 'vertical',   from: 4,  to: 39, fromLabel: 'R↧', toLabel: 'R↥' },
            { color: 'green',  area: '8/13/13/14', dir: 'vertical',   from: 15, to: 28, fromLabel: 'G↧', toLabel: 'G↥' },
            { color: 'yellow', area: '7/8/8/13',   dir: 'horizontal', from: 4,  to: 16, fromLabel: 'Y→', toLabel: 'Y←' },
            { color: 'blue',   area: '13/8/14/13', dir: 'horizontal', from: 28, to: 39, fromLabel: 'B→', toLabel: 'B←' }
        ],
        // Corner-connect decorative diagonal cells with C1a/C1b labels (matches reference exactly).
        CORNER_CONNECTS: [
            { area: '7/7/8/8',   gradient: '45deg,  var(--m-red)  50%, var(--m-yellow) 50%', labels: [{pos:'bottom:2px;left:3px',  text:'C1a'},{pos:'top:2px;right:3px', text:'C1b'}] },
            { area: '7/13/8/14', gradient: '135deg, var(--m-yellow) 50%, var(--m-green)  50%', labels: [{pos:'top:2px;left:3px',     text:'C2a'},{pos:'bottom:2px;right:3px', text:'C2b'}] },
            { area: '13/13/14/14',gradient:'45deg,  var(--m-blue) 50%, var(--m-green)  50%', labels: [{pos:'bottom:2px;left:3px',  text:'C3a'},{pos:'top:2px;right:3px', text:'C3b'}] },
            { area: '13/7/14/8', gradient: '135deg, var(--m-red)  50%, var(--m-blue)   50%', labels: [{pos:'top:2px;left:3px',     text:'C4a'},{pos:'bottom:2px;right:3px', text:'C4b'}] }
        ],

        // CSS color values
        CSS_COLOR: {
            red:    'var(--m-red)',
            blue:   'var(--m-blue)',
            green:  'var(--m-green)',
            yellow: 'var(--m-yellow)',
        },
        CSS_TEXT: { red: '#fff', blue: '#fff', green: '#fff', yellow: '#111' },

        // ===== SETUP =====
        toggleSetupRow(idx, forcedState) {
            const checkbox = document.getElementById(`setup-check-${idx}`);
            const row = document.getElementById(`setup-row-${idx}`);
            const nameInput = document.getElementById(`setup-name-${idx}`);
            // forcedState is set when clicking the checkbox directly
            const checked = forcedState !== undefined ? forcedState : !checkbox.checked;
            checkbox.checked = checked;
            row.classList.toggle('disabled', !checked);
            nameInput.disabled = !checked;
        },

        showSetup() {
            // Pre-populate from last game config if available
            const lastGame = this.state.games[this.state.games.length - 1];
            const defaults = this.COLORS.map((c, i) => ({
                color: c.color,
                name: c.defaultName,
                checked: i < 2  // Red + Blue default
            }));

            if (lastGame?.config?.players) {
                const activeColors = new Set(lastGame.config.players.map(p => p.color));
                defaults.forEach(d => {
                    d.checked = activeColors.has(d.color);
                    const prev = lastGame.config.players.find(p => p.color === d.color);
                    if (prev) d.name = prev.name;
                });
            }

            defaults.forEach((d, idx) => {
                const checkbox = document.getElementById(`setup-check-${idx}`);
                const row = document.getElementById(`setup-row-${idx}`);
                const nameInput = document.getElementById(`setup-name-${idx}`);
                if (checkbox) checkbox.checked = d.checked;
                if (nameInput) { nameInput.value = d.name; nameInput.disabled = !d.checked; }
                if (row) row.classList.toggle('disabled', !d.checked);
            });

            document.getElementById('setup-overlay').classList.remove('hidden');
        },

        confirmSetup() {
            const selectedPlayers = [];
            for (let i = 0; i < 4; i++) {
                const checkbox = document.getElementById(`setup-check-${i}`);
                if (checkbox && checkbox.checked) {
                    const nameEl = document.getElementById(`setup-name-${i}`);
                    const name = (nameEl?.value || '').trim() || this.COLORS[i].defaultName;
                    selectedPlayers.push({ color: this.COLORS[i].color, name });
                }
            }
            if (selectedPlayers.length < 2) {
                alert('请至少选择 2 位玩家参赛！');
                return;
            }

            this.state.games.push({
                gameId: this.state.games.length + 1,
                config: { players: selectedPlayers, startedAt: Date.now() },
                actions: [],
                chatHistory: { left: [], right: [] },
                snapshots: []
            });
            this.state.currentGameIndex = this.state.games.length - 1;

            document.getElementById('setup-overlay').classList.add('hidden');
            this.saveData();
            this.updateUI();
        },

        // ===== LIFECYCLE =====
        init() {
            this.buildBoard();
            this.loadData();
            document.addEventListener('click', () => app.closeAllMenus());
            window.addEventListener('beforeunload', () => this.saveData());
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden') this.saveData();
            });
            if (this.state.games.length === 0) {
                this.showSetup();
            } else {
                this.updateUI();
            }
        },

        buildBoard() {
            const boardEl = document.getElementById('board');
            boardEl.innerHTML = '';

            // ----- 1. Four corner bases (per reference map color layout)
            const bases = [
                { id: 'base-green',  area: '1/1/7/7',     color: 'var(--m-green)'  },
                { id: 'base-blue',   area: '1/14/7/20',   color: 'var(--m-blue)'   },
                { id: 'base-yellow', area: '14/1/20/7',   color: 'var(--m-yellow)' },
                { id: 'base-red',    area: '14/14/20/20', color: 'var(--m-red)'    }
            ];
            bases.forEach(b => {
                const baseDiv = document.createElement('div');
                baseDiv.className = 'large-base';
                baseDiv.style.gridArea = b.area;
                baseDiv.style.backgroundColor = b.color;
                baseDiv.id = b.id;
                const apron = document.createElement('div');
                apron.className = 'apron';
                for (let i = 0; i < 4; i++) {
                    const h = document.createElement('div');
                    h.className = 'hangar-spot';
                    apron.appendChild(h);
                }
                baseDiv.appendChild(apron);
                boardEl.appendChild(baseDiv);
            });

            // ----- 2. Center target (conic-gradient + 终点 disc)
            const centerDiv = document.createElement('div');
            centerDiv.className = 'center-target';
            centerDiv.id = 'center-target';
            boardEl.appendChild(centerDiv);

            const colorHex = { green: 'var(--m-green)', blue: 'var(--m-blue)', red: 'var(--m-red)', yellow: 'var(--m-yellow)' };
            const startToColor = {};
            Object.keys(this.START_IDX).forEach(c => { startToColor[this.START_IDX[c]] = c; });
            const crossingSet = new Set(Object.keys(this.CROSSING).map(Number));
            const startSet    = new Set(Object.values(this.START_IDX));

            // ----- 3. Corner-connect decorative cells (C1a/C1b ... C4a/C4b labels, gradient halves)
            this.CORNER_CONNECTS.forEach(cc => {
                const el = document.createElement('div');
                el.className = 'corner-connect';
                el.style.gridArea = cc.area;
                // Make corner cells landable: id = c-<row>-<col> (matches NODE row/col so pieces can sit here)
                const [cr, cc0] = cc.area.split('/');
                el.id = `c-${cr.trim()}-${cc0.trim()}`;
                el.style.background = `linear-gradient(${cc.gradient})`;
                cc.labels.forEach(lb => {
                    const span = document.createElement('span');
                    span.className = 'clabel';
                    span.style.cssText = lb.pos;
                    span.innerText = lb.text;
                    el.appendChild(span);
                });
                boardEl.appendChild(el);
            });

            // ----- 4. Colored shortcut lines (穿越线) — dashed bands + endpoint badges with trackIdx labels
            this.SHORTCUT_LINES.forEach(sc => {
                const el = document.createElement('div');
                el.className = `shortcut shortcut-${sc.color} shortcut-${sc.dir}`;
                el.style.gridArea = sc.area;
                // Endpoint badges (show entry / exit trackIdx so users see the mapping)
                const startBadge = document.createElement('span');
                startBadge.className = 'shortcut-badge';
                startBadge.innerText = `${sc.fromLabel} ${sc.from + 1}`;
                const endBadge   = document.createElement('span');
                endBadge.className   = 'shortcut-badge end';
                endBadge.innerText   = `${sc.toLabel} ${sc.to + 1}`;
                el.appendChild(startBadge);
                el.appendChild(endBadge);
                boardEl.appendChild(el);
            });

            // ----- 5a. Outer-corner cells (4 cells, each holds 2 trackIdx with diagonal gradient)
            const renderedAsOuter = new Set();
            Object.keys(this.OUTER_CORNERS).forEach(idxStr => {
                const idx = +idxStr;
                const oc = this.OUTER_CORNERS[idx];
                const cell = document.createElement('div');
                cell.className = 'cell track-cell outer-corner';
                cell.style.gridArea = oc.area;
                cell.style.background = `linear-gradient(${oc.gradient})`;
                const [r1, c1] = this.trackCoords[idx];
                cell.id = `c-${r1}-${c1}`;
                // Airport sector: ✈ 圆形标志，点击可起飞
                const tSpan = document.createElement('span');
                tSpan.className = `airport airport-${oc.takeoffColor}`;
                // 不覆盖 style，让 flex 布局自然居中
                tSpan.innerHTML = `<span class="takeoff-plane">✈</span>`;
                tSpan.dataset.color = oc.takeoffColor;
                tSpan.title = `${oc.takeoffColor} 机场 — 点击起飞`;
                tSpan.onclick = (e) => { e.stopPropagation(); this.tryBoardTakeoff(oc.takeoffColor); };
                cell.appendChild(tSpan);
                // Corner sector: just the corner sequence number (2/14/26/38)
                const cSpan = document.createElement('span');
                cSpan.className = 'corner-num';
                cSpan.style.cssText = oc.cornerPos;
                cSpan.innerText = oc.cornerSeq;
                cell.appendChild(cSpan);
                // Partner trackIdx shares the SAME [row,col] as idx (both lookups land on this cell).
                boardEl.appendChild(cell);
                renderedAsOuter.add(idx);
                renderedAsOuter.add(oc.partner);
            });

            // ----- 5b. Regular path cells (40 cells: TILE_COLOR_48 + white dot, with seq number badge)
            this.trackCoords.forEach((coord, idx) => {
                if (renderedAsOuter.has(idx)) return;
                const [row, col] = coord;
                const cell = document.createElement('div');
                cell.className = 'cell track-cell';
                cell.id = `c-${row}-${col}`;
                cell.style.gridArea = this.CUSTOM_GRID[idx] || `${row}/${col}/${row+1}/${col+1}`;

                // 标记越过 4 行的过渡通道格（视觉异常的宽高格子）
                if (this.CUSTOM_GRID[idx]) {
                    const pts = this.CUSTOM_GRID[idx].split('/').map(Number);
                    if (pts[2] - pts[0] >= 4) cell.classList.add('passage-cell');
                }

                const tileColor = this.TILE_COLOR_48[idx];
                if (tileColor) {
                    cell.classList.add(`tile-${tileColor}`, 'tile-dot');
                }

                // Seq number badge (top-right corner of cell)
                const seqLabel = document.createElement('span');
                seqLabel.className = 'cell-num-corner';
                seqLabel.innerText = this.SEQ_OF[idx];
                cell.appendChild(seqLabel);

                // Start cell highlight (idx ∈ START_IDX values)
                if (startSet.has(idx)) {
                    cell.classList.add('start-cell');
                    const colorOfStart = startToColor[idx];
                    const arrow = document.createElement('span');
                    arrow.className = 'start-arrow';
                    arrow.style.color = colorHex[colorOfStart];
                    arrow.innerText = this.TURN_ARROW[colorOfStart];
                    cell.appendChild(arrow);
                }

                // Crossing / turn-in cell (▼◀▲▶ arrow into adjacent home corridor)
                if (crossingSet.has(idx)) {
                    const homeColor = this.CROSSING[idx];
                    cell.classList.add('crossing-cell');
                    cell.style.setProperty('--crossing-color', colorHex[homeColor]);
                    cell.style.border = `2.5px solid ${colorHex[homeColor]}`;
                    const ta = document.createElement('span');
                    ta.className = 'turn-in-arrow';
                    ta.style.color = colorHex[homeColor];
                    ta.innerText = this.TURN_ARROW[homeColor];
                    cell.appendChild(ta);
                }

                boardEl.appendChild(cell);
            });

            // ----- 6. Home corridors
            Object.keys(this.homeCoords).forEach(color => {
                this.homeCoords[color].forEach(([row, col], hIdx) => {
                    const cell = document.createElement('div');
                    cell.className = `cell home-cell home-${color}`;
                    cell.id = `c-${row}-${col}`;
                    cell.style.backgroundColor = colorHex[color];
                    cell.style.opacity = '0.92';
                    const override = this.HOME_GRID_OVERRIDE[color]?.[hIdx];
                    cell.style.gridArea = override || `${row}/${col}/${row+1}/${col+1}`;
                    const labelChar = color[0].toUpperCase();
                    const tail = (hIdx === 4) ? ({green:' ▶', blue:' ▼', red:' ◀', yellow:' ▲'}[color] || '') : '';
                    cell.innerText = `${labelChar}${hIdx+1}${tail}`;
                    boardEl.appendChild(cell);
                });
            });

            // (Takeoff is triggered by clicking the ✈ icon on the outer-corner cell — see 5a above.)
        },

        // Board-side takeoff: only the current turn's color can use it, and only when pendingRoll===6
        tryBoardTakeoff(color) {
            const curGame = this.state.games[this.state.currentGameIndex];
            if (!curGame?.config) return;
            const gState = this.computeGameState(curGame.actions, curGame.config);
            const turnColor = curGame.config.players[gState.currentTurn - 1]?.color;
            if (turnColor !== color) return;
            if (gState.pendingRoll !== 6) return;
            this.doTakeoff();
        },

        STORAGE_KEY: 'ludo_ultimate_v7',
        LEGACY_KEYS: ['ludo_ultimate_v6', 'ludo_ultimate_v5', 'ludo_ultimate_v4'],
        // v7 = explicit per-color lane model (travelled = lane index; corner cells landable). Incompatible
        // with v6 modular-ring travelled values, so v6 is archived and we start fresh.
        ARCHIVE_KEY: 'ludo_archive_v5',
        CHAT_MAX: 30,

        loadData() {
            const raw = localStorage.getItem(this.STORAGE_KEY);
            if (raw) {
                try { this.state = JSON.parse(raw); }
                catch (e) { console.error('Parse failed', e); return; }
                (this.state.games || []).forEach(g => {
                    if (!g.chatHistory) g.chatHistory = { left: [], right: [] };
                    if (!g.chatHistory.left)  g.chatHistory.left  = [];
                    if (!g.chatHistory.right) g.chatHistory.right = [];
                    if (!Array.isArray(g.snapshots)) g.snapshots = [];
                });
                return;
            }
            // No v6 data — check for legacy v4/v5. Their trackIdx values are incompatible with the
            // 48-cell layout, so we don't auto-migrate — we archive them and start fresh.
            for (const k of this.LEGACY_KEYS) {
                const legacy = localStorage.getItem(k);
                if (legacy) {
                    try { localStorage.setItem(this.ARCHIVE_KEY, legacy); } catch (_) {}
                    console.info(`[Ludo] Archived legacy save from "${k}" → "${this.ARCHIVE_KEY}". Starting fresh on new 48-cell layout.`);
                    break;
                }
            }
        },
        saveData() {
            try { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.state)); }
            catch (e) { console.error('Save failed', e); }
        },

        getChatHistory(side) {
            const g = this.state.games[this.state.currentGameIndex];
            if (!g) return [];
            if (!g.chatHistory) g.chatHistory = { left: [], right: [] };
            if (!g.chatHistory[side]) g.chatHistory[side] = [];
            return g.chatHistory[side];
        },
        pushChat(side, role, content) {
            const hist = this.getChatHistory(side);
            hist.push({ role, content, ts: Date.now() });
            if (hist.length > this.CHAT_MAX) hist.splice(0, hist.length - this.CHAT_MAX);
            this.saveData();
        },

        saveNames() {
            const curGame = this.state.games[this.state.currentGameIndex];
            if (!curGame?.config?.players) return;
            curGame.config.players.forEach((player, idx) => {
                const el = document.getElementById(`name-p${idx+1}`);
                if (el) player.name = el.value.trim() || player.name;
            });
            this.saveData();
            this.refreshAdvisorBindings();
        },

        startNewGame(promptUser = true) {
            if (promptUser && !confirm('确定开启新一局吗？')) return;
            this.showSetup();
        },

        hardReset() {
            if (confirm('警告：所有历史数据将被抹除。是否继续？')) {
                this.stopReplay();
                localStorage.removeItem(this.STORAGE_KEY);
                this.LEGACY_KEYS.forEach(k => localStorage.removeItem(k));
                this.state = { games: [], currentGameIndex: 0 };
                this.showSetup();
            }
        },

        // ===== PATH MODEL: explicit per-color lanes (corner cells are real, landable cells) =====
        // Replaces the old modular "(START_IDX+travelled)%48" ring. A LANE is the ordered list of
        // node keys a color visits from takeoff → turn-in → home → center. travelled = lane index.
        buildPaths() {
            if (this._paths) return this._paths;
            const NODE = {};
            // 48 main track cells t1..t48 (grid + tile color from existing tables)
            for (let idx = 0; idx < this.TRACK_LEN; idx++) {
                const [row, col] = this.trackCoords[idx];
                NODE['t' + (idx + 1)] = { key: 't' + (idx + 1), kind: 'track', seq: idx + 1, row, col, color: this.TILE_COLOR_48[idx] || null, offset: { x: 0, y: 0 } };
            }
            // 8 corner sub-cells (two diagonal halves per inner-corner cell). color = that half's gradient color.
            const O = 9; // half-cell pixel offset to seat a piece in its diagonal half
            const corner = (key, row, col, color, ox, oy) => { NODE[key] = { key, kind: 'corner', row, col, color, offset: { x: ox, y: oy } }; };
            corner('C1a', 7, 7, 'red', -O, O);  corner('C1b', 7, 7, 'yellow', O, -O);   // C1 [7,7]  45deg red(BL)/yellow(TR)
            corner('C2a', 7, 13, 'yellow', -O, -O); corner('C2b', 7, 13, 'green', O, O);  // C2 [7,13] 135deg yellow(TL)/green(BR)
            corner('C3a', 13, 13, 'blue', -O, O); corner('C3b', 13, 13, 'green', O, -O);  // C3 [13,13] 45deg blue(BL)/green(TR)
            corner('C4a', 13, 7, 'red', -O, -O); corner('C4b', 13, 7, 'blue', O, O);      // C4 [13,7] 135deg red(TL)/blue(BR)
            // Home corridors + center
            ['green', 'blue', 'red', 'yellow'].forEach(c => {
                this.homeCoords[c].forEach(([row, col], hi) => {
                    NODE[c[0].toUpperCase() + 'h' + (hi + 1)] = { key: c[0].toUpperCase() + 'h' + (hi + 1), kind: 'home', color: c, row, col, homeIdx: hi, offset: { x: 0, y: 0 } };
                });
            });
            NODE['center'] = { key: 'center', kind: 'center', row: 10, col: 10, offset: { x: 0, y: 0 } };

            // RING (56 nodes): clockwise main loop with corner sub-cells inserted at the 4 turns.
            // Sub-cell order is the main-loop traversal order (flying color lands on its OWN half second).
            const RING = [];
            const pushT = (a, b) => { for (let s = a; s <= b; s++) RING.push('t' + s); };
            pushT(1, 4);   RING.push('C1a', 'C1b');
            pushT(5, 16);  RING.push('C2a', 'C2b');
            pushT(17, 28); RING.push('C3b', 'C3a');
            pushT(29, 40); RING.push('C4b', 'C4a');
            pushT(41, 48);

            const startKey  = { green: 't1', blue: 't13', red: 't25', yellow: 't37' };
            const turnInKey = { green: 't46', blue: 't10', red: 't22', yellow: 't34' };
            const homeTail  = c => [1, 2, 3, 4, 5].map(i => c[0].toUpperCase() + 'h' + i).concat('center');

            const LANE = {}, MAX_TRAVEL = {};
            // 每种颜色的"机场节点"（外角格的起飞半格）。
            // 其他颜色棋子经过时直接跳过该节点（不可落停），只有本色棋子起飞时才从这里出发。
            const airportNode = { green: 't1', blue: 't13', red: 't25', yellow: 't37' };

            ['green', 'blue', 'red', 'yellow'].forEach(c => {
                const lane = [];
                let i = RING.indexOf(startKey[c]);
                while (true) { lane.push(RING[i]); if (RING[i] === turnInKey[c]) break; i = (i + 1) % RING.length; }
                // 过滤掉其他颜色的机场节点——非本色棋子跨越机场半格，直接落到角落半格。
                const foreignAirports = new Set(
                    Object.keys(airportNode).filter(col => col !== c).map(col => airportNode[col])
                );
                const filtered = lane.filter(node => !foreignAirports.has(node));
                MAX_TRAVEL[c] = filtered.length - 1;   // turn-in index（过滤后的真实回家入口位置）
                LANE[c] = filtered.concat(homeTail(c));
            });

            // 穿越/飞: land exactly on the source corner (own color) → fly along the dashed line to the
            // destination corner (own color). Color-specific, single, conditional.
            const FLY = { red: { C4a: 'C1a' }, green: { C2b: 'C3b' }, yellow: { C1b: 'C2a' }, blue: { C3a: 'C4b' } };

            this._paths = { NODE, RING, LANE, MAX_TRAVEL, FLY };
            return this._paths;
        },

        // Advance a piece by `steps` along its lane; resolve track/home/center + overshoot bounce.
        setLanePos(p, travelled) {
            const P = this.buildPaths();
            const lane = P.LANE[p.color];
            const MT = P.MAX_TRAVEL[p.color];
            const centerIdx = MT + 6;                  // 5 home cells (MT+1..MT+5) then center (MT+6)
            if (travelled > centerIdx) travelled = 2 * centerIdx - travelled; // bounce back off center
            if (travelled < 0) travelled = 0;
            p.travelled = travelled;
            p.nodeKey = lane[travelled];
            const n = P.NODE[p.nodeKey];
            if (travelled <= MT) { p.state = 'track'; p.homeIdx = -1; p.trackIdx = n.seq ? n.seq - 1 : -1; }
            else if (travelled < centerIdx) { p.state = 'home'; p.homeIdx = travelled - (MT + 1); p.trackIdx = -1; }
            else { p.state = 'done'; p.homeIdx = 5; p.trackIdx = -1; }
        },

        // Resolve a piece's on-board node key for rendering (track/home/center). Falls back to legacy
        // trackIdx/homeIdx for any pre-lane data.
        pieceNodeKey(p) {
            if (p.nodeKey) return p.nodeKey;
            const P = this.buildPaths();
            if (p.state === 'track' && p.color && P.LANE[p.color] && p.travelled != null) return P.LANE[p.color][p.travelled];
            return null;
        },
        // → { row, col, offset, cell } for a piece on the board, or null.
        pieceGrid(p) {
            const P = this.buildPaths();
            const key = this.pieceNodeKey(p);
            if (key && P.NODE[key]) {
                const n = P.NODE[key];
                return { row: n.row, col: n.col, offset: { x: n.offset.x, y: n.offset.y }, key };
            }
            // legacy fallback
            if (p.state === 'home' && this.homeCoords[p.color] && this.homeCoords[p.color][p.homeIdx]) {
                const [row, col] = this.homeCoords[p.color][p.homeIdx];
                return { row, col, offset: { x: 0, y: 0 }, key: null };
            }
            if (p.state === 'track' && this.trackCoords[p.trackIdx]) {
                const [row, col] = this.trackCoords[p.trackIdx];
                return { row, col, offset: { x: 0, y: 0 }, key: null };
            }
            return null;
        },

        // ===== CORE ENGINE: EVENT SOURCING =====
        computeGameState(actions, config) {
            const pieces = {};
            config.players.forEach(({ color }) => {
                const p = color[0]; // r/b/g/y
                for (let i = 1; i <= 4; i++) {
                    pieces[`${p}${i}`] = { color, state: 'base', trackIdx: -1, travelled: 0, homeIdx: -1 };
                }
            });

            let currentTurn = 1;
            let pendingRoll = 0;
            const numPlayers = config.players.length;

            actions.forEach(a => {
                if (a.type === 'roll') {
                    pendingRoll = a.value;
                } else if (a.type === 'takeoff') {
                    const color = config.players[a.player - 1].color;
                    const p = pieces[a.planeId];
                    p.color = color;
                    p.state = 'track'; p.travelled = 0;
                    this.setLanePos(p, 0); // lane[0] = takeoff/start cell
                    pendingRoll = 0;
                } else if (a.type === 'move') {
                    const p = pieces[a.planeId];
                    if (p.state === 'track' || p.state === 'home') this.setLanePos(p, p.travelled + a.steps);
                    pendingRoll = 0;
                } else if (a.type === 'jump') {
                    const p = pieces[a.planeId];
                    if (p.state === 'track') this.setLanePos(p, p.travelled + (a.steps != null ? a.steps : 4));
                } else if (a.type === 'fly' || a.type === 'shortcut') {
                    // fly (穿越): jump along the dashed line to the destination corner. toTravelled = lane index.
                    const p = pieces[a.planeId];
                    if (p && p.state === 'track' && a.toTravelled != null) this.setLanePos(p, a.toTravelled);
                } else if (a.type === 'capture') {
                    pieces[a.targetId].state = 'base';
                    pieces[a.targetId].trackIdx = -1;
                    pieces[a.targetId].travelled = 0;
                    pieces[a.targetId].homeIdx = -1;
                    pieces[a.targetId].nodeKey = undefined;
                } else if (a.type === 'turn_switch') {
                    currentTurn = (currentTurn % numPlayers) + 1;
                } else if (a.type === 'skip') {
                    pendingRoll = 0;
                }
            });

            return { pieces, currentTurn, pendingRoll };
        },

        addRoll(number) {
            if (this.replayGameIdx >= 0) return;
            const curGame = this.state.games[this.state.currentGameIndex];
            if (!curGame?.config) return;
            const gState = this.computeGameState(curGame.actions, curGame.config);

            if (gState.pendingRoll > 0) {
                alert(`请先处理当前摇出的 ${gState.pendingRoll}！`);
                return;
            }

            curGame.actions.push({ type: 'roll', player: gState.currentTurn, value: number, timestamp: Date.now() });

            // Auto-skip if no valid move
            const nextState = this.computeGameState(curGame.actions, curGame.config);
            const color = curGame.config.players[nextState.currentTurn - 1].color;
            const canTakeoff = number === 6 && Object.values(nextState.pieces).some(p => p.color === color && p.state === 'base');
            const canMove = Object.values(nextState.pieces).some(p => p.color === color && (p.state === 'track' || p.state === 'home'));

            if (!canTakeoff && !canMove) {
                curGame.actions.push({ type: 'skip', player: nextState.currentTurn, timestamp: Date.now() });
                if (number !== 6) curGame.actions.push({ type: 'turn_switch', timestamp: Date.now() });
            }
            this.saveData(); this.updateUI();
        },

        doTakeoff() {
            const curGame = this.state.games[this.state.currentGameIndex];
            if (!curGame?.config) return;
            const gState = this.computeGameState(curGame.actions, curGame.config);
            if (gState.pendingRoll !== 6) return;

            const color = curGame.config.players[gState.currentTurn - 1].color;
            const basePieceId = Object.keys(gState.pieces).find(k => gState.pieces[k].color === color && gState.pieces[k].state === 'base');

            if (basePieceId) {
                curGame.actions.push({ type: 'takeoff', player: gState.currentTurn, planeId: basePieceId, timestamp: Date.now() });

                // Check capture on start cell after takeoff (use nodeKey — same lane-model as handlePieceClick)
                const afterTakeoff = this.computeGameState(curGame.actions, curGame.config);
                const takenP = afterTakeoff.pieces[basePieceId];
                if (takenP.state === 'track' && takenP.nodeKey) {
                    Object.keys(afterTakeoff.pieces).forEach(k => {
                        const t = afterTakeoff.pieces[k];
                        if (k !== basePieceId && t.color !== takenP.color && t.state === 'track' && t.nodeKey === takenP.nodeKey) {
                            curGame.actions.push({ type: 'capture', player: gState.currentTurn, targetId: k, timestamp: Date.now() });
                        }
                    });
                }

                this.saveData(); this.updateUI();
            }
        },

        handlePieceClick(id) {
            if (this.replayGameIdx >= 0) return;
            const curGame = this.state.games[this.state.currentGameIndex];
            if (!curGame?.config) return;
            const gState = this.computeGameState(curGame.actions, curGame.config);

            if (gState.pendingRoll === 0) return;
            const p = gState.pieces[id];
            const playerColor = curGame.config.players[gState.currentTurn - 1].color;
            if (p.color !== playerColor) return;

            if (p.state === 'base') {
                if (gState.pendingRoll === 6) this.doTakeoff();
                return;
            }

            if (p.state === 'track' || p.state === 'home') {
                const steps = gState.pendingRoll;
                curGame.actions.push({ type: 'move', player: gState.currentTurn, planeId: id, steps, timestamp: Date.now() });

                // 1. Capture logic
                const finalState = this.computeGameState(curGame.actions, curGame.config);
                const finalP = finalState.pieces[id];

                if (finalP.state === 'track') {
                    const P = this.buildPaths();
                    const nodeColor = (key) => P.NODE[key] ? P.NODE[key].color : null;

                    // Capture any enemy pieces sharing this logical node (same cell key)
                    const captureOnNode = (nodeKey, myColor) => {
                        const st = this.computeGameState(curGame.actions, curGame.config);
                        Object.keys(st.pieces).forEach(k => {
                            const t = st.pieces[k];
                            if (k !== id && t.color !== myColor && t.state === 'track' && t.nodeKey === nodeKey) {
                                curGame.actions.push({ type: 'capture', player: gState.currentTurn, targetId: k, timestamp: Date.now() });
                            }
                        });
                    };

                    // 穿越/飞: if the piece sits on its own fly-source corner, fly to the destination corner.
                    // 落点后依次执行：①击落目标格敌手②飞越线击落最深家门格③同色跳至下一格
                    const FLY_HOME_CAPTURE = {
                        red:    { dest: 'C1a', victimColor: 'green',  homeIdx: 4 }, // 红 col-7  穿越线 → 绿 G5
                        green:  { dest: 'C3b', victimColor: 'red',    homeIdx: 4 }, // 绿 col-13 穿越线 → 红 R5
                        yellow: { dest: 'C2a', victimColor: 'blue',   homeIdx: 4 }, // 黄 row-7  穿越线 → 蓝 B5
                        blue:   { dest: 'C4b', victimColor: 'yellow', homeIdx: 4 }, // 蓝 row-13 穿越线 → 黄 Y5
                    };
                    const flyIfSource = (pp) => {
                        const src = P.FLY[pp.color];
                        if (pp.state === 'track' && src && pp.nodeKey && src[pp.nodeKey] !== undefined) {
                            const destKey = src[pp.nodeKey];
                            const toTravelled = P.LANE[pp.color].indexOf(destKey);
                            curGame.actions.push({ type: 'fly', player: gState.currentTurn, planeId: id, fromKey: pp.nodeKey, toKey: destKey, toTravelled, timestamp: Date.now() });
                            this._flyAnimId = id;
                            const arrived = this.computeGameState(curGame.actions, curGame.config).pieces[id];
                            if (arrived && arrived.state === 'track') {
                                captureOnNode(arrived.nodeKey, arrived.color);

                                // ② 穿越线击落：飞越路径经过的最深家门格（如红col-7穿越则击落绿 G5）
                                const fhc = FLY_HOME_CAPTURE[arrived.color];
                                if (fhc && arrived.nodeKey === fhc.dest) {
                                    const victimActive = (curGame.config.players || []).some(p => p.color === fhc.victimColor);
                                    if (victimActive) {
                                        const afterFly = this.computeGameState(curGame.actions, curGame.config);
                                        Object.keys(afterFly.pieces).forEach(k => {
                                            const t = afterFly.pieces[k];
                                            if (t.color === fhc.victimColor && t.state === 'home' && t.homeIdx === fhc.homeIdx) {
                                                curGame.actions.push({ type: 'capture', subtype: 'fly-crossing', player: gState.currentTurn, targetId: k, timestamp: Date.now() });
                                            }
                                        });
                                    }
                                }

                                // ③ 飞行落点同色跳：落在本色角落格，继续跳至下一个本色节点
                                const destNode = P.NODE[arrived.nodeKey];
                                if (destNode && destNode.color === arrived.color) {
                                    const flyLane = P.LANE[arrived.color];
                                    const flyMT   = P.MAX_TRAVEL[arrived.color];
                                    let flyJump = 0;
                                    for (let k = 1; arrived.travelled + k <= flyMT; k++) {
                                        const nn = P.NODE[flyLane[arrived.travelled + k]];
                                        if (!nn) break;
                                        if (nn.kind === 'corner') continue;
                                        if (nn.color === null) { flyJump = k; break; } // 外角界格打居
                                        if (nn.color === arrived.color) { flyJump = k; break; }
                                    }
                                    if (flyJump > 0) {
                                        curGame.actions.push({ type: 'jump', player: gState.currentTurn, planeId: id, steps: flyJump, fromKey: arrived.nodeKey, timestamp: Date.now() });
                                        const jp = this.computeGameState(curGame.actions, curGame.config).pieces[id];
                                        if (jp && jp.state === 'track') captureOnNode(jp.nodeKey, jp.color);
                                    }
                                }
                            }
                            return true;
                        }
                        return false;
                    };

                    // 2a. Regular capture at landing cell
                    captureOnNode(finalP.nodeKey, finalP.color);

                    // 2b. Crossing capture: landing on another color's turn-in cell knocks out its home[0]
                    const landNode = P.NODE[finalP.nodeKey];
                    const crossingHomeColor = landNode && landNode.seq ? this.CROSSING[landNode.seq - 1] : undefined;
                    if (crossingHomeColor && crossingHomeColor !== finalP.color) {
                        const afterCapture = this.computeGameState(curGame.actions, curGame.config);
                        Object.keys(afterCapture.pieces).forEach(k => {
                            const t = afterCapture.pieces[k];
                            if (t.color === crossingHomeColor && t.state === 'home' && t.homeIdx === 0) {
                                curGame.actions.push({ type: 'capture', subtype: 'crossing', player: gState.currentTurn, targetId: k, timestamp: Date.now() });
                            }
                        });
                    }

                    // 2c. FLY takes precedence on a fly-source corner; otherwise SAME-COLOR JUMP.
                    let cur = this.computeGameState(curGame.actions, curGame.config).pieces[id];
                    if (!flyIfSource(cur)) {
                        // SAME-COLOR JUMP: land on own color → single hop to NEXT own-color node (no cascade,
                        // never past turn-in). After the hop, a fly may still trigger (jump → fly).
                        if (cur.state === 'track' && nodeColor(cur.nodeKey) === cur.color) {
                            const lane = P.LANE[cur.color];
                            const MT = P.MAX_TRAVEL[cur.color];
                            let jumpSteps = 0;
                            for (let k = 1; cur.travelled + k <= MT; k++) {
                                const nn = P.NODE[lane[cur.travelled + k]];
                                if (!nn) break;
                                // 内角落格跳过继续扫描；外角界格（null 色）为落点；找到同色格即跳
                                if (nn.kind === 'corner') continue;
                                if (nn.color === null) { jumpSteps = k; break; } // 外角界格：跳到此处落停
                                if (nn.color === cur.color) { jumpSteps = k; break; }
                            }
                            if (jumpSteps > 0) {
                                curGame.actions.push({ type: 'jump', player: gState.currentTurn, planeId: id, steps: jumpSteps, fromKey: cur.nodeKey, timestamp: Date.now() });
                                const jp = this.computeGameState(curGame.actions, curGame.config).pieces[id];
                                if (jp && jp.state === 'track') captureOnNode(jp.nodeKey, jp.color);
                            }
                        }
                    }
                }

                if (steps !== 6) curGame.actions.push({ type: 'turn_switch', timestamp: Date.now() });

                this.saveData(); this.updateUI();
            }
        },

        undoLastAction() {
            const curGame = this.state.games[this.state.currentGameIndex];
            if (!curGame.actions || curGame.actions.length === 0) return;
            curGame.actions.pop();
            this.saveData(); this.updateUI();
        },

        // ===== AI =====
        handleKey(e, side = 'left') { if (e.key === 'Enter') this.askAI(side); },

        COLOR_LABEL: { red: '红', blue: '蓝', green: '绿', yellow: '黄' },
        COLOR_EMOJI: { red: '🔴', blue: '🔵', green: '🟢', yellow: '🟡' },

        getAdvisorPlayer(side) {
            const g = this.state.games[this.state.currentGameIndex];
            const players = g?.config?.players || [];
            return side === 'left' ? players[0] : players[1] || players[players.length - 1];
        },

        renderMsg(role, content) {
            const cls = role === 'user' ? 'user' : 'model';
            // Strip the bracketed coordinate prefix from stored user msgs for display
            let display = content;
            if (role === 'user') {
                const idx = display.indexOf(']\n\n');
                if (idx >= 0) display = display.slice(idx + 3);
            }
            const html = String(display).replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            return `<div class="ai-msg ${cls}">${html}</div>`;
        },

        renderChatBox(side) {
            const boxId = side === 'left' ? 'chat-box-left' : 'chat-box-right';
            const box = document.getElementById(boxId);
            if (!box) return;
            const hist = this.getChatHistory(side);
            if (!hist.length) {
                const p = this.getAdvisorPlayer(side);
                if (p) {
                    const cl = this.COLOR_LABEL[p.color] || p.color;
                    const wing = side === 'left' ? '左翼' : '右翼';
                    box.innerHTML = `<div class="ai-msg model">${wing}就位。我只为${p.name}(${cl}方)说话——一切建议只服务于${cl}方利益。</div>`;
                } else {
                    box.innerHTML = '';
                }
            } else {
                box.innerHTML = hist.map(m => this.renderMsg(m.role, m.content)).join('');
            }
            box.scrollTop = box.scrollHeight;
        },

        refreshAdvisorBindings() {
            const g = this.state.games[this.state.currentGameIndex];
            if (!g?.config?.players) return;
            ['left', 'right'].forEach(side => {
                const p = this.getAdvisorPlayer(side);
                const headerId = side === 'left' ? 'advisor-header-left' : 'advisor-header-right';
                const inputId  = side === 'left' ? 'ai-input-left'       : 'ai-input-right';
                const header = document.getElementById(headerId);
                const input  = document.getElementById(inputId);
                if (header) {
                    if (p) {
                        header.className = `advisor-header ${p.color}`;
                        header.textContent = `${this.COLOR_EMOJI[p.color] || '●'} ${p.name} 军师`;
                    } else {
                        header.className = 'advisor-header';
                        header.textContent = '⚪ 军师待命';
                    }
                }
                if (input) input.placeholder = p ? `问${p.name}军师...` : `问${side === 'left' ? '左翼' : '右翼'}军师...`;
                this.renderChatBox(side);
            });
        },

        async askAI(side = 'left') {
            const inputId = side === 'left' ? 'ai-input-left' : 'ai-input-right';
            const boxId   = side === 'left' ? 'chat-box-left' : 'chat-box-right';

            const input = document.getElementById(inputId);
            const query = input?.value.trim();
            if (!query) return;

            const box = document.getElementById(boxId);
            // First render: clear placeholder greeting if this is the first user msg
            if (!this.getChatHistory(side).length) box.innerHTML = '';
            box.innerHTML += `<div class="ai-msg user">${query}</div>`;
            input.value = ''; box.scrollTop = box.scrollHeight;

            const curGame = this.state.games[this.state.currentGameIndex];
            const config = curGame.config;
            const gState = this.computeGameState(curGame.actions, config);

            const boardStateStr = Object.keys(gState.pieces).map(k => {
                const p = gState.pieces[k];
                const pos = p.state === 'track' ? `格${p.nodeKey || ('t'+(p.trackIdx+1))}` :
                            p.state === 'home'  ? `冲刺${p.homeIdx}`  : p.state;
                return `${k}:${p.color}@${pos}`;
            }).join(', ');

            const myPlayer  = this.getAdvisorPlayer(side);
            const myColor   = myPlayer?.color || (side === 'left' ? 'red' : 'blue');
            const myName    = myPlayer?.name  || (side === 'left' ? '红方' : '蓝方');
            const cl        = this.COLOR_LABEL[myColor] || myColor;
            const turnName  = config.players[gState.currentTurn - 1]?.name || '?';

            const userMsg = `[实时坐标: 轮到=${turnName}, 骰子=${gState.pendingRoll}。棋子: ${boardStateStr}。规则: 48主格(t1-t48)+4个内角落格(C1a/b…C4a/b，飞机可停靠)。落到本色格→单跳到下一个同色格。穿越(飞):落在本色角落格→沿虚线飞到对侧本色角落格(红C4a→C1a/col7; 绿C2b→C3b/col13; 黄C1b→C2a/row7; 蓝C3a→C4b/row13)，仅触发一次。turn-in(绿t46/蓝t10/红t22/黄t34)落对家可击落其home首格。我方=${myColor}(${myName})。]\n\n${query}`;
            this.pushChat(side, 'user', userMsg);

            const loadingId = 'loading-' + Date.now();
            box.innerHTML += `<div class="ai-msg model" id="${loadingId}">[并网读取坐标...]</div>`;
            box.scrollTop = box.scrollHeight;

            const apiKey = import.meta.env.VITE_API_KEY;
            const url = 'https://api.minimaxi.com/v1/chat/completions';

            const sysContent = `你是${cl}方专属战术军师，只代表${myName}(${cl}色)的利益。分析棋盘坐标，给出最有利于${cl}方的建议：推进己方棋子、威胁对手、预警危险。立场鲜明，永远只为${cl}方说话，不考虑其他方利益。回答精炼50字内。`;

            const hist = this.getChatHistory(side);
            const messages = [
                { role: 'system', content: sysContent },
                ...hist.map(m => ({ role: m.role, content: m.content }))
            ];

            try {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
                    body: JSON.stringify({ model: 'MiniMax-M2.5', max_tokens: 400, messages })
                });
                const data = await response.json();
                document.getElementById(loadingId)?.remove();
                const aiText = data.choices?.[0]?.message?.content;
                if (aiText) {
                    this.pushChat(side, 'assistant', aiText);
                    const replyHtml = aiText.replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
                    box.innerHTML += `<div class="ai-msg model">${replyHtml}</div>`;
                } else {
                    const errMsg = data.error?.message || JSON.stringify(data).slice(0, 100);
                    box.innerHTML += `<div class="ai-msg model" style="color:red;">API 异常: ${errMsg}</div>`;
                }
            } catch (err) {
                document.getElementById(loadingId)?.remove();
                box.innerHTML += `<div class="ai-msg model" style="color:red;">链路断开: ${err.message}</div>`;
            }
            box.scrollTop = box.scrollHeight;
        },

        // ===== DRINK EVENTS (event-sourced) =====
        computeDrinkEvents(actions, config) {
            const drinks = {};
            config.players.forEach(p => { drinks[p.color] = { sips: 0, cups: 0, log: [] }; });

            const colorOf = (id) => ({ r: 'red', b: 'blue', g: 'green', y: 'yellow' }[id[0]]);

            // Minimal piece state for `done` detection (mirrors computeGameState logic)
            const sim = {};
            config.players.forEach(({ color }) => {
                const p = color[0];
                for (let i = 1; i <= 4; i++) sim[`${p}${i}`] = { state: 'base', travelled: 0 };
            });

            const P = this.buildPaths();
            const applySteps = (pid, steps) => {
                const p = sim[pid];
                if (!p || (p.state !== 'track' && p.state !== 'home')) return;
                const MT = P.MAX_TRAVEL[colorOf(pid)];
                const centerIdx = MT + 6;
                let t = p.travelled + steps;
                if (t > centerIdx) t = 2 * centerIdx - t; // bounce off center
                p.travelled = t;
                p.state = t <= MT ? 'track' : (t < centerIdx ? 'home' : 'done');
            };

            // 错位逻辑：受益方做出好动作 → 让"对方(们)"喝。绝不让行动方自己喝。
            const CL = this.COLOR_LABEL || {};
            const lbl = c => CL[c] || c;
            const othersOf = (c) => config.players.map(p => p.color).filter(x => x !== c);
            // 起飞 → 对方各喝一口
            const takeoffPenalty = (actorColor) => othersOf(actorColor).forEach(oc => {
                if (drinks[oc]) { drinks[oc].sips++; drinks[oc].log.push(`🛫 ${lbl(actorColor)}起飞 → 喝一口`); }
            });
            // 抵达终点 → 对方各喝一杯
            const finishPenalty = (actorColor) => othersOf(actorColor).forEach(oc => {
                if (drinks[oc]) { drinks[oc].cups++; drinks[oc].log.push(`🏁 ${lbl(actorColor)}到终点 → 喝一杯`); }
            });

            actions.forEach(a => {
                if (a.type === 'takeoff') {
                    const color = config.players[a.player - 1]?.color;
                    if (sim[a.planeId]) { sim[a.planeId].state = 'track'; sim[a.planeId].travelled = 0; }
                    if (color) takeoffPenalty(color);
                } else if (a.type === 'move') {
                    const prev = sim[a.planeId]?.state;
                    applySteps(a.planeId, a.steps);
                    if (prev !== 'done' && sim[a.planeId]?.state === 'done') finishPenalty(colorOf(a.planeId));
                } else if (a.type === 'jump') {
                    const prev = sim[a.planeId]?.state;
                    applySteps(a.planeId, a.steps != null ? a.steps : 4);
                    if (prev !== 'done' && sim[a.planeId]?.state === 'done') finishPenalty(colorOf(a.planeId));
                } else if (a.type === 'fly' || a.type === 'shortcut') {
                    if (sim[a.planeId] && a.toTravelled != null) { sim[a.planeId].travelled = a.toTravelled; sim[a.planeId].state = 'track'; }
                } else if (a.type === 'capture') {
                    // 被击落方(对方)喝一杯
                    const victim = colorOf(a.targetId);
                    if (sim[a.targetId]) { sim[a.targetId].state = 'base'; sim[a.targetId].travelled = 0; }
                    if (drinks[victim]) {
                        drinks[victim].cups++;
                        drinks[victim].log.push(`💥 ${a.targetId}被击落 → 喝一杯`);
                    }
                }
            });

            return drinks;
        },

        // ===== DICE PROBABILITY TREE (错位双玩家骰子分布，含期望参考线) =====
        renderDiceTree(curGame, config) {
            const el = document.getElementById('dice-tree');
            if (!el) return;
            const players = config.players;
            // Take first two players (P1 left / P2 right) — the diverging tree compares two sides.
            const p1 = players[0], p2 = players[1] || players[0];
            const count = (pIdx) => {
                const c = [0, 0, 0, 0, 0, 0, 0]; // 1..6
                (curGame.actions || []).forEach(a => { if (a.type === 'roll' && a.player === pIdx && a.value >= 1 && a.value <= 6) c[a.value]++; });
                return c;
            };
            const c1 = count(1), c2 = count(2);
            const tot1 = c1.reduce((s, x) => s + x, 0), tot2 = c2.reduce((s, x) => s + x, 0);
            if (tot1 + tot2 === 0) { el.innerHTML = `<div class="dt-empty">开始摇骰后自动统计…</div>`; return; }
            const pct = (cnt, tot) => tot ? cnt / tot : 0;
            // scale so the largest single-value share fills its half
            let maxPct = 1e-6;
            for (let v = 1; v <= 6; v++) { maxPct = Math.max(maxPct, pct(c1[v], tot1), pct(c2[v], tot2)); }
            const w = (cnt, tot) => Math.round(pct(cnt, tot) / maxPct * 100);
            const meanPos = (1 / 6) / maxPct * 100; // 期望 16.7% 的参考位置
            const avg = (c, tot) => tot ? (c.reduce((s, x, i) => s + x * i, 0) / tot).toFixed(2) : '—';

            let rows = '';
            for (let v = 1; v <= 6; v++) {
                const w1 = w(c1[v], tot1), w2 = w(c2[v], tot2);
                const s1 = (pct(c1[v], tot1) * 100).toFixed(0), s2 = (pct(c2[v], tot2) * 100).toFixed(0);
                rows += `
                    <span class="dt-num">${v}</span>
                    <div class="dt-cell left"><div class="dt-mean" style="right:${meanPos}%"></div><div class="dt-bar left red" style="width:${w1}%">${w1 > 24 ? `<span class="dt-pct">${s1}%</span>` : ''}</div></div>
                    <div class="dt-axis"></div>
                    <div class="dt-cell right"><div class="dt-mean" style="left:${meanPos}%"></div><div class="dt-bar right blue" style="width:${w2}%">${w2 > 24 ? `<span class="dt-pct">${s2}%</span>` : ''}</div></div>
                    <span class="dt-num">${v}</span>`;
            }
            el.innerHTML = `
                <div class="dt-head"><span class="p1">◀ ${p1?.name || '玩家1'}</span><span class="mid">点数 / 期望16.7%</span><span class="p2">${p2?.name || '玩家2'} ▶</span></div>
                <div class="dt-rows">${rows}</div>
                <div class="dt-foot"><span>n=${tot1} · 均值 ${avg(c1, tot1)}</span><span>虚线=期望</span><span>均值 ${avg(c2, tot2)} · n=${tot2}</span></div>`;
        },

        // ===== RENDER UI =====
        updateUI() {
            const curGame = this.state.games[this.state.currentGameIndex];
            if (!curGame?.config) return;

            const config = curGame.config;
            const gState = this.computeGameState(curGame.actions, config);

            // Badge
            let totalGlobalActions = 0;
            this.state.games.forEach(g => { if (g.actions) totalGlobalActions += g.actions.length; });
            document.getElementById('game-round-badge').innerText = `SESSION ${curGame.gameId} | TXN ${totalGlobalActions}`;

            // Player cards (rebuild or update)
            const selectorEl = document.getElementById('player-selector');
            const existingCards = selectorEl.querySelectorAll('.player-card');
            if (existingCards.length !== config.players.length) {
                // Rebuild
                selectorEl.innerHTML = '';
                config.players.forEach((player, idx) => {
                    const card = document.createElement('div');
                    card.id = `card-p${idx+1}`;
                    card.className = `player-card ${player.color}`;
                    card.innerHTML = `<input type="text" id="name-p${idx+1}" value="${player.name}" onchange="app.saveNames()"><span class="turn-dot"></span>`;
                    selectorEl.appendChild(card);
                });
            } else {
                // Update active state only (preserve focus)
                config.players.forEach((player, idx) => {
                    const card = document.getElementById(`card-p${idx+1}`);
                    if (card) card.className = `player-card ${player.color}${gState.currentTurn === idx + 1 ? ' active' : ''}`;
                    const nameEl = document.getElementById(`name-p${idx+1}`);
                    if (nameEl && document.activeElement !== nameEl) nameEl.value = player.name;
                });
            }
            // Always update active class on rebuild too
            config.players.forEach((player, idx) => {
                const card = document.getElementById(`card-p${idx+1}`);
                if (card) card.classList.toggle('active', gState.currentTurn === idx + 1);
            });

            // Pending roll
            const pendingEl = document.getElementById('pending-roll-display');
            if (gState.pendingRoll > 0) {
                const color = config.players[gState.currentTurn - 1].color;
                const pendingColors = { red: 'var(--m-red)', blue: 'var(--m-blue)', green: 'var(--m-green)', yellow: '#b8860b' };
                pendingEl.innerText = `>> 待执行指令: ${gState.pendingRoll} <<`;
                pendingEl.style.color = pendingColors[color];
            } else {
                pendingEl.innerText = '等待掷骰...';
                pendingEl.style.color = '#ccc';
            }

            // Board pieces
            document.querySelectorAll('.piece').forEach(p => p.remove());

            const trackCounts = {};
            Object.keys(gState.pieces).forEach(id => {
                const p = gState.pieces[id];
                if (p.state === 'track') { const nk = this.pieceNodeKey(p); if (nk) trackCounts[nk] = (trackCounts[nk] || 0) + 1; }
            });

            const trackProcessed = {};
            const baseCounts = { red: 0, blue: 0, green: 0, yellow: 0 };
            const doneCounts  = { red: 0, blue: 0, green: 0, yellow: 0 };

            Object.keys(gState.pieces).forEach(id => {
                const p = gState.pieces[id];
                const pieceEl = document.createElement('div');
                pieceEl.className = `piece ${p.color}`;
                pieceEl.onclick = () => this.handlePieceClick(id);

                if (p.state === 'base') {
                    // Active piece waiting in hangar — fills spots 0→3
                    const spots = document.querySelectorAll(`#base-${p.color} .hangar-spot`);
                    const spot = spots[baseCounts[p.color]++];
                    if (spot) {
                        pieceEl.style.width = '100%'; pieceEl.style.height = '100%';
                        pieceEl.innerText = id.toUpperCase();
                        spot.appendChild(pieceEl);
                    }
                } else if (p.state === 'done') {
                    // 飞机完成 → 返回基地盖着 (face-down, fills spots 3→0)
                    const spots = document.querySelectorAll(`#base-${p.color} .hangar-spot`);
                    const doneSpotIdx = 3 - doneCounts[p.color]++;
                    const spot = spots[doneSpotIdx];
                    if (spot) {
                        pieceEl.style.width = '100%'; pieceEl.style.height = '100%';
                        pieceEl.classList.add('done-in-base');
                        pieceEl.innerText = '✓';
                        spot.appendChild(pieceEl);
                    }
                } else {
                    let offset = { x: 0, y: 0 };
                    pieceEl.innerText = id.toUpperCase();
                    const pg = this.pieceGrid(p);
                    let row = pg ? pg.row : undefined;
                    let col = pg ? pg.col : undefined;
                    if (pg) { offset.x = pg.offset.x; offset.y = pg.offset.y; }
                    if (pg && pg.key && trackCounts[pg.key] > 1) {
                        const sidx = trackProcessed[pg.key] || 0;
                        trackProcessed[pg.key] = sidx + 1;
                        const offsets = [[-5,-5],[5,5],[-5,5],[5,-5]];
                        if (sidx < 4) { offset.x += offsets[sidx][0]; offset.y += offsets[sidx][1]; }
                    }

                    if (row !== undefined && col !== undefined) {
                        let cell = document.getElementById(`c-${row}-${col}`);
                        if (cell && cell.dataset.aliasOf) cell = document.getElementById(cell.dataset.aliasOf) || cell;
                        if (cell) {
                            pieceEl.style.transform = `translate(${offset.x}px, ${offset.y}px)`;
                            pieceEl.onmouseover = () => { pieceEl.style.transform = `translate(${offset.x}px, ${offset.y}px) scale(1.3)`; };
                            pieceEl.onmouseout  = () => { pieceEl.style.transform = `translate(${offset.x}px, ${offset.y}px)`; };
                            if (this._flyAnimId === id) { pieceEl.classList.add('flew'); this._flyAnimId = null; }
                            cell.appendChild(pieceEl);
                        }
                    }
                }
            });

            // Scores — dynamic per active players
            const statsEl = document.getElementById('macro-stats');
            const scores = new Array(config.players.length).fill(0);
            curGame.actions.forEach(a => {
                if (a.type === 'move' && a.player) scores[a.player - 1] += a.steps;
                if (a.type === 'jump' && a.player) scores[a.player - 1] += (a.steps != null ? a.steps : 4);
            });

            statsEl.innerHTML = '';
            config.players.forEach((player, idx) => {
                const block = document.createElement('div');
                block.className = 'stat-block';
                block.innerHTML = `
                    <div class="stat-label" id="score-lbl-p${idx+1}">${player.name}</div>
                    <div class="stat-mega ${player.color}" id="score-p${idx+1}">${scores[idx]}</div>
                `;
                statsEl.appendChild(block);
            });

            // Takeoff button
            const btnTakeoff = document.getElementById('btn-takeoff');
            if (gState.pendingRoll === 6) {
                const color = config.players[gState.currentTurn - 1].color;
                btnTakeoff.disabled = false;
                btnTakeoff.style.background = this.CSS_COLOR[color];
                btnTakeoff.style.color = this.CSS_TEXT[color];
            } else {
                btnTakeoff.disabled = true;
                btnTakeoff.style.background = '#E8E8E8';
                btnTakeoff.style.color = '#999';
            }

            // Timeline
            const listEl = document.getElementById('action-ledger');
            listEl.innerHTML = '';
            const pastActionsCount = totalGlobalActions - curGame.actions.length;

            const getPlayerStyle = (turn) => {
                if (!turn) return '';
                const color = config.players[turn - 1]?.color;
                const styles = { red: 'color:var(--m-red)', blue: 'color:var(--m-blue)', green: 'color:var(--m-green)', yellow: 'color:#b8860b' };
                return styles[color] || '';
            };

            for (let i = curGame.actions.length - 1; i >= 0; i--) {
                const a = curGame.actions[i];
                const li = document.createElement('li');
                const pName = a.player ? (config.players[a.player - 1]?.name || '') : '';
                const tObj = new Date(a.timestamp);
                const tStr = isNaN(tObj.getTime()) ? '' : `${String(tObj.getHours()).padStart(2,'0')}:${String(tObj.getMinutes()).padStart(2,'0')}:${String(tObj.getSeconds()).padStart(2,'0')}`;
                const txnStr = `TXN-${String(pastActionsCount + i + 1).padStart(4, '0')}`;
                const pStyle = getPlayerStyle(a.player);

                if (a.type === 'roll') {
                    li.className = 'log-entry';
                    li.innerHTML = `<div class="log-idx">${txnStr}</div><div class="log-time">${tStr}</div><div class="log-player" style="${pStyle}">${pName}</div><div class="log-action">摇出 ${a.value}</div>`;
                } else if (a.type === 'takeoff') {
                    li.className = 'log-entry takeoff';
                    li.innerHTML = `<div class="log-idx">${txnStr}</div><div class="log-time">${tStr}</div><div class="log-player">${pName}</div><div class="log-action">起飞 ${a.planeId}</div>`;
                } else if (a.type === 'move') {
                    li.className = 'log-entry';
                    li.innerHTML = `<div class="log-idx">${txnStr}</div><div class="log-time">${tStr}</div><div class="log-player" style="${pStyle}">${pName}</div><div class="log-action" style="background:transparent;border:2px solid #ccc">${a.planeId} +${a.steps}</div>`;
                } else if (a.type === 'capture') {
                    const isCrossing    = a.subtype === 'crossing';
                    const isFlyCrossing = a.subtype === 'fly-crossing';
                    li.className = `log-entry capture${(isCrossing || isFlyCrossing) ? ' crossing' : ''}`;
                    const capLabel = isFlyCrossing ? '✈飞线击落!' : isCrossing ? '✦穿越击落!' : '击落!';
                    li.innerHTML = `<div class="log-idx">${txnStr}</div><div class="log-time">${tStr}</div><div class="log-player">${pName}</div><div class="log-action">${capLabel} ${a.targetId}</div>`;
                } else if (a.type === 'jump') {
                    li.className = 'log-entry jump';
                    li.innerHTML = `<div class="log-idx">${txnStr}</div><div class="log-time">${tStr}</div><div class="log-player" style="${pStyle}">${pName}</div><div class="log-action" style="background:var(--m-blue);color:white">同色跳 +${a.steps != null ? a.steps : 4}!</div>`;
                } else if (a.type === 'fly' || a.type === 'shortcut') {
                    li.className = 'log-entry jump';
                    const fLabel = a.fromKey != null ? `${a.fromKey}→${a.toKey}` : `${a.fromIdx+1}→${a.toIdx+1}`;
                    li.innerHTML = `<div class="log-idx">${txnStr}</div><div class="log-time">${tStr}</div><div class="log-player" style="${pStyle}">${pName}</div><div class="log-action" style="background:#7c3aed;color:white">⚡穿越 ${fLabel}</div>`;
                }
                if (li.innerHTML) listEl.appendChild(li);
            }

            // ── Advisor bindings (header + chat + placeholder, color-reactive)
            this.refreshAdvisorBindings();

            // ── Dice probability tree
            this.renderDiceTree(curGame, config);

            // ── Drinking board
            const drinkBoardEl = document.getElementById('drink-board');
            if (drinkBoardEl) {
                const drinks = this.computeDrinkEvents(curGame.actions, config);
                drinkBoardEl.innerHTML = '';
                config.players.forEach(player => {
                    const d = drinks[player.color] || { sips: 0, cups: 0, log: [] };
                    const card = document.createElement('div');
                    card.className = `drink-player-card ${player.color}`;
                    const logHtml = d.log.length
                        ? d.log.slice(-6).reverse().map(l => `<div>${l}</div>`).join('')
                        : '<span style="color:#bbb">暂无</span>';
                    card.innerHTML = `
                        <div class="drink-player-name">${player.name}</div>
                        <div class="drink-counts">
                            <div class="drink-count">
                                <div class="drink-count-num" style="color:var(--m-red)">${d.sips}</div>
                                <div class="drink-count-label">口🍶</div>
                            </div>
                            <div class="drink-count">
                                <div class="drink-count-num" style="color:var(--m-blue)">${d.cups}</div>
                                <div class="drink-count-label">杯🍺</div>
                            </div>
                        </div>
                        <div class="drink-log">${logHtml}</div>
                    `;
                    drinkBoardEl.appendChild(card);
                });
            }

            // ── Winner detection (only during live game, not replay)
            if (this.replayGameIdx < 0) {
                const winner = this.detectWinner(gState, config);
                if (winner && !curGame.winner) {
                    curGame.winner  = winner.color;
                    curGame.endedAt = Date.now();
                    this.saveData();
                    this.showWinnerBanner(winner, config);
                }
            }
        },

        // ===== WINNER DETECTION =====
        detectWinner(gState, config) {
            for (const player of config.players) {
                const p = player.color[0];
                if ([1,2,3,4].every(i => gState.pieces[`${p}${i}`]?.state === 'done')) return player;
            }
            return null;
        },

        showWinnerBanner(player, config) {
            const colorLabel = { red:'RED', blue:'BLUE', green:'GREEN', yellow:'YELLOW' };
            const el = document.getElementById('winner-overlay');
            document.getElementById('winner-title').textContent = `${colorLabel[player.color] || player.color.toUpperCase()} WINS`;
            document.getElementById('winner-sub').textContent   = `${player.name} 全员到达终点！`;
            el?.classList.remove('hidden');
        },

        dismissWinner() {
            document.getElementById('winner-overlay')?.classList.add('hidden');
        },

        startReplayFromWinner() {
            this.dismissWinner();
            this.startReplay(this.state.currentGameIndex);
        },

        startReplayCurrentGame() {
            const curGame = this.state.games[this.state.currentGameIndex];
            if (!curGame) return;
            this.startReplay(this.state.currentGameIndex);
        },

        // ===== HISTORY BROWSER =====
        showHistory() {
            const list = document.getElementById('history-list');
            if (!list) return;
            list.innerHTML = '';
            if (this.state.games.length === 0) {
                list.innerHTML = '<div style="padding:20px;text-align:center;color:#888;font-weight:600;">还没有历史记录</div>';
            } else {
                [...this.state.games].reverse().forEach((game, revIdx) => {
                    const idx = this.state.games.length - 1 - revIdx;
                    list.appendChild(this._buildHistoryCard(game, idx, idx === this.state.currentGameIndex));
                });
            }
            document.getElementById('history-overlay')?.classList.remove('hidden');
        },

        hideHistory() {
            document.getElementById('history-overlay')?.classList.add('hidden');
        },

        _buildHistoryCard(game, idx, isCurrent) {
            const card = document.createElement('div');
            card.className = `history-card${isCurrent ? ' active' : ''}`;

            const dateStr = game.endedAt
                ? new Date(game.endedAt).toLocaleString('zh-CN', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit' })
                : (game.config?.startedAt ? new Date(game.config.startedAt).toLocaleString('zh-CN', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit' }) : '进行中');

            const winnerPlayer = game.winner
                ? game.config.players.find(p => p.color === game.winner)
                : null;
            const winnerBadge = winnerPlayer
                ? `<span class="history-winner-badge" style="background:var(--m-${winnerPlayer.color});color:${['yellow'].includes(winnerPlayer.color)?'var(--m-black)':'white'}">🏆 ${winnerPlayer.name}</span>`
                : `<span class="history-winner-badge" style="background:#eee">进行中</span>`;

            const chips = game.config.players.map(p =>
                `<span class="history-player-chip ${p.color}">${p.name}</span>`
            ).join('');

            const actionCount = (game.actions || []).filter(a => a.type === 'roll' || a.type === 'move').length;

            card.innerHTML = `
                <div class="history-card-header">
                    <span class="history-card-title">战局 ${idx + 1}</span>
                    <span class="history-card-date">${dateStr}</span>
                </div>
                <div class="history-card-players">${chips}</div>
                <div style="display:flex;align-items:center;gap:8px;font-size:0.8rem;font-weight:600;color:#555;margin-bottom:6px;">
                    ${winnerBadge} &nbsp; ${actionCount} 回合
                </div>
                <div class="history-card-actions">
                    <button class="history-action-btn primary" onclick="app.startReplay(${idx}); app.hideHistory()">复盘倒放 ▶</button>
                    ${!isCurrent
                        ? `<button class="history-action-btn" onclick="app.loadHistoryGame(${idx}); app.hideHistory()">恢复至此战局</button>`
                        : `<span style="font-size:0.78rem;font-weight:700;padding:6px 0;color:#666">（当前战局）</span>`
                    }
                </div>
            `;
            return card;
        },

        loadHistoryGame(idx) {
            if (idx < 0 || idx >= this.state.games.length) return;
            this.stopReplay();
            this.state.currentGameIndex = idx;
            this.saveData();
            this.updateUI();
        },

        exportHistory() {
            const blob = new Blob([JSON.stringify(this.state.games, null, 2)], { type: 'application/json' });
            const url  = URL.createObjectURL(blob);
            const a    = document.createElement('a');
            a.href     = url;
            a.download = `ludo-history-${Date.now()}.json`;
            a.click();
            URL.revokeObjectURL(url);
        },

        // ===== REPLAY ENGINE =====
        startReplay(gameIdx) {
            const game = this.state.games[gameIdx];
            if (!game) return;
            this.stopReplayTimer();
            this.replayGameIdx = gameIdx;
            this.replayStepIdx = 0;
            document.body.classList.add('in-replay');
            const bar    = document.getElementById('replay-bar');
            const slider = document.getElementById('replay-slider');
            bar?.classList.remove('hidden');
            if (slider) { slider.max = game.actions.length; slider.value = 0; }
            this.renderReplayBoard(0);
        },

        stopReplay() {
            this.stopReplayTimer();
            this.replayGameIdx = -1;
            this.replayStepIdx = 0;
            document.body.classList.remove('in-replay');
            document.getElementById('replay-bar')?.classList.add('hidden');
            const playBtn = document.getElementById('replay-play-btn');
            if (playBtn) playBtn.textContent = '▶ 播放';
            this.updateUI();
        },

        stopReplayTimer() {
            if (this.replayTimer) { clearInterval(this.replayTimer); this.replayTimer = null; }
        },

        replayGo(step) {
            const game = this.state.games[this.replayGameIdx];
            if (!game) return;
            this.replayStepIdx = Math.max(0, Math.min(step, game.actions.length));
            const slider = document.getElementById('replay-slider');
            if (slider) slider.value = this.replayStepIdx;
            this.renderReplayBoard(this.replayStepIdx);
        },

        replayBack()    { this.replayGo(this.replayStepIdx - 1); },
        replayForward() { this.replayGo(this.replayStepIdx + 1); },

        replayTogglePlay() {
            const playBtn = document.getElementById('replay-play-btn');
            if (this.replayTimer) {
                this.stopReplayTimer();
                if (playBtn) playBtn.textContent = '▶ 播放';
            } else {
                if (playBtn) playBtn.textContent = '⏸ 暂停';
                this.replayTimer = setInterval(() => {
                    const game = this.state.games[this.replayGameIdx];
                    if (!game || this.replayStepIdx >= game.actions.length) {
                        this.stopReplayTimer();
                        if (playBtn) playBtn.textContent = '▶ 播放';
                        return;
                    }
                    this.replayGo(this.replayStepIdx + 1);
                }, 700);
            }
        },

        renderReplayBoard(step) {
            const game = this.state.games[this.replayGameIdx];
            if (!game) return;
            const { config } = game;
            const actions    = game.actions.slice(0, step);
            const gState     = this.computeGameState(actions, config);

            // Update step counter
            const info = document.getElementById('replay-step-info');
            if (info) {
                const action = game.actions[step - 1];
                const desc   = action ? this._actionLabel(action, config) : '开局';
                info.textContent = `步骤 ${step} / ${game.actions.length}  —  ${desc}`;
            }

            this._renderPiecesFromState(gState, config);
            this._updatePlayerCardsReplay(gState, config);
        },

        _actionLabel(action, config) {
            const playerIdx = (action.player || 1) - 1;
            const name = config.players[playerIdx]?.name || `玩家${action.player}`;
            if (action.type === 'roll')    return `${name} 掷出 ${action.value}`;
            if (action.type === 'move')    return `${name} 飞机移动`;
            if (action.type === 'takeoff') return `${name} 起飞`;
            if (action.type === 'jump')    return `${name} 同色跳 +${action.steps != null ? action.steps : 4}`;
            if (action.type === 'fly' || action.type === 'shortcut') return `${name} 穿越飞行`;
            if (action.type === 'capture') return `${name} 击落敌机！`;
            return action.type;
        },

        _renderPiecesFromState(gState, config) {
            // Clear existing pieces
            document.querySelectorAll('.piece').forEach(p => p.remove());

            const trackCounts = {};
            Object.keys(gState.pieces).forEach(id => {
                const p = gState.pieces[id];
                if (p.state === 'track') { const nk = this.pieceNodeKey(p); if (nk) trackCounts[nk] = (trackCounts[nk] || 0) + 1; }
            });

            const trackProcessed = {};
            const baseCounts = { red: 0, blue: 0, green: 0, yellow: 0 };
            const doneCounts  = { red: 0, blue: 0, green: 0, yellow: 0 };

            Object.keys(gState.pieces).forEach(id => {
                const p = gState.pieces[id];
                const pieceEl = document.createElement('div');
                pieceEl.className = `piece ${p.color}`;
                pieceEl.onclick = () => this.handlePieceClick(id);

                if (p.state === 'base') {
                    const spots = document.querySelectorAll(`#base-${p.color} .hangar-spot`);
                    const spot = spots[baseCounts[p.color]++];
                    if (spot) {
                        pieceEl.style.width = '100%'; pieceEl.style.height = '100%';
                        pieceEl.innerText = id.toUpperCase();
                        spot.appendChild(pieceEl);
                    }
                } else if (p.state === 'done') {
                    const spots = document.querySelectorAll(`#base-${p.color} .hangar-spot`);
                    const doneSpotIdx = 3 - doneCounts[p.color]++;
                    const spot = spots[doneSpotIdx];
                    if (spot) {
                        pieceEl.style.width = '100%'; pieceEl.style.height = '100%';
                        pieceEl.classList.add('done-in-base');
                        pieceEl.innerText = '✓';
                        spot.appendChild(pieceEl);
                    }
                } else {
                    let offset = { x: 0, y: 0 };
                    pieceEl.innerText = id.toUpperCase();
                    const pg = this.pieceGrid(p);
                    let row = pg ? pg.row : undefined;
                    let col = pg ? pg.col : undefined;
                    if (pg) { offset.x = pg.offset.x; offset.y = pg.offset.y; }
                    if (pg && pg.key && trackCounts[pg.key] > 1) {
                        const sidx = trackProcessed[pg.key] || 0;
                        trackProcessed[pg.key] = sidx + 1;
                        const offsets = [[-5,-5],[5,5],[-5,5],[5,-5]];
                        if (sidx < 4) { offset.x += offsets[sidx][0]; offset.y += offsets[sidx][1]; }
                    }

                    if (row !== undefined && col !== undefined) {
                        let cell = document.getElementById(`c-${row}-${col}`);
                        if (cell && cell.dataset.aliasOf) cell = document.getElementById(cell.dataset.aliasOf) || cell;
                        if (cell) {
                            pieceEl.style.transform = `translate(${offset.x}px, ${offset.y}px)`;
                            pieceEl.onmouseover = () => { pieceEl.style.transform = `translate(${offset.x}px, ${offset.y}px) scale(1.3)`; };
                            pieceEl.onmouseout  = () => { pieceEl.style.transform = `translate(${offset.x}px, ${offset.y}px)`; };
                            if (this._flyAnimId === id) { pieceEl.classList.add('flew'); this._flyAnimId = null; }
                            cell.appendChild(pieceEl);
                        }
                    }
                }
            });
        },

        _updatePlayerCardsReplay(gState, config) {
            config.players.forEach((player, idx) => {
                const card = document.getElementById(`card-p${idx+1}`);
                if (card) card.className = `player-card ${player.color}${gState.currentTurn === idx + 1 ? ' active' : ''}`;
            });
            // Update scores in replay — recalculate from the sliced actions already used by renderReplayBoard
            const game = this.state.games[this.replayGameIdx];
            if (!game) return;
            const replayActions = game.actions.slice(0, this.replayStepIdx);
            const scores = new Array(config.players.length).fill(0);
            replayActions.forEach(a => {
                if (a.type === 'move' && a.player) scores[a.player - 1] += a.steps;
                if (a.type === 'jump' && a.player) scores[a.player - 1] += (a.steps != null ? a.steps : 4);
            });
            config.players.forEach((player, idx) => {
                const el = document.getElementById(`score-p${idx + 1}`);
                if (el) el.textContent = scores[idx];
            });
        },

        // ===== MULTI-LEVEL NAV =====
        toggleMenu(menuId, event) {
            event.stopPropagation();
            const isOpen = document.getElementById(menuId)?.classList.contains('open');
            this.closeAllMenus();
            if (!isOpen) {
                document.getElementById(menuId)?.classList.add('open');
                this.menuOpenId = menuId;
            }
        },

        closeAllMenus() {
            document.querySelectorAll('.nav-item.open').forEach(el => el.classList.remove('open'));
            this.menuOpenId = null;
        },

    };

    window.addEventListener('DOMContentLoaded', () => app.init());