// 应用入口：按屏幕尺寸初始化关卡列表（全局一次）
'use strict';

const levels = require('./utils/levels.js');

App({
    onLaunch() {
        // 屏幕宽（逻辑像素）→ 评估该设备可用关卡数
        let screenPx = 375;
        try {
            const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
            screenPx = info.screenWidth || 375;
        } catch (e) {
            // 兜底默认
        }
        levels.initLevels(screenPx);
        this.globalData.screenPx = screenPx;
    },

    globalData: {
        appName: '碎格拼脑',
        screenPx: 375,
    },
});
