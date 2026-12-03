// 本地存储：最佳成绩、训练历史、设置
'use strict';

const KEY_BEST = 'sudoku_best_v1';
const KEY_HISTORY = 'sudoku_history_v1';
const KEY_SETTINGS = 'sudoku_settings_v1';
const MAX_HISTORY = 50;

function readJSON(key, fallback) {
    try {
        const v = wx.getStorageSync(key);
        if (v === '' || v === null || v === undefined) return fallback;
        return v;
    } catch (e) {
        return fallback;
    }
}

function writeJSON(key, value) {
    try {
        wx.setStorageSync(key, value);
        return true;
    } catch (e) {
        return false;
    }
}

// ---------- 设置 ----------
function getSettings() {
    return readJSON(KEY_SETTINGS, { sound: true, vibrate: true });
}

function updateSettings(patch) {
    const cur = getSettings();
    const next = Object.assign({}, cur, patch);
    writeJSON(KEY_SETTINGS, next);
    return next;
}

// ---------- 最佳成绩 ----------
// best = { [levelId]: { bestMs, bestScore, targetTime, updatedAt } }
function getBest() {
    return readJSON(KEY_BEST, {});
}

// 写入一局结果，返回 { best, isNewRecord }
function submitResult(params) {
    const levelId = String(params.levelId);
    const best = getBest();
    const prev = best[levelId];
    let isNewRecord = false;
    if (!prev || params.durationMs < prev.bestMs) {
        best[levelId] = {
            bestMs: params.durationMs,
            bestScore: params.score,
            targetTime: params.targetTime,
            updatedAt: Date.now(),
        };
        isNewRecord = true;
        writeJSON(KEY_BEST, best);
    } else if (params.score > (prev.bestScore || 0)) {
        // 用时未破纪录但得分更高时同步分数（保留更快用时）
        best[levelId] = Object.assign({}, prev, { bestScore: params.score });
        writeJSON(KEY_BEST, best);
    }
    return { best, isNewRecord };
}

// ---------- 训练历史 ----------
// history = [ { levelId, durationMs, targetTime, errors, score, grade, ts } ]
function getHistory() {
    return readJSON(KEY_HISTORY, []);
}

function pushHistory(entry) {
    const list = getHistory();
    list.unshift(Object.assign({ ts: Date.now() }, entry));
    if (list.length > MAX_HISTORY) list.length = MAX_HISTORY;
    writeJSON(KEY_HISTORY, list);
    return list;
}

// 各关最近 N 次用时（用于趋势条形图）
function recentByLevel(levelId, n) {
    const list = getHistory().filter((e) => String(e.levelId) === String(levelId));
    return list.slice(0, n).map((e) => e.durationMs);
}

module.exports = {
    getSettings,
    updateSettings,
    getBest,
    submitResult,
    getHistory,
    pushHistory,
    recentByLevel,
};
