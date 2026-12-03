// 游戏页：Voronoi 圆形碎片舒尔特（按原型 v3 交互）
'use strict';

const voronoi = require('../../utils/voronoi.js');
const palettes = require('../../utils/palettes.js');
const levels = require('../../utils/levels.js');
const store = require('../../utils/store.js');
const format = require('../../utils/format.js');
const render = require('../../utils/render.js');
const audio = require('../../utils/audio.js');

// 阶段：countdown(3-2-1) → playing → paused/resuming
const PHASE_COUNTDOWN = 'countdown';
const PHASE_PLAYING = 'playing';
const PHASE_PAUSED = 'paused';

const COUNTDOWN_STEPS = [3, 2, 1, 'GO'];

Page({
    data: {
        level: null,
        levelId: 1,
        phase: PHASE_COUNTDOWN,
        // 倒计时
        countdownText: '3',
        // 状态行
        errors: 0,
        nextNumber: 1,
        // 数字进度条
        numCells: [],
        // 计时器
        seconds: 0,
        targetTime: 60,
        overtime: false,
        // 目标时间弹窗
        showTimeModal: false,
        sliderTime: 60,
        sliderMin: 10,
        sliderMax: 600,
        sliderStep: 5,
        quickTimes: [30, 60, 90, 120, 180],
        // 提示与暂停
        hintsLeft: 1,
        pausedSecondsText: '',
        // 选关弹窗
        showLevelModal: false,
        levelOptions: [],
    },

    onLoad(query) {
        const levelId = Number(query.level) || 1;
        const level = levels.getLevelById(levelId);
        this.testAuto = query.testAuto === '1'; // 自动化验证钩子
        // 选关选项（含本机最佳成绩标记）
        const best = store.getBest();
        const levelOptions = levels.getLevels().map((l) => {
            const b = best[String(l.id)];
            return {
                id: l.id,
                name: l.name,
                blockCount: l.blockCount,
                desc: l.desc,
                time: l.recommendedTime,
                current: l.id === level.id,
                bestText: b ? format.formatDuration(b.bestMs) + ' 秒' : '',
            };
        });
        // 进度条数据 onLoad 即填充（保证画布测量时布局已稳定）
        const numCells = [];
        for (let n = 1; n <= level.blockCount; n++) {
            numCells.push({ num: n, done: false, cur: n === 1 });
        }
        this.setData({
            level,
            levelId,
            targetTime: level.defaultTime,
            sliderTime: level.defaultTime,
            sliderMin: level.minTime,
            sliderMax: level.maxTime,
            quickTimes: uniqueQuick(level.defaultTime),
            levelOptions,
            numCells,
            errors: 0,
            nextNumber: 1,
            seconds: 0,
            overtime: false,
            hintsLeft: 1,
        });
    },

    onReady() {
        this.buildBoard();
    },

    onUnload() {
        this.stopTimer();
        this.clearFlashTimer();
    },

    // ---------------- 棋盘构建 ----------------

    buildBoard() {
        // 先测容器可用空间（延迟 100ms 等布局稳定），再以「宽高较小值」确定正方形画布边长
        setTimeout(() => {
            const query = wx.createSelectorQuery();
            query.select('.board-wrap').fields({ size: true });
            query.select('#board').fields({ node: true, size: true, rect: true });
            query.exec((res) => {
                const wrap = res[0];
                const boardRes = res[1];
                if (!boardRes || !boardRes.node) {
                    wx.showToast({ title: '画布初始化失败', icon: 'none' });
                    return;
                }
                const canvas = boardRes.node;

                // 正方形边长：容器可用宽与高的较小值（画布 CSS 已限制 max 100%）
                let side = Math.min(wrap ? wrap.width : boardRes.width, wrap ? wrap.height : boardRes.height);
                if (!side || side <= 0) side = boardRes.width;
                side = Math.floor(side);
                // 同步 CSS 尺寸（px，保证缓冲区与显示区 1:1，杜绝拉伸变形）
                canvas.width = side;
                canvas.height = side;
                this.setData({ boardStyle: 'width:' + side + 'px;height:' + side + 'px' });

                const ctx = canvas.getContext('2d');
                const dpr = 1; // 缓冲区=逻辑像素（同 side），坐标系 1:1，触点无需换算比例

                const R = (side / 2) * 0.95;
                const cx = side / 2;
                const cy = side / 2;
                const level = this.data.level;
                const pieces = voronoi.buildCirclePieces(level.blockCount, R);

                // 数字随机分配
                const nums = [];
                for (let i = 1; i <= pieces.length; i++) nums.push(i);
                shuffle(nums);

                // 画布在页面中的位置（点击坐标换算用，构建后布局稳定，再取一次 rect）
                wx.createSelectorQuery().select('#board').fields({ rect: true }).exec((r2) => {
                    this.boardRect = r2 && r2[0] ? r2[0] : null;
                });

                this.blocks = pieces.map((poly, i) => {
                    const c = voronoi.polygonCentroid(poly);
                    const area = voronoi.polygonArea(poly);
                    return {
                        poly: poly.map((p) => ({ x: cx + p.x, y: cy + p.y })),
                        number: nums[i],
                        color: palettes.getCellColor(i),
                        state: 'normal',
                        feedback: level.feedback,
                        cx: cx + c.x,
                        cy: cy + c.y,
                        fontSize: Math.max(17, Math.min(30, Math.sqrt(area) * 0.52)),
                    };
                });
                this.canvas = canvas;
                this.ctx = ctx;
                this.dpr = dpr;
                this.boardSide = side;
                this.palette = palettes.PALETTE;
                this.setData({
                    numCells: this.data.numCells,
                    errors: 0,
                    nextNumber: 1,
                    seconds: 0,
                    overtime: false,
                    hintsLeft: 1,
                });
                this.draw();
                this.runCountdown(0);
            });
        }, 100);
    },

    draw() {
        if (!this.ctx) return;
        render.drawBoard(this.ctx, this.canvas, this.blocks, this.palette, this.dpr);
    },

    runCountdown(i) {
        if (i >= COUNTDOWN_STEPS.length) {
            this.beginPlay();
            return;
        }
        this.setData({ phase: PHASE_COUNTDOWN, countdownText: String(COUNTDOWN_STEPS[i]) });
        setTimeout(() => this.runCountdown(i + 1), 800);
    },

    // ---------------- 对局 ----------------

    beginPlay() {
        this.setData({ phase: PHASE_PLAYING });
        this.startTime = Date.now();
        this.initTimerCanvas();
        this.startTimer();
        if (this.testAuto) this.runTestAuto();
    },

    // 自动化验证：按序自动点击（走与真实点击相同的 handleCorrect 链路）
    runTestAuto() {
        const total = this.blocks.length;
        let n = 1;
        const step = () => {
            if (this.data.phase !== PHASE_PLAYING) return;
            const block = this.blocks.find((b) => b.number === n);
            if (block) this.handleCorrect(block);
            n++;
            if (n <= total) setTimeout(step, 60);
        };
        setTimeout(step, 60);
    },

    initTimerCanvas() {
        if (this.timerCtx) {
            this.tick();
            return;
        }
        const q = wx.createSelectorQuery();
        q.select('#timerCanvas').fields({ node: true, size: true }).exec((res) => {
            if (res && res[0] && res[0].node) {
                const c = res[0].node;
                const size = Math.floor(res[0].width);
                // 缓冲区与显示区 1:1（逻辑像素），绘制坐标系即 CSS 像素系
                c.width = size;
                c.height = size;
                this.timerCtx = c.getContext('2d');
                this.timerSize = size;
                this.tick();
            }
        });
    },

    startTimer() {
        this.stopTimer();
        this.timer = setInterval(() => this.tick(), 200);
    },

    tick() {
        if (!this.startTime || !this.timerCtx || !this.timerSize) return;
        const ms = Date.now() - this.startTime;
        const seconds = Math.floor(ms / 1000);
        const ratio = ms / 1000 / this.data.targetTime;
        const overtime = ratio >= 1;
        render.drawTimerRing(this.timerCtx, this.timerSize, ratio, overtime, this.palette, seconds);
        if (seconds !== this.data.seconds || overtime !== this.data.overtime) {
            this.setData({ seconds, overtime });
        }
    },

    stopTimer() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
    },

    onBoardTap(e) {
        if (this.data.phase !== PHASE_PLAYING) return;
        // Canvas 2d 触摸事件给的是页面坐标（pageX/pageY 或 detail.x/y 都是页面/文档坐标）
        // 必须减去画布在页面中的偏移，得到画布局部坐标（与绘制坐标系一致）
        const touch = e.touches && e.touches[0];
        if (!touch) return;
        const pageX = touch.pageX !== undefined ? touch.pageX : (touch.x !== undefined ? touch.x : e.detail.x);
        const pageY = touch.pageY !== undefined ? touch.pageY : (touch.y !== undefined ? touch.y : e.detail.y);
        let x = pageX;
        let y = pageY;
        if (this.boardRect) {
            x = pageX - this.boardRect.left;
            y = pageY - this.boardRect.top;
        }
        // 越界忽略
        if (x < 0 || y < 0 || x > this.boardSide || y > this.boardSide) return;
        for (let i = 0; i < this.blocks.length; i++) {
            if (voronoi.pointInPolygon(this.blocks[i].poly, x, y)) {
                const block = this.blocks[i];
                if (block.state === 'done') return;
                if (block.number === this.data.nextNumber) {
                    this.handleCorrect(block);
                } else {
                    this.handleWrong(block);
                }
                return;
            }
        }
    },

    handleCorrect(block) {
        block.state = 'done';
        this.draw();
        const numCells = this.data.numCells.slice();
        for (let i = 0; i < numCells.length; i++) {
            if (numCells[i].num === block.number) numCells[i].done = true;
            if (numCells[i].num === block.number + 1) numCells[i].cur = true;
        }
        const next = this.data.nextNumber + 1;
        this.setData({ numCells, nextNumber: next });
        audio.play('correct');
        if (next > this.blocks.length) this.finish();
    },

    handleWrong(block) {
        this.setData({ errors: this.data.errors + 1 });
        audio.play('wrong');
        audio.vibrate();
        this.flashError(block);
    },

    flashError(block) {
        const ctx = this.ctx;
        const poly = block.poly;
        ctx.beginPath();
        ctx.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
        ctx.closePath();
        ctx.fillStyle = 'rgba(226,75,74,0.9)';
        ctx.fill();
        this.clearFlashTimer();
        this.flashTimer = setTimeout(() => {
            this.draw();
        }, 300);
    },

    clearFlashTimer() {
        if (this.flashTimer) {
            clearTimeout(this.flashTimer);
            this.flashTimer = null;
        }
    },

    // ---------------- 提示 ----------------

    useHint() {
        if (this.data.phase !== PHASE_PLAYING) return;
        if (this.data.hintsLeft <= 0) {
            wx.showToast({ title: '提示已用完', icon: 'none' });
            return;
        }
        const target = this.blocks.find((b) => b.number === this.data.nextNumber);
        if (!target) return;
        this.setData({ hintsLeft: this.data.hintsLeft - 1 });
        render.drawHighlight(this.ctx, target);
        this.clearFlashTimer();
        this.flashTimer = setTimeout(() => {
            this.draw();
        }, 1000);
    },

    // ---------------- 暂停 ----------------

    pauseGame() {
        if (this.data.phase !== PHASE_PLAYING) return;
        this.stopTimer();
        this.pauseStart = Date.now();
        this.setData({
            phase: PHASE_PAUSED,
            pausedSecondsText: String(this.data.seconds),
        });
        // 遮罩防偷看
        if (this.ctx) {
            this.ctx.save();
            this.ctx.fillStyle = this.palette.background;
            this.ctx.fillRect(0, 0, this.boardSide, this.boardSide);
            this.ctx.restore();
        }
    },

    resumeGame() {
        const pausedMs = Date.now() - this.pauseStart;
        this.startTime += pausedMs;
        this.draw();
        this.runResumeCountdown(0);
    },

    runResumeCountdown(i) {
        const steps = [3, 2, 1];
        if (i >= steps.length) {
            this.setData({ phase: PHASE_PLAYING });
            this.startTimer();
            return;
        }
        this.setData({ phase: 'resuming', countdownText: String(steps[i]) });
        setTimeout(() => this.runResumeCountdown(i + 1), 700);
    },

    quitGame() {
        this.stopTimer();
        wx.navigateBack();
    },

    // ---------------- 目标时间弹窗 ----------------

    openTimeModal() {
        this.lastTarget = this.data.targetTime;
        this.setData({
            showTimeModal: true,
            sliderTime: this.data.targetTime,
        });
    },

    onSliderChange(e) {
        this.setData({ sliderTime: e.detail.value });
    },

    onQuickTime(e) {
        const t = Number(e.currentTarget.dataset.time);
        this.setData({ sliderTime: t });
    },

    closeModal() {
        this.setData({ showTimeModal: false });
    },

    confirmTime() {
        this.setData({
            showTimeModal: false,
            targetTime: this.data.sliderTime,
        });
        this.tick();
    },

    // ---------------- 选关弹窗 ----------------

    openLevelModal() {
        // 对局中弹选关 = 先暂停计时
        if (this.data.phase === PHASE_PLAYING) {
            this.pauseGame();
        }
        // 刷新选项的 current 标记与最佳成绩
        const best = store.getBest();
        const levelOptions = levels.getLevels().map((l) => {
            const b = best[String(l.id)];
            return {
                id: l.id,
                name: l.name,
                blockCount: l.blockCount,
                desc: l.desc,
                time: l.recommendedTime,
                current: l.id === this.data.levelId,
                bestText: b ? format.formatDuration(b.bestMs) + ' 秒' : '',
            };
        });
        this.setData({ showLevelModal: true, levelOptions });
    },

    closeLevelModal() {
        this.setData({ showLevelModal: false });
        // 从暂停态恢复（若之前在玩）
        if (this.data.phase === PHASE_PAUSED) {
            this.resumeGame();
        }
    },

    selectLevel(e) {
        const id = Number(e.currentTarget.dataset.id);
        if (id === this.data.levelId) {
            // 同关：仅关弹窗并恢复
            this.setData({ showLevelModal: false });
            if (this.data.phase === PHASE_PAUSED) this.resumeGame();
            return;
        }
        // 切关：重开本局
        this.setData({ showLevelModal: false });
        wx.redirectTo({
            url: '/pages/game/game?level=' + id + (this.testAuto ? '&testAuto=1' : ''),
        });
    },

    // ---------------- 结束 ----------------

    finish() {
        this.stopTimer();
        const durationMs = Date.now() - this.startTime;
        const level = this.data.level;
        const targetTime = this.data.targetTime;
        const errors = this.data.errors;
        const score = levels.computeScore({ targetTime, durationSec: durationMs / 1000, errors });
        const grade = levels.gradeByRatio(durationMs / 1000 / targetTime);
        audio.play('win');

        store.pushHistory({
            levelId: level.id,
            durationMs,
            targetTime,
            errors,
            score,
            grade,
        });
        const record = store.submitResult({
            levelId: level.id,
            durationMs,
            targetTime,
            score,
        });

        wx.redirectTo({
            url:
                '/pages/result/result?level=' + level.id +
                '&duration=' + durationMs +
                '&target=' + targetTime +
                '&errors=' + errors +
                '&score=' + score +
                '&grade=' + grade +
                '&newRecord=' + (record.isNewRecord ? 1 : 0),
        });
    },
});

function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = arr[i];
        arr[i] = arr[j];
        arr[j] = t;
    }
    return arr;
}

function uniqueQuick(defaultTime) {
    const base = [30, 60, 90, 120, 180];
    if (base.indexOf(defaultTime) === -1) {
        base.unshift(defaultTime);
        return base.slice(0, 5);
    }
    return base;
}
