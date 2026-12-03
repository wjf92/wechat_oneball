// 首页：直接开始（无关卡列表，选关在游戏页顶栏）
'use strict';

const levels = require('../../utils/levels.js');
const store = require('../../utils/store.js');
const format = require('../../utils/format.js');

Page({
    data: {
        firstLevel: null,
        totalLevels: 0,
        bestText: '',
        bestGrade: '',
    },

    onShow() {
        const all = levels.getLevels();
        const best = store.getBest();
        const b = best['1']; // 首关最佳
        this.setData({
            firstLevel: all[0],
            totalLevels: all.length,
            bestText: b ? format.formatDuration(b.bestMs) + ' 秒' : '',
            bestGrade: b ? gradeOf(b) : '',
        });
    },

    startGame() {
        wx.navigateTo({
            url: '/pages/game/game?level=1',
        });
    },

    goStats() {
        wx.navigateTo({
            url: '/pages/stats/stats',
        });
    },
});

function gradeOf(b) {
    if (!b || !b.bestMs || !b.targetTime) return '';
    return levels.gradeByRatio(b.bestMs / 1000 / b.targetTime);
}
