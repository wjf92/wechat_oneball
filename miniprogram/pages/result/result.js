// 结果页：成绩 / 评级 / 新纪录盖章 / 分享海报（深色主题）
'use strict';

const levels = require('../../utils/levels.js');
const format = require('../../utils/format.js');
const store = require('../../utils/store.js');

Page({
    data: {
        levelName: '',
        levelId: 1,
        durationText: '',
        targetTime: 60,
        errors: 0,
        score: 0,
        grade: 'B',
        newRecord: false,
        passed: true,
        gradeComment: '',
        posterReady: false,
    },

    onLoad(query) {
        const level = levels.getLevelById(query.level);
        const durationMs = Number(query.duration) || 0;
        const targetTime = Number(query.target) || level.defaultTime;
        const errors = Number(query.errors) || 0;
        const score = Number(query.score) || 0;
        const grade = query.grade || 'C';
        const newRecord = query.newRecord === '1';
        const passed = durationMs / 1000 <= targetTime;
        this.setData({
            levelId: level.id,
            levelName: level.name,
            durationText: String(Math.floor(durationMs / 1000)),
            targetTime,
            errors,
            score,
            grade,
            newRecord,
            passed,
            gradeComment: commentOf(grade, newRecord, passed),
        });
    },

    playAgain() {
        wx.redirectTo({
            url: '/pages/game/game?level=' + this.data.levelId,
        });
    },

    changeLevel() {
        wx.navigateBack({
            fail: () => wx.reLaunch({ url: '/pages/index/index' }),
        });
    },

    goHome() {
        wx.reLaunch({ url: '/pages/index/index' });
    },

    // ---------- 分享海报 ----------

    makePoster() {
        if (this.data.posterReady) {
            this.previewPoster();
            return;
        }
        const query = wx.createSelectorQuery();
        query.select('#poster').fields({ node: true, size: true }).exec((res) => {
            if (!res || !res[0] || !res[0].node) {
                wx.showToast({ title: '海报初始化失败', icon: 'none' });
                return;
            }
            const canvas = res[0].node;
            const width = res[0].width;
            const height = res[0].height;
            const dpr = (wx.getWindowInfo ? wx.getWindowInfo() : { pixelRatio: 2 }).pixelRatio;
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            const ctx = canvas.getContext('2d');
            ctx.scale(dpr, dpr);
            this.drawPoster(ctx, canvas, width, height, dpr);
        });
    },

    drawPoster(ctx, canvas, width, height, dpr) {
        const d = this.data;
        ctx.fillStyle = '#131628';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('碎格拼脑 · ' + d.levelName, width / 2, 46);
        ctx.fillStyle = '#f2b705';
        ctx.font = 'bold 64px sans-serif';
        ctx.fillText(d.durationText + 's', width / 2, 150);
        ctx.beginPath();
        ctx.arc(width / 2, 210, 36, 0, Math.PI * 2);
        ctx.fillStyle = '#e24b4a';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 40px sans-serif';
        ctx.fillText(d.grade, width / 2, 224);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '16px sans-serif';
        ctx.fillText('目标 ' + d.targetTime + 's · 点错 ' + d.errors + ' · 得分 ' + d.score, width / 2, 290);
        if (d.newRecord) {
            ctx.fillStyle = '#3ec46d';
            ctx.font = 'bold 20px sans-serif';
            ctx.fillText('★ 新纪录 ★', width / 2, 330);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '14px sans-serif';
        ctx.fillText('微信搜索「碎格拼脑」一起挑战', width / 2, height - 30);
        ctx.beginPath();
        ctx.arc(width / 2, height - 90, 34, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 2;
        ctx.stroke();

        this.posterCanvas = canvas;
        this.setData({ posterReady: true });
        this.previewPoster();
    },

    previewPoster() {
        if (!this.posterCanvas) return;
        wx.canvasToTempFilePath({
            canvas: this.posterCanvas,
            success: (res) => {
                this.posterPath = res.tempFilePath;
                wx.previewImage({ urls: [res.tempFilePath] });
            },
            fail: () => {
                wx.showToast({ title: '海报生成失败', icon: 'none' });
            },
        });
    },

    savePoster() {
        if (!this.posterPath) {
            this.makePoster();
            return;
        }
        wx.saveImageToPhotosAlbum({
            filePath: this.posterPath,
            success: () => wx.showToast({ title: '已保存到相册', icon: 'success' }),
            fail: () => wx.showToast({ title: '保存取消', icon: 'none' }),
        });
    },

    onShareAppMessage() {
        const d = this.data;
        return {
            title: '我在「碎格拼脑」' + d.levelName + '用了 ' + d.durationText + ' 秒，来挑战我！',
            path: '/pages/index/index',
        };
    },
});

function commentOf(grade, isNewRecord, passed) {
    if (isNewRecord) return '新纪录诞生！继续保持每天的专注训练';
    if (grade === 'S') return '神速！专注力拉满';
    if (grade === 'A') return '非常棒，离 S 级只差一点';
    if (grade === 'B') return '达标！多练几次还能更快';
    if (!passed) return '这次没达标，换一局目标时间再试试';
    return '继续加油';
}
