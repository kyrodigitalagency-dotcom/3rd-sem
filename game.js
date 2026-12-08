const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = 1024;
canvas.height = 768;

// Game State
let gameState = 'start'; // 'start', 'playing', 'paused', 'finished'
let score = 0;
let camera = { x: 0 };
const keys = {};

// Background Music
const bgMusic = new Audio('mario_theme.mp3');
bgMusic.loop = true;
bgMusic.volume = 0.05; // Lower than coin sound

// Web Audio API Context
let audioCtx = null;
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playCoinSound() {
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(440, audioCtx.currentTime); // A4
    oscillator.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.1); // Jump to A5
    
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.3);
}

// Input Handling
window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    initAudio(); // Initialize audio on first interaction
    
    if (bgMusic.paused && gameState === 'playing') {
        bgMusic.play().catch(err => console.log('Audio error:', err));
    }
    
    if (e.code === 'Escape' && gameState === 'paused') {
        closeModal();
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// Modals
const modal = document.getElementById('modal');
const assignmentName = document.getElementById('assignment-name');
const buttonContainer = document.getElementById('button-container');
const levelCompleteModal = document.getElementById('level-complete');
const restartBtn = document.getElementById('restart-btn');

function createLinkButton(btnInfo, isDashboard = false) {
    const a = document.createElement('a');
    a.href = btnInfo.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.className = 'pixel-btn';
    if (isDashboard) {
        a.style.fontSize = '10px';
        a.style.padding = '8px 12px';
    }
    a.textContent = btnInfo.text;
    return a;
}

function openModal(coinData) {
    gameState = 'paused';
    bgMusic.pause();
    assignmentName.textContent = coinData.name;
    
    // Clear old buttons
    buttonContainer.innerHTML = '';
    
    // Create new buttons
    coinData.buttons.forEach(btnInfo => {
        buttonContainer.appendChild(createLinkButton(btnInfo));
    });
    
    modal.classList.remove('hidden');
}

function closeModal() {
    gameState = 'playing';
    bgMusic.play().catch(e => console.log(e));
    modal.classList.add('hidden');
}

modal.addEventListener('click', (e) => {
    if (e.target === modal) {
        closeModal();
    }
});

restartBtn.addEventListener('click', () => {
    resetGame();
    levelCompleteModal.classList.add('hidden');
});

const startScreen = document.getElementById('start-screen');
const playBtn = document.getElementById('play-btn');

playBtn.addEventListener('click', () => {
    gameState = 'playing';
    startScreen.classList.add('hidden');
    initAudio();
    bgMusic.play().catch(e => console.log('Audio error:', e));
});

const groundHeight = 80;
const levelWidth = 7200;

// Gaps in the floor
const gaps = [
    { start: 800, end: 920 },
    { start: 2200, end: 2320 },
    { start: 3800, end: 3920 },
    { start: 5400, end: 5520 }
];

let lastCheckpoint = 100;

function respawnPlayer() {
    player.x = lastCheckpoint;
    player.y = canvas.height - groundHeight - player.height - 50;
    player.vx = 0;
    player.vy = 0;
    camera.x = Math.max(0, player.x - canvas.width / 2 + player.width / 2);
    
    bgMusic.currentTime = 0;
    if (gameState === 'playing') {
        bgMusic.play().catch(e => console.log(e));
    }
}

// Player
const player = {
    x: 100,
    y: canvas.height - groundHeight - 96,
    width: 48,
    height: 96,
    vx: 0,
    vy: 0,
    speed: 4,
    jumpPower: 12,
    gravity: 0.6,
    grounded: true,
    facingRight: true,
    walkFrame: 0,
    update: function() {
        if (gameState !== 'playing') return;
        
        // Movement
        if (keys['KeyD'] || keys['ArrowRight']) {
            this.vx = this.speed;
            this.facingRight = true;
            this.walkFrame += 0.15;
        } else if (keys['KeyA'] || keys['ArrowLeft']) {
            this.vx = -this.speed;
            this.facingRight = false;
            this.walkFrame += 0.15;
        } else {
            this.vx = 0;
            this.walkFrame = 0;
        }
        
        // Jump
        if ((keys['Space'] || keys['ArrowUp'] || keys['KeyW']) && this.grounded) {
            this.vy = -this.jumpPower;
            this.grounded = false;
        }
        
        // Apply Gravity
        this.vy += this.gravity;
        
        // Update Position
        this.x += this.vx;
        this.y += this.vy;
        
        // Floor Collision
        let overGap = false;
        for (let gap of gaps) {
            if (this.x + this.width / 2 > gap.start && this.x + this.width / 2 < gap.end) {
                overGap = true;
                break;
            }
        }
        
        if (!overGap && this.y + this.height > canvas.height - groundHeight) {
            this.y = canvas.height - groundHeight - this.height;
            this.vy = 0;
            this.grounded = true;
        } else if (this.y > canvas.height - groundHeight + 20) {
            bgMusic.pause(); // Stop music when falling in pit
            if (this.y > canvas.height + 100) {
                respawnPlayer();
            }
        }
        
        // Boundaries
        if (this.x < 0) this.x = 0;
        if (this.x > levelWidth - this.width) this.x = levelWidth - this.width;
        
        // Camera Follow (Target smoothly)
        let targetCameraX = Math.max(0, Math.min(this.x - canvas.width / 2 + this.width / 2, levelWidth - canvas.width));
        camera.x += (targetCameraX - camera.x) * 0.1;
    },
    draw: function(ctx) {
        ctx.save();
        ctx.translate(this.x - camera.x, this.y);
        
        // Scale drawing based on actual size vs original 32x64 size
        const scaleX = this.width / 32;
        const scaleY = this.height / 64;
        ctx.scale(scaleX, scaleY);
        
        // Simple Bobbing Idle Animation
        let yOffset = 0;
        if (this.vx === 0 && this.grounded) {
            yOffset = Math.sin(Date.now() / 200) * 2;
        } else if (!this.grounded) {
            yOffset = 0; // Static mid-air
        } else {
            yOffset = Math.abs(Math.sin(this.walkFrame)) * 4;
        }
        
        ctx.translate(0, -yOffset);
        
        const drawWidth = 32;
        const drawHeight = 64;
        
        // Draw Body (Mario-ish colors)
        ctx.fillStyle = '#ff0000'; // Red shirt
        ctx.fillRect(0, 0, drawWidth, drawHeight / 2);
        
        ctx.fillStyle = '#0000ff'; // Blue overalls
        ctx.fillRect(0, drawHeight / 2, drawWidth, drawHeight / 2 - 8);
        
        // Buttons
        ctx.fillStyle = '#f8e71c';
        ctx.fillRect(this.facingRight ? 20 : 6, drawHeight / 2 + 4, 4, 4);
        ctx.fillRect(this.facingRight ? 8 : 20, drawHeight / 2 + 4, 4, 4);
        
        // Face/Skin
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(this.facingRight ? 12 : 4, 6, 16, 16);
        
        // Hat brim
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(this.facingRight ? 16 : 0, 4, 16, 4);

        // Eyes
        ctx.fillStyle = '#000';
        if (this.facingRight) {
            ctx.fillRect(20, 10, 4, 4);
        } else {
            ctx.fillRect(8, 10, 4, 4);
        }
        
        // Legs (Walking animation)
        ctx.fillStyle = '#663300'; // Brown shoes
        if (!this.grounded) {
            // Jump pose
            ctx.fillRect(2, drawHeight - 8, 10, 8);
            ctx.fillRect(20, drawHeight - 12, 10, 8);
        } else if (this.vx !== 0) {
            const swing = Math.sin(this.walkFrame) * 10;
            ctx.fillRect(4 + swing, drawHeight - 8, 10, 8);
            ctx.fillRect(18 - swing, drawHeight - 8, 10, 8);
        } else {
            ctx.fillRect(4, drawHeight - 8, 10, 8);
            ctx.fillRect(18, drawHeight - 8, 10, 8);
        }
        
        ctx.restore();
    }
};

// Coins - placed roughly every 15-20 seconds walking distance (speed 6 ~360px/s)
// 15 seconds * 360 = 5400px. Let's space them 1500px apart for good pacing.
const coinsData = [
    { x: 1500, name: "Design Research Methods", buttons: [
        { text: "PRESENTATION", url: "Unintentional-Doomscrolling-User-Research-Study.pdf" },
        { text: "RESEARCH PAPER", url: "Not-How-Long-But-What-It-Replaces-Research-Paper.pdf" }
    ], collected: false },
    { x: 3000, name: "Visual Design", buttons: [
        { text: "CASE STUDY", url: "Pathly-UX-Case-Study.pdf" },
        { text: "FIGMA PROTOTYPE", url: "https://www.figma.com/proto/uvmsbzgAsCjQiuF96zFguI/Untitled?node-id=0-1&t=EfaLbu12e97SeM7h-1" }
    ], collected: false },
    { x: 4500, name: "Product Packaging Elective", buttons: [
        { text: "OPEN \u2192", url: "Honey-Bottle-Repackaged.pdf" }
    ], collected: false },
    { x: 6000, name: "Summer Project", buttons: [
        { text: "OPEN \u2192", url: "Rallys_Semester_Project.pdf" }
    ], collected: false }
];

let coins = [];
function initCoins() {
    coins = JSON.parse(JSON.stringify(coinsData)); // deep copy
}

// Generate Dashboard List
const dashboardModal = document.getElementById('dashboard-modal');
const dashboardBtn = document.getElementById('dashboard-btn');
const closeDashboardBtn = document.getElementById('close-dashboard-btn');
const dashboardList = document.querySelector('.dashboard-list');

coinsData.forEach((coin, index) => {
    const item = document.createElement('div');
    item.className = 'dashboard-item';
    
    const title = document.createElement('h3');
    title.textContent = `WORLD 1-${index + 1}: ${coin.name}`;
    item.appendChild(title);
    
    const linksDiv = document.createElement('div');
    linksDiv.className = 'dashboard-links';
    
    coin.buttons.forEach(btn => {
        linksDiv.appendChild(createLinkButton(btn, true));
    });
    
    item.appendChild(linksDiv);
    dashboardList.appendChild(item);
});

dashboardBtn.addEventListener('click', () => {
    if (gameState === 'playing') {
        gameState = 'paused';
        bgMusic.pause();
        dashboardModal.classList.remove('hidden');
    }
});

const startIndexBtn = document.getElementById('start-index-btn');
if (startIndexBtn) {
    startIndexBtn.addEventListener('click', () => {
        dashboardModal.classList.remove('hidden');
    });
}

closeDashboardBtn.addEventListener('click', () => {
    dashboardModal.classList.add('hidden');
    const startScreen = document.getElementById('start-screen');
    if (startScreen.classList.contains('hidden')) {
        gameState = 'playing';
        bgMusic.play().catch(e => console.log(e));
    } else {
        gameState = 'start';
    }
});

function drawCoin(ctx, x, y, width, height) {
    ctx.fillStyle = '#f8e71c'; // Gold
    ctx.fillRect(x, y, width, height);
    
    // Inner details for spin effect
    ctx.fillStyle = '#d4af37'; // Darker gold
    if (width > 8) {
        ctx.fillRect(x + width*0.2, y + height*0.1, width*0.6, height*0.8);
        ctx.fillStyle = '#fff';
        ctx.fillRect(x + width*0.4, y + height*0.2, width*0.2, height*0.6); // Inner shine
    }
}

function drawBox(ctx, x, y, width, height) {
    ctx.fillStyle = '#c84b31'; // Retro brick orange/red
    ctx.fillRect(x, y, width, height);
    
    // Highlight
    ctx.fillStyle = '#e87b61';
    ctx.fillRect(x, y, width, 4);
    ctx.fillRect(x, y, 4, height);
    
    // Shadow
    ctx.fillStyle = '#8b2b11';
    ctx.fillRect(x, y + height - 4, width, 4);
    ctx.fillRect(x + width - 4, y, 4, height);
    
    // Inner document/file icon
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + 12, y + 16, width - 24, height - 32);
    ctx.fillStyle = '#ccc';
    ctx.fillRect(x + 16, y + 22, width - 32, 4);
    ctx.fillRect(x + 16, y + 30, width - 32, 4);
    ctx.fillRect(x + 16, y + 38, width - 32, 4);
}

// Scenery
const stars = [];
for (let i = 0; i < 80; i++) {
    stars.push({
        x: Math.random() * levelWidth,
        y: Math.random() * (canvas.height / 2),
        size: Math.random() > 0.8 ? 4 : 2,
        twinkleOffset: Math.random() * Math.PI * 2
    });
}

const clouds = [];
for (let i = 0; i < 30; i++) {
    clouds.push({
        x: Math.random() * levelWidth,
        y: Math.random() * 200 + 30,
        width: 80 + Math.random() * 80,
        speed: 0.1 + Math.random() * 0.3
    });
}

const bushes = [];
for (let i = 0; i < 40; i++) {
    bushes.push({
        x: Math.random() * levelWidth,
        size: 40 + Math.random() * 40
    });
}

// Confetti for end screen
let confetti = [];
function createConfetti() {
    for (let i = 0; i < 150; i++) {
        confetti.push({
            x: camera.x + canvas.width / 2 + (Math.random() - 0.5) * 200,
            y: canvas.height - groundHeight,
            vx: (Math.random() - 0.5) * 15,
            vy: (Math.random() - 1) * 20 - 5,
            size: Math.random() * 6 + 4,
            color: ['#f8e71c', '#ff0000', '#00ff00', '#0000ff', '#ff00ff', '#00ffff'][Math.floor(Math.random() * 6)]
        });
    }
}

function updateDrawConfetti(ctx) {
    for (let i = 0; i < confetti.length; i++) {
        const p = confetti[i];
        p.vy += 0.4; // gravity
        p.x += p.vx;
        p.y += p.vy;
        
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - camera.x, p.y, p.size, p.size);
    }
}

function resetGame() {
    lastCheckpoint = 100;
    player.x = 100;
    player.y = canvas.height - groundHeight - player.height;
    player.vx = 0;
    player.vy = 0;
    camera.x = 0;
    score = 0;
    gameState = 'playing';
    document.getElementById('score').textContent = 'SCORE: 0';
    initCoins();
    confetti = [];
    
    bgMusic.currentTime = 0;
    bgMusic.play().catch(e => console.log(e));
}

// Main Game Loop
let lastTime = 0;
function loop(timestamp) {
    update();
    draw();
    requestAnimationFrame(loop);
}

function update() {
    // Cloud movement runs always so start screen looks alive
    clouds.forEach(c => {
        c.x += c.speed;
        if (c.x > levelWidth) c.x = -c.width;
    });

    if (gameState === 'playing') {
        player.update();
        
        // Coin Collision & Interaction
        coins.forEach(coin => {
            const coinWidth = 48;
            const coinHeight = 64;
            const coinY = canvas.height - groundHeight - 160;
            
            // AABB Collision
            if (player.x < coin.x + coinWidth &&
                player.x + player.width > coin.x &&
                player.y < coinY + coinHeight &&
                player.y + player.height > coinY) {
                
                if (!coin.collected) {
                    coin.collected = true;
                    score++;
                    lastCheckpoint = coin.x + 100; // Checkpoint saved
                    document.getElementById('score').textContent = 'SCORE: ' + score;
                    playCoinSound();
                    openModal(coin);
                } else if (keys['KeyE']) {
                    keys['KeyE'] = false; // Prevent rapid re-opening
                    openModal(coin);
                }
            }
        });
        
        // Check win condition
        if (score === coinsData.length && player.x > coinsData[coinsData.length - 1].x + 300) {
            gameState = 'finished';
            bgMusic.pause(); // Stop music when game is won
            levelCompleteModal.classList.remove('hidden');
            createConfetti();
        }
    }
}

function drawBrick(ctx, x, y, width, height) {
    ctx.fillStyle = '#c84b31'; // Retro brick orange/red
    ctx.fillRect(x, y, width, height);
    
    // Highlight
    ctx.fillStyle = '#e87b61';
    ctx.fillRect(x, y, width, 4);
    ctx.fillRect(x, y, 4, height);
    
    // Shadow
    ctx.fillStyle = '#8b2b11';
    ctx.fillRect(x, y + height - 4, width, 4);
    ctx.fillRect(x + width - 4, y, 4, height);
    
    // Mortar / Inner lines
    ctx.fillStyle = '#551505';
    ctx.fillRect(x, y, width, 2); 
    ctx.fillRect(x + width/2, y, 2, height/2);
    ctx.fillRect(x, y + height/2, width, 2);
    ctx.fillRect(x + width/4, y + height/2, 2, height/2);
    ctx.fillRect(x + width*0.75, y + height/2, 2, height/2);
}

function draw() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw Background (Sky)
    ctx.fillStyle = '#5c94fc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw Clouds (Parallax 0.4)
    ctx.fillStyle = '#fff';
    clouds.forEach(cloud => {
        const cx = (cloud.x - camera.x * 0.4) % levelWidth;
        const actualX = cx < 0 ? cx + levelWidth : cx;
        
        if (actualX > -150 && actualX < canvas.width + 10) {
            // Blocky pixel cloud shape
            ctx.fillRect(actualX, cloud.y, cloud.width, 30);
            ctx.fillRect(actualX + 15, cloud.y - 15, cloud.width - 30, 15);
            ctx.fillRect(actualX + 30, cloud.y - 25, cloud.width - 60, 10);
            ctx.fillRect(actualX + 10, cloud.y + 30, cloud.width - 20, 10);
        }
    });
    
    // Draw Distant Hills/Mountains (Parallax 0.6)
    ctx.fillStyle = '#008800'; // Dark green mountains
    const mountainCount = Math.ceil(levelWidth / 500) + 2;
    for (let i = 0; i < mountainCount; i++) {
        const mx = (i * 500 - camera.x * 0.6);
        if (mx > -400 && mx < canvas.width + 10) {
            // Pixelated mountains
            ctx.fillRect(mx + 50, canvas.height - groundHeight - 120, 180, 120);
            ctx.fillRect(mx + 80, canvas.height - groundHeight - 160, 120, 40);
            ctx.fillRect(mx + 110, canvas.height - groundHeight - 200, 60, 40);
            
            // Snow caps
            ctx.fillStyle = '#ffffff'; // White snow caps for day
            ctx.fillRect(mx + 110, canvas.height - groundHeight - 200, 60, 15);
            ctx.fillRect(mx + 90, canvas.height - groundHeight - 185, 20, 15);
            ctx.fillRect(mx + 170, canvas.height - groundHeight - 185, 20, 15);
            ctx.fillStyle = '#008800'; // reset color
        }
    }
    
    // Draw Bushes (Parallax 1.0)
    bushes.forEach(bush => {
        const bx = bush.x - camera.x;
        if (bx > -100 && bx < canvas.width + 10) {
            // Dark shadow/outline
            ctx.fillStyle = '#0a6c0a';
            ctx.fillRect(bx - 2, canvas.height - groundHeight - bush.size/2 - 2, bush.size + 4, bush.size/2 + 2);
            ctx.fillRect(bx + bush.size*0.2 - 2, canvas.height - groundHeight - bush.size*0.8 - 2, bush.size*0.6 + 4, bush.size*0.3 + 2);
            
            // Bush main color
            ctx.fillStyle = '#12a312';
            ctx.fillRect(bx, canvas.height - groundHeight - bush.size/2, bush.size, bush.size/2);
            ctx.fillRect(bx + bush.size*0.2, canvas.height - groundHeight - bush.size*0.8, bush.size*0.6, bush.size*0.3);
            
            // Bush highlights
            ctx.fillStyle = '#39e339';
            ctx.fillRect(bx + 5, canvas.height - groundHeight - bush.size/2 + 5, bush.size - 10, 5);
            ctx.fillRect(bx + bush.size*0.2 + 5, canvas.height - groundHeight - bush.size*0.8 + 5, bush.size*0.6 - 10, 5);
        }
    });
    
    // Draw Ground (Bricks)
    const blockSize = 40;
    const startCol = Math.floor(camera.x / blockSize);
    const endCol = startCol + Math.ceil(canvas.width / blockSize) + 1;
    
    for (let i = startCol; i < endCol; i++) {
        const worldX = i * blockSize;
        
        let inGap = false;
        for (let gap of gaps) {
            if (worldX + blockSize / 2 > gap.start && worldX + blockSize / 2 < gap.end) {
                inGap = true;
                break;
            }
        }
        
        if (!inGap) {
            const screenX = worldX - camera.x;
            drawBrick(ctx, screenX, canvas.height - groundHeight, blockSize, blockSize);
            drawBrick(ctx, screenX, canvas.height - groundHeight + blockSize, blockSize, blockSize);
        }
    }
    
    // Draw End Flag/Castle indicator
    const flagX = coinsData[coinsData.length - 1].x + 400 - camera.x;
    if (flagX > -100 && flagX < canvas.width + 100) {
        // Castle
        ctx.fillStyle = '#e8cfa6'; // Sand block color
        ctx.fillRect(flagX, canvas.height - groundHeight - 160, 160, 160);
        
        ctx.fillStyle = '#000'; // Door
        ctx.fillRect(flagX + 60, canvas.height - groundHeight - 60, 40, 60);
        
        // Battlements
        ctx.fillStyle = '#e8cfa6';
        ctx.fillRect(flagX - 10, canvas.height - groundHeight - 200, 40, 40);
        ctx.fillRect(flagX + 60, canvas.height - groundHeight - 200, 40, 40);
        ctx.fillRect(flagX + 130, canvas.height - groundHeight - 200, 40, 40);
        
        ctx.fillRect(flagX, canvas.height - groundHeight - 180, 160, 20); // base of battlements
    }

    // Draw Coins and Boxes
    coins.forEach(coin => {
        const cx = coin.x - camera.x;
        if (cx > -50 && cx < canvas.width + 50) {
            if (!coin.collected) {
                const coinY = canvas.height - groundHeight - 140 + Math.sin(Date.now() / 150) * 8;
                // Spin animation
                const spin = Math.sin(Date.now() / 200);
                const width = Math.max(8, 48 * Math.abs(spin));
                const offsetX = cx + (48 - width) / 2;
                
                drawCoin(ctx, offsetX, coinY, width, 64);
            } else {
                // Draw a small file box that remains
                const boxY = canvas.height - groundHeight - 140;
                drawBox(ctx, cx, boxY, 48, 64);
                
                // Show prompt if player is nearby
                if (Math.abs(player.x - coin.x) < 60) {
                    ctx.fillStyle = '#fff';
                    ctx.font = '10px "Press Start 2P", monospace';
                    ctx.textAlign = 'center';
                    ctx.fillText('PRESS [E]', cx + 24, boxY - 15);
                    ctx.textAlign = 'left'; // reset
                }
            }
        }
    });
    
    // Draw Player
    player.draw(ctx);
    
    if (gameState === 'finished') {
        updateDrawConfetti(ctx);
    }
}

// Initialization
initCoins();
requestAnimationFrame(loop);
