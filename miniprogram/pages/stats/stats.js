// 我的：各关最佳 / 训练趋势 / 设置开关（深色主题）
'use strict';

const levels = require('../../utils/levels.js');
const store = require('../../utils/store.js');
const format = require('../../utils/format.js');

const RECENT_N = 8;

Page({
    data: {
        bestCards: [],
        totalPlays: 0,
        sound: true,
        vibrate: true,
    },

    onShow() {
        this.refresh();
    },

    refresh() {
        const best = store.getBest();
        const history = store.getHistory();
        const bestCards = levels.getLevels().map((l) => {
            const b = best[String(l.id)];
            const recent = store.recentByLevel(l.id, RECENT_N);
            const trend = recent.map((ms) => Math.round(ms / 1000));
            return {
                id: l.id,
                name: l.name,
                bestText: b ? format.formatDuration(b.bestMs) + ' 秒' : '暂无',
                grade: b && b.targetTime ? levels.gradeByRatio(b.bestMs / 1000 / b.targetTime) : '',
                plays: history.filter((e) => String(e.levelId) === String(l.id)).length,
                trend,
                trendMax: Math.max.apply(null, trend.length ? trend : [1]),
            };
        });
        const settings = store.getSettings();
        this.setData({
            bestCards,
            totalPlays: history.length,
            sound: !!settings.sound,
            vibrate: !!settings.vibrate,
        });
    },

    onSoundChange(e) {
        const next = store.updateSettings({ sound: e.detail.value });
        this.setData({ sound: !!next.sound });
    },

    onVibrateChange(e) {
        const next = store.updateSettings({ vibrate: e.detail.value });
        this.setData({ vibrate: !!next.vibrate });
    },

    goHome() {
        wx.reLaunch({ url: '/pages/index/index' });
    },

    clearData() {
        wx.showModal({
            title: '清空训练数据',
            content: '将清空全部最佳成绩与训练记录，且无法恢复。确定吗？',
            confirmColor: '#e24b4a',
            success: (res) => {
                if (res.confirm) {
                    try {
                        wx.removeStorageSync('sudoku_best_v1');
                        wx.removeStorageSync('sudoku_history_v1');
                    } catch (e) {
                        // 忽略
                    }
                    this.refresh();
                    wx.showToast({ title: '已清空', icon: 'success' });
                }
            },
        });
    },
});
