// 音效管理：预生成 WAV 资产 + 开关控制
'use strict';

const store = require('./store.js');

let audioCtx = null;

function initAudio() {
    audioCtx = {
        correct: createAudio('/audio/correct.wav'),
        correct2: createAudio('/audio/correct2.wav'),
        wrong: createAudio('/audio/wrong.wav'),
        win: createAudio('/audio/win.wav'),
    };
}

function createAudio(path) {
    const a = wx.createInnerAudioContext();
    a.src = path;
    a.volume = 0.6;
    return a;
}

function ensureInit() {
    if (!audioCtx) initAudio();
}

function isSoundOn() {
    const s = store.getSettings();
    return !!s.sound;
}

function play(name) {
    ensureInit();
    if (!isSoundOn() || !audioCtx[name]) return;
    try {
        const a = audioCtx[name];
        a.stop();
        a.play();
    } catch (e) {
        // 静默失败
    }
}

function vibrate() {
    const s = store.getSettings();
    if (!s.vibrate) return;
    try {
        wx.vibrateShort({ type: 'medium' });
    } catch (e) {
        // 忽略
    }
}

module.exports = {
    play,
    vibrate,
};
