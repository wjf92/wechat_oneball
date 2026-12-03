// Canvas 2d 渲染：Voronoi 碎片棋盘 + 计时环
'use strict';

// blocks: [{poly(顶点,画布坐标), number, color, state, feedback, fontSize, cx, cy}]
function drawBoard(ctx, canvas, blocks, palette, dpr) {
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    ctx.clearRect(0, 0, w, h);
    blocks.forEach((b) => {
        const poly = b.poly;
        if (poly.length < 3) return;
        ctx.beginPath();
        ctx.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) {
            ctx.lineTo(poly[i].x, poly[i].y);
        }
        ctx.closePath();
        ctx.fillStyle = b.state === 'error' ? palette.red : b.color;
        ctx.fill();
        ctx.strokeStyle = palette.gap;
        ctx.lineWidth = 3;
        ctx.stroke();
        // done 状态整体透明度（dim/vanish 关：变暗；keep 关不透明）
        if (b.state === 'done' && b.feedback !== 'keep') {
            ctx.fillStyle = 'rgba(19,22,40,0.55)';
            ctx.fill();
        }
        // 数字
        const visible =
            b.state === 'normal' ||
            (b.state === 'done' && b.feedback === 'keep') ||
            (b.state === 'done' && b.feedback === 'dim');
        if (b.number !== null && b.number !== undefined && visible) {
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold ' + b.fontSize + 'px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const alpha = b.state === 'done' ? 0.12 : 1;
            ctx.globalAlpha = alpha;
            ctx.fillText(String(b.number), b.cx, b.cy);
            ctx.globalAlpha = 1;
        }
    });
}

// 高亮指定碎片（提示）：白色描边脉冲一帧
function drawHighlight(ctx, block) {
    const poly = block.poly;
    ctx.beginPath();
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i].x, poly[i].y);
    }
    ctx.closePath();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();
}

// 计时环绘制
// ratio: 0~1 进度; overtime: 是否超时
function drawTimerRing(ctx, size, ratio, overtime, palette, seconds) {
    const c = size / 2;
    const r = size / 2 - 5;
    ctx.clearRect(0, 0, size, size);
    // 底环
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 5;
    ctx.stroke();
    // 超时背景
    if (overtime) {
        ctx.beginPath();
        ctx.arc(c, c, r - 6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(226,75,74,0.22)';
        ctx.fill();
    }
    // 进度弧（从顶部顺时针）
    const start = -Math.PI / 2;
    const end = start + Math.PI * 2 * Math.min(1, ratio);
    if (ratio > 0) {
        ctx.beginPath();
        ctx.arc(c, c, r, start, end);
        ctx.strokeStyle = overtime ? '#ff5a4e' : palette.gold;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.stroke();
    }
    // 秒数
    ctx.fillStyle = overtime ? '#ff8d82' : '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(seconds), c, c);
}

module.exports = {
    drawBoard,
    drawHighlight,
    drawTimerRing,
};
