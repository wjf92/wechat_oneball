// 深色主题碎片色板：碎片色与数字白字对比度全部预校验 ≥ 4.5:1（WCAG AA）
'use strict';

function luminance(hex) {
    const n = hex.replace('#', '');
    const r = parseInt(n.slice(0, 2), 16) / 255;
    const g = parseInt(n.slice(2, 4), 16) / 255;
    const b = parseInt(n.slice(4, 6), 16) / 255;
    const f = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrastRatio(c1, c2) {
    const l1 = luminance(c1);
    const l2 = luminance(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// 碎片配色（深色页面上的中亮色，对应原型 PIECE_COLORS）
const PALETTE = {
    background: '#131628',   // 页面底
    boardBg: '#1a1e32',      // 组件底
    gap: '#131628',          // 碎片描边（缝隙色）
    cells: ['#2c5f8a', '#8a4a2c', '#577f28', '#6a2c8a', '#8a2c5f', '#287f62', '#8a6a2c', '#3a5f8a'],
    gold: '#f2b705',
    green: '#3ec46d',
    red: '#e24b4a',
};

// 预校验：所有碎片色与白字对比度
PALETTE.cells.forEach((c) => {
    const r = contrastRatio(c, '#ffffff');
    if (r < 4.5) {
        throw new Error('对比度不足: ' + c + ' ' + r.toFixed(2));
    }
});

function getCellColor(i) {
    return PALETTE.cells[i % PALETTE.cells.length];
}

module.exports = {
    PALETTE,
    getCellColor,
    contrastRatio,
};
