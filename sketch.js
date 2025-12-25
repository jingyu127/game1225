// ====== 1. 全局常數與變數 ======
const SCALE_FACTOR = 1.7;     
const SYAORAN_SCALE = 1.5; 
const YUE_SCALE = 1.8;   
const VOID_SCALE = 1.8;  
const CAT_SCALE = 1.5;       
const ANIMATION_SPEED = 5;    
const MOVE_SPEED = 4;         
const Y_OFFSET_DOWN = 100;    
const MAX_QUIZ_ROUNDS = 2; 
const MAX_CAT_ROUNDS = 2;  
const INTERACTION_DISTANCE = 150; 

const PROMPT_DONE = "我已經問完問題啦！"; 
const VOID_WELCOME = "不知道的話，可以點右邊的「不確定」！";

const STORY_LINES = [
    "挑戰成......功？嗯？",
    "喵喵......喵喵......",
    "貓咪好像有話要說！"
];

let gameState = 'START'; 
let scene2State = 'INIT'; 
let scene2Timer = 0;      

let startButton, restartButton, storyButton, translationButton; 
let btnA, btnB, btnHint; 
let score = 0, correctCount = 0, stage1Correct = 0; 
let startTime, endTime;
let flashStartTime = 0;
let catPawCount = 0; 

let syaoranDone = false, yueDone = false;
let interactionState = 'IDLE'; 
let quizRound = 0;               
let currentNPC = null;          
let npcMessage = "", voidMessage = "";          
let currentQuestion = null;   
let storyIndex = 0; 

let backgroundImage, backgroundImage2;
const WALK_COUNT = 6, JUMP_COUNT = 3, WAVE_COUNT = 5, CAT_STAND_COUNT = 9, CAT_WALK_COUNT = 3;

let quizTable; 
let syaoList = [], yueList = [];
let catList = []; 
let currentSyaoSet = [], currentYueSet = [], currentCatSet = []; 

let syaoranWalkFrames = [], sakuraWalkFrames = [], yueWalkFrames = [], voidWalkFrames = [], voidMagicFrames = [];         
let sakuraJumpFrames = [], sakuraWaveFrames = [], catStandFrames = [], catWalkFrames = []; 
let sakura, syaoran, yue, voidNPC, cat; 

// ====== 2. 角色類別 ======
class Character {
    constructor(x, y, walkFrames, jumpFrames, waveFrames) {
        this.x = x; this.y = y; 
        this.walkFrames = walkFrames; this.jumpFrames = jumpFrames; this.waveFrames = waveFrames; 
        this.currentFrameIndex = 0; this.facingDirection = 1; this.currentAnimation = 'walk'; this.scale = SCALE_FACTOR; 
    }

    handleInput() { 
        let canMove = (gameState === 'PLAY') || (gameState === 'SCENE_2' && scene2State === 'CAT_QUIZ');
        if (!canMove) return false; 
        if (btnA.style('visibility') === 'visible') return false; 
        if (this.currentAnimation === 'wave') return false;

        let moved = false;
        let nextX = this.x, nextY = this.y;
        if (keyIsDown(LEFT_ARROW)) { nextX -= MOVE_SPEED; this.facingDirection = -1; this.currentAnimation = 'walk'; moved = true; }
        else if (keyIsDown(RIGHT_ARROW)) { nextX += MOVE_SPEED; this.facingDirection = 1; this.currentAnimation = 'walk'; moved = true; }
        else if (keyIsDown(UP_ARROW)) { nextY -= MOVE_SPEED; this.currentAnimation = 'jump'; moved = true; }
        else if (keyIsDown(DOWN_ARROW)) { nextY += MOVE_SPEED; this.currentAnimation = 'jump'; moved = true; }
        this.x = constrain(nextX, 50, width - 50);
        this.y = constrain(nextY, height / 3, height - 50);
        return moved;
    }

    updateAnimation(isMoving) {
        if (frameCount % ANIMATION_SPEED !== 0) return;
        if (this.currentAnimation === 'wave') {
            if (this.currentFrameIndex < WAVE_COUNT - 1) this.currentFrameIndex++;
            else { this.currentAnimation = 'walk'; this.currentFrameIndex = 0; }
        } else if (isMoving) {
            let maxCount = (this.currentAnimation === 'jump') ? JUMP_COUNT : WALK_COUNT;
            this.currentFrameIndex = (this.currentFrameIndex + 1) % maxCount;
        } else this.currentFrameIndex = 0;
    }

    display() {
        let frames = this.walkFrames;
        if (this.currentAnimation === 'wave') frames = this.waveFrames;
        else if (this.currentAnimation === 'jump') frames = this.jumpFrames;
        let img = frames[this.currentFrameIndex] || frames[0];
        push(); translate(this.x, this.y); scale(this.facingDirection, 1);
        image(img, 0, 0, img.width * this.scale, img.height * this.scale);
        pop();
    }
}

// ====== 3. 核心邏輯 ======
function preload() {
    quizTable = loadTable('quiz.csv', 'csv', 'header'); 
    backgroundImage = loadImage('backgrounds.png');
    backgroundImage2 = loadImage('backgrounds2.png');
    for (let i = 0; i < 6; i++) {
        sakuraWalkFrames[i] = loadImage(`sakura/sakura.walk/${i}.png`);
        syaoranWalkFrames[i] = loadImage(`syaoran/syaoran.walk/${i}.png`);
    }
    for (let i = 0; i < 3; i++) {
        sakuraJumpFrames[i] = loadImage(`sakura/sakura.jump/${i}.png`);
        yueWalkFrames[i] = loadImage(`yue/yue.walk/${i}.png`);
        voidWalkFrames[i] = loadImage(`void/void.walk/${i}.png`);
        catWalkFrames[i] = loadImage(`cat/cat.walk/${i}.png`);
    }
    for (let i = 0; i < 5; i++) {
        sakuraWaveFrames[i] = loadImage(`sakura/sakura.wave/${i}.png`);
        voidMagicFrames[i] = loadImage(`void/void.magic/${i}.png`);
    }
    for (let i = 0; i < CAT_STAND_COUNT; i++) catStandFrames[i] = loadImage(`cat/cat.stand/${i}.png`);
}

function setup() {
    createCanvas(windowWidth, windowHeight);
    imageMode(CENTER);
    parseQuizData();
    const yBase = height / 2 + Y_OFFSET_DOWN;
    sakura = new Character(width * 0.4, yBase + 60, sakuraWalkFrames, sakuraJumpFrames, sakuraWaveFrames);
    syaoran = { x: width * 0.5, y: yBase, frames: syaoranWalkFrames, scale: SYAORAN_SCALE };
    yue = { x: width * 0.8, y: yBase, frames: yueWalkFrames, scale: YUE_SCALE };
    voidNPC = { x: width * 0.15, y: yBase, homeX: width * 0.15, framesWalk: voidWalkFrames, framesMagic: voidMagicFrames, scale: VOID_SCALE, isGivingHint: false, idx: 0, facingDirection: 1 };
    cat = { x: 100, y: height - 80, framesStand: catStandFrames, framesWalk: catWalkFrames, scale: CAT_SCALE, facing: 1, state: 'STAND', idx: 0 };
    startButton = createButton('開始遊戲'); startButton.size(140, 45); alignStartButton();
    startButton.style('background', '#6694d1ff'); startButton.style('color', '#FFFFFF'); startButton.style('border-radius', '12px'); startButton.style('font-weight', 'bold'); startButton.style('cursor', 'pointer');
    startButton.mousePressed(startGame);
    storyButton = createButton('下一頁'); storyButton.size(200, 50); storyButton.hide();
    storyButton.style('background', '#e77dabff'); storyButton.style('color', 'white'); storyButton.style('font-size', '20px'); storyButton.style('border-radius', '25px'); storyButton.style('cursor', 'pointer'); storyButton.style('border', '2px solid white');
    storyButton.mousePressed(nextStoryPage);
    translationButton = createButton('翻譯年糕'); translationButton.size(100, 40); translationButton.hide();
    translationButton.style('background', '#6694d1ff'); translationButton.style('color', 'white'); translationButton.style('border-radius', '10px'); translationButton.style('border', '2px solid white'); translationButton.style('cursor', 'pointer');
    translationButton.mousePressed(useTranslationGummy);
    restartButton = createButton('再玩一次'); restartButton.size(120, 40); restartButton.hide(); restartButton.mousePressed(() => { location.reload(); });
    const btnStyle = (btn, color) => { btn.size(80, 40); btn.style('visibility', 'hidden'); btn.style('background', color); btn.style('color', 'white'); btn.style('border-radius', '8px'); btn.style('font-weight', 'bold'); btn.style('cursor', 'pointer'); btn.style('border', '1px solid #000'); };
    btnA = createButton('A'); btnStyle(btnA, '#6694d1ff'); btnA.mousePressed(() => checkAnswer('a'));
    btnB = createButton('B'); btnStyle(btnB, '#6694d1ff'); btnB.mousePressed(() => checkAnswer('b'));
    btnHint = createButton('不確定'); btnStyle(btnHint, '#e77dabff'); btnHint.mousePressed(getHint);
}

function parseQuizData() {
    syaoList = []; yueList = []; catList = []; 
    for (let i = 0; i < quizTable.getRowCount(); i++) {
        let row = quizTable.getRow(i);
        let item = { q: row.get('question'), a: row.get('ans'), h: row.get('hint') };
        let type = row.get('type');
        if (type === 'syao') syaoList.push(item); else if (type === 'yue') yueList.push(item); else if (type === 'cat') catList.push(item); 
    }
}

function startGame() { 
    gameState = 'PLAY'; startButton.hide(); startTime = millis(); btnHint.html('不確定'); 
    currentSyaoSet = shuffleArray([...syaoList]).slice(0, 2); currentYueSet = shuffleArray([...yueList]).slice(0, 2);
    score = 0; correctCount = 0; stage1Correct = 0; catPawCount = 0; syaoranDone = false; yueDone = false; quizRound = 0; interactionState = 'IDLE';
}

function getHint() {
    voidMessage = currentQuestion.h; if (gameState === 'SCENE_2') voidMessage = "翻譯年糕：\n" + voidMessage;
    voidNPC.isGivingHint = true; currentQuestion.canEarnPoint = false; npcMessage = "沒關係，看這裡！";
}

function checkAnswer(userAns) {
    hideQuizButtons();
    if (userAns === currentQuestion.a.toLowerCase()) {
        if (currentQuestion.canEarnPoint) { if (gameState === 'SCENE_2') catPawCount++; else { score += 25; stage1Correct++; } correctCount++; }
        npcMessage = "答對了！"; voidMessage = ""; voidNPC.isGivingHint = false;
        if (gameState === 'SCENE_2') { interactionState = 'CORRECT'; quizRound++; setTimeout(() => { if (quizRound >= MAX_CAT_ROUNDS) { npcMessage = "你真棒！"; interactionState = 'DONE'; endGame(); } else startQuizRound(); }, 2000); } 
        else { interactionState = 'CORRECT'; quizRound++; setTimeout(() => { if (quizRound >= MAX_QUIZ_ROUNDS) { if (currentNPC === 'SYAORAN') syaoranDone = true; else yueDone = true; npcMessage = PROMPT_DONE; interactionState = 'DONE'; if (syaoranDone && yueDone) startStory(); } else startQuizRound(); }, 2000); }
    } else { 
        npcMessage = "答錯了，再試試！"; let hintText = currentQuestion.h; if (gameState === 'SCENE_2') hintText = "翻譯年糕：\n" + hintText;
        voidMessage = hintText; voidNPC.isGivingHint = true; currentQuestion.canEarnPoint = false; setTimeout(showQuizButtons, 100); 
    }
}

function startStory() { gameState = 'STORY'; storyIndex = 0; hideQuizButtons(); npcMessage = ""; voidMessage = ""; storyButton.html("下一頁"); storyButton.show(); storyButton.position(width / 2 - 100, height / 2 + 50); }
function nextStoryPage() { storyIndex++; if (storyIndex >= STORY_LINES.length) startFlashTransition(); else if (storyIndex === STORY_LINES.length - 1) storyButton.html("來看看怎麼回事"); }
function startFlashTransition() { gameState = 'FLASH'; flashStartTime = millis(); storyButton.hide(); }
function useTranslationGummy() { translationButton.hide(); scene2State = 'VOID_MOVE'; npcMessage = ""; }

function startQuizRound() { 
    currentQuestion = generateQuestion(); npcMessage = currentQuestion.q; voidMessage = (gameState === 'SCENE_2') ? "不知道的話，\n讓翻譯年糕幫幫你！" : VOID_WELCOME;
    interactionState = 'WAITING_ANSWER'; showQuizButtons(); 
}

function generateQuestion() {
    if (gameState === 'SCENE_2') {
         let item = currentCatSet[quizRound]; if (!item) return { q: "題目準備中...", a: "a", h: "..." };
         let q = { q: `(${quizRound + 1}/${MAX_CAT_ROUNDS}) 貓咪的考驗：\n${item.q}`, a: item.a, h: item.h }; q.canEarnPoint = true; return q;
    } else {
        let p = `(${quizRound + 1}/${MAX_QUIZ_ROUNDS})`; let item = (currentNPC === 'SYAORAN') ? currentSyaoSet[quizRound] : currentYueSet[quizRound];
        let q = { q: `${p} ${(currentNPC === 'SYAORAN' ? '淡大生活題' : '教科系專題')}：\n${item.q}`, a: item.a, h: item.h }; q.canEarnPoint = true; return q;
    }
}

function showQuizButtons() { btnA.style('visibility', 'visible'); btnB.style('visibility', 'visible'); btnHint.style('visibility', 'visible'); btnA.position(sakura.x - 130, sakura.y + 60); btnB.position(sakura.x - 40, sakura.y + 60); btnHint.position(sakura.x + 50, sakura.y + 60); }
function hideQuizButtons() { btnA.style('visibility', 'hidden'); btnB.style('visibility', 'hidden'); btnHint.style('visibility', 'hidden'); }

function draw() {
    if (gameState === 'SCENE_2') { if (backgroundImage2) image(backgroundImage2, width / 2, height / 2, width, height); else background(240); } 
    else if (gameState !== 'FLASH') { if (backgroundImage) image(backgroundImage, width / 2, height / 2, width, height); else background(220); }
    if (gameState === 'START') drawStartScreen();
    else if (gameState === 'PLAY' || gameState === 'STORY') { 
        handleInteraction(); updateVoid(); updateCat(); drawStaticNPC(syaoran); drawStaticNPC(yue); drawVoid(); drawCat(); 
        let moving = (gameState === 'PLAY') ? sakura.handleInput() : false; sakura.updateAnimation(moving); sakura.display();
        if (interactionState !== 'IDLE' && currentNPC && gameState === 'PLAY') { let tx = (currentNPC === 'SYAORAN') ? syaoran.x : yue.x; drawBubble(tx, height / 2 + Y_OFFSET_DOWN, npcMessage, false); drawBubble(voidNPC.x, height / 2 + Y_OFFSET_DOWN, voidMessage, true); }
        drawUI(); if (gameState === 'STORY') drawStoryScreen();
    } 
    else if (gameState === 'FLASH') {
        drawStaticNPC(syaoran); drawStaticNPC(yue); drawVoid(); drawCat(); sakura.display();
        let elapsed = millis() - flashStartTime, alphaVal = elapsed < 1000 ? map(elapsed, 0, 1000, 0, 255) : 255;
        push(); noStroke(); fill(255, alphaVal); rect(0, 0, width, height); pop();
        if (elapsed > 5000) { gameState = 'SCENE_2'; scene2State = 'CAT_TALK_1'; scene2Timer = millis(); currentCatSet = shuffleArray([...catList]).slice(0, MAX_CAT_ROUNDS); voidNPC.x = width * 0.2; cat.x = width * 0.5; sakura.x = width * 0.8; sakura.facingDirection = -1; }
    }
    else if (gameState === 'SCENE_2') {
        updateVoidScene2(); updateCat(); drawVoid(); drawCat(); let moving = sakura.handleInput(); sakura.updateAnimation(moving); sakura.display();
        if (scene2State === 'CAT_TALK_1') { drawBubble(cat.x, cat.y + 70, "喵喵......喵喵......", false); if (millis() - scene2Timer > 3000) scene2State = 'CAT_TALK_2'; } 
        else if (scene2State === 'CAT_TALK_2') { drawBubble(cat.x, cat.y + 70, "喵喵喵喵喵！", false); translationButton.show(); translationButton.position(cat.x - 50, cat.y - 160); } 
        else if (scene2State === 'CAT_QUIZ') { btnHint.html('翻譯年糕'); drawBubble(cat.x, cat.y + 70, npcMessage, false); drawBubble(voidNPC.x, height / 2 + Y_OFFSET_DOWN, voidMessage, true); }
        drawUI();
    }
    else if (gameState === 'END') drawResult();
}

function updateVoidScene2() {
    let targetX; if (scene2State === 'CAT_TALK_1' || scene2State === 'CAT_TALK_2') targetX = width * 0.2;
    else if (scene2State === 'VOID_MOVE') { targetX = (sakura.x + cat.x) / 2; if (abs(voidNPC.x - targetX) < 5) { scene2State = 'CAT_QUIZ'; currentNPC = 'CAT'; quizRound = 0; startQuizRound(); } } 
    else targetX = voidNPC.isGivingHint ? (sakura.x + 120) : (sakura.x + cat.x) / 2; 
    let dx = targetX - voidNPC.x; if (abs(dx) > 2) { voidNPC.facingDirection = dx > 0 ? 1 : -1; voidNPC.x = lerp(voidNPC.x, targetX, 0.05); } else { voidNPC.x = targetX; if (scene2State === 'CAT_QUIZ') voidNPC.facingDirection = -1; }
    if (frameCount % 6 === 0) { voidNPC.idx = (voidNPC.idx + 1) % ((voidNPC.isGivingHint && abs(dx) <= 2) ? 5 : 3); }
}

function handleInteraction() { 
    if (gameState !== 'PLAY') return; let dS = dist(sakura.x, sakura.y, syaoran.x, syaoran.y), dY = dist(sakura.x, sakura.y, yue.x, yue.y); 
    if (dS < INTERACTION_DISTANCE) { if (currentNPC !== 'SYAORAN') { currentNPC = 'SYAORAN'; quizRound = 0; if (syaoranDone) { npcMessage = PROMPT_DONE; interactionState = 'DONE'; } else if (interactionState === 'IDLE') startQuizRound(); } } 
    else if (dY < INTERACTION_DISTANCE) { if (currentNPC !== 'YUE') { currentNPC = 'YUE'; quizRound = 0; if (yueDone) { npcMessage = PROMPT_DONE; interactionState = 'DONE'; } else if (interactionState === 'IDLE') startQuizRound(); } } 
    else { if (interactionState !== 'WAITING_ANSWER' && interactionState !== 'INCORRECT') { interactionState = 'IDLE'; currentNPC = null; npcMessage = ""; voidMessage = ""; voidNPC.isGivingHint = false; hideQuizButtons(); } } 
}

function updateVoid() { 
    if (gameState === 'SCENE_2') return; let targetX = voidNPC.isGivingHint ? (sakura.x - 100) : voidNPC.homeX, dx = targetX - voidNPC.x; 
    if (abs(dx) > 2) { voidNPC.facingDirection = dx > 0 ? 1 : -1; voidNPC.x = lerp(voidNPC.x, targetX, 0.1); } else { voidNPC.x = targetX; if (!voidNPC.isGivingHint) voidNPC.facingDirection = 1; } 
    if (frameCount % 6 === 0) { let isAtTarget = abs(voidNPC.x - (sakura.x - 100)) < 10; voidNPC.idx = (voidNPC.idx + 1) % ((voidNPC.isGivingHint && isAtTarget) ? 5 : 3); } 
}

function updateCat() {
    if (gameState === 'SCENE_2') { cat.state = 'STAND'; cat.x = width * 0.5; cat.y = height - 80; cat.facing = 1; } 
    else { let targetX = sakura.x - 80, targetY = sakura.y + 20, d = dist(cat.x, cat.y, targetX, targetY); if (d > 15) { cat.state = 'WALK'; let dx = targetX - cat.x, dy = targetY - cat.y; cat.facing = dx > 0 ? -1 : 1; cat.x += (dx / d) * 3.8; cat.y += (dy / d) * 3.8; } else cat.state = 'STAND'; }
    if (frameCount % 8 === 0) cat.idx = (cat.idx + 1) % (cat.state === 'STAND' ? CAT_STAND_COUNT : CAT_WALK_COUNT);
}

function drawCat() { let frames = (cat.state === 'STAND') ? cat.framesStand : cat.framesWalk, img = frames[cat.idx % frames.length]; push(); translate(cat.x, cat.y); scale(cat.facing, 1); image(img, 0, 0, img.width * cat.scale, img.height * cat.scale); pop(); }
function drawStaticNPC(n) { let img = n.frames[floor(frameCount / 12) % n.frames.length]; push(); translate(n.x, n.y); scale(n.facing || 1, 1); image(img, 0, 0, img.width * n.scale, img.height * n.scale); pop(); }
function drawVoid() { let isAtTarget = abs(voidNPC.x - (sakura.x - 100)) < 10 || gameState === 'SCENE_2', frames = (voidNPC.isGivingHint && isAtTarget) ? voidNPC.framesMagic : voidNPC.framesWalk, img = frames[voidNPC.idx % frames.length]; push(); translate(voidNPC.x, voidNPC.y); scale(voidNPC.facingDirection, 1); image(img, 0, 0, img.width * voidNPC.scale, img.height * voidNPC.scale); pop(); }
function drawBubble(tx, ty, msg, isVoid) { if (!msg) return; push(); textSize(15); let lines = msg.split('\n'), maxW = 0; for (let l of lines) maxW = max(maxW, textWidth(l)); let w = maxW + 40, h = lines.length * 20 + 35, bx = tx, by = ty - 140; fill(isVoid ? '#B2EBF2' : 255); stroke(50); strokeWeight(2); rectMode(CENTER); rect(bx, by, w, h, 15); triangle(bx - 10, by + h / 2, bx + 10, by + h / 2, bx, by + h / 2 + 15); fill(0); noStroke(); textAlign(CENTER, CENTER); text(msg, bx, by); pop(); }

function drawUI() { 
    fill(0, 150); noStroke(); rect(10, 10, 120, 40, 5); let uiHeight = (gameState === 'SCENE_2' && catPawCount > 0) ? 75 : 40; rect(width - 130, 10, 120, uiHeight, 5); 
    fill(255); textSize(18); textAlign(LEFT, CENTER); let timer = gameState === 'END' ? ((endTime - startTime) / 1000).toFixed(1) : ((millis() - startTime) / 1000).toFixed(1); 
    text(`⏱️ ${timer}s`, 25, 30); textAlign(RIGHT, CENTER); text(`⭐ ${score}`, width - 25, 30); 
    if (gameState === 'SCENE_2' && catPawCount > 0) { let pawStr = ""; for(let i=0; i < catPawCount; i++) pawStr += "🐾"; textSize(16); text(pawStr, width - 25, 60); }
}

function drawStartScreen() { 
    push(); fill(0, 80); rect(0, 0, width, height); rectMode(CENTER); fill(255); stroke(0); rect(width / 2, height / 2, 400, 360, 30); 
    fill(0); noStroke(); textAlign(CENTER, TOP); textSize(32); textStyle(BOLD); text("遊戲操作說明", width / 2, height / 2 - 150); 
    textSize(20); textStyle(NORMAL); textAlign(LEFT, CENTER); let lx = width / 2 - 150, sy = height / 2 - 60; 
    text("• 方向鍵 (↑↓←→)：控制 Sakura 移動", lx, sy); text("• 靠近 NPC：觸發對話與考驗", lx, sy + 40); text("• 選擇 A / B / 不確定 進行答題", lx, sy + 80); text("• 空白鍵：跟 NPC 打招呼", lx, sy + 120); 
    fill(231, 125, 171); textStyle(BOLD); text("• 額外挑戰！？", lx, sy + 160); pop(); 
}

function drawResult() { 
    push(); fill(0, 220); rect(0, 0, width, height); fill(255); textAlign(CENTER, CENTER); textSize(36); textStyle(BOLD); text("🎉 挑戰完成！", width / 2, height / 2 - 140); 
    let totalTime = ((endTime - startTime) / 1000).toFixed(2); textSize(22); textStyle(NORMAL); 
    let pawDisplay = ""; for(let i=0; i < catPawCount; i++) pawDisplay += "🐾 ";
    text(`最終得分：${score} 分`, width / 2, height / 2 - 80);
    if (catPawCount > 0) { fill(231, 125, 171); text(`獲得獎勵：${pawDisplay}`, width / 2, height / 2 - 40); }
    fill(255); text(`總共答對：${stage1Correct} / 4 + ${catPawCount} / 2`, width / 2, height / 2); text(`花費時間：${totalTime} 秒`, width / 2, height / 2 + 40); 
    fill(255, 200, 0); text((score >= 100) ? "完美通關！你是最棒的淡大通！" : "很棒的嘗試，你對淡大越來越了解囉！", width / 2, height / 2 + 90); 
    fill(231, 125, 171); let pawMsg = (catPawCount >= 2) ? "喵！獲得傳說中的肉球勳章，貓咪也被你收服了！" : (catPawCount === 1 ? "喵！你真優秀，貓咪給你一個讚！" : "喵......雖然沒抓到肉球，但貓咪還是很開心的喵！");
    text(pawMsg, width / 2, height / 2 + 130); restartButton.position(width / 2 - 60, height / 2 + 180); pop(); 
}

function drawStoryScreen() { push(); fill(0, 150); rect(0, 0, width, height); fill(255); textAlign(CENTER, CENTER); textSize(32); textStyle(BOLD); text(STORY_LINES[storyIndex], width / 2, height / 2 - 50); pop(); }
function shuffleArray(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = floor(random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
function alignStartButton() { startButton.position(width / 2 - 70, height / 2 + 140); }
function endGame() { gameState = 'END'; endTime = millis(); restartButton.show(); }
function windowResized() { resizeCanvas(windowWidth, windowHeight); voidNPC.homeX = width * 0.15; alignStartButton(); }
function keyPressed() { if (gameState !== 'PLAY' && gameState !== 'SCENE_2') return; if (keyCode === 32 && btnA.style('visibility') !== 'visible') { if (sakura.currentAnimation !== 'wave') { sakura.currentAnimation = 'wave'; sakura.currentFrameIndex = 0; } return false; } }