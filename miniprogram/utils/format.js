// 格式化工具
'use strict';

function formatDuration(ms) {
    const total = Math.floor(ms / 100) / 10; // 保留 1 位小数（秒）
    return total.toFixed(1);
}

function formatClock(ms) {
    const s = ms / 1000;
    if (s < 60) return s.toFixed(1) + '″';
    const m = Math.floor(s / 60);
    const rest = s - m * 60;
    return m + "'" + rest.toFixed(1) + '″';
}

function formatDate(ts) {
    const d = new Date(ts);
    const pad = (n) => (n < 10 ? '0' + n : '' + n);
    return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate());
}

module.exports = {
    formatDuration,
    formatClock,
    formatDate,
};
