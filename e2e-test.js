// E2E 验证：选关版（首页开始卡片 → 游戏页顶栏选关 → 默认第一关 16 块自动完成）
'use strict';

const automator = require('miniprogram-automator');

(async () => {
    const killer = setTimeout(() => { console.error('TIMEOUT: 全局 150s'); process.exit(2); }, 150000);
    const mp = await automator.connect({ wsEndpoint: 'ws://127.0.0.1:9420' });

    try {
        // 1. 首页：开始卡片（无关卡列表）
        const page = await mp.reLaunch('/pages/index/index');
        await new Promise((r) => setTimeout(r, 800));
        const startCard = await page.$('.start-card');
        const levelCards = await page.$$('.level-card');
        const startText = startCard ? await startCard.text() : '';
        console.log('[1] 首页开始卡片:', startText ? 'PASS(' + startText.trim().slice(0, 16) + ')' : 'FAIL',
            '| 关卡列表已移除:', levelCards.length === 0 ? 'PASS' : 'FAIL');

        // 2. 进入游戏页（默认第一关 16 块；tap 后取最新页面引用）
        await startCard.tap();
        await new Promise((r) => setTimeout(r, 1000));
        const gamePage = await mp.currentPage();
        console.log('[2] 进入页面:', gamePage.path, gamePage.path === 'pages/game/game' ? 'PASS' : 'FAIL');

        // 3. 顶栏选关按钮文案
        const levelTag = await gamePage.$('.level-tag');
        const tagText = levelTag ? await levelTag.text() : '';
        console.log('[3] 顶栏选关按钮:', tagText.trim(), /第一关.*16\s*块/.test(tagText) ? 'PASS' : 'FAIL');

        // 4. 等倒计时开局（testAuto 需通过 url 传——首页跳转没带,重定向带 testAuto 跑完成链路）
        let d = null;
        for (let i = 0; i < 15; i++) {
            await new Promise((r) => setTimeout(r, 400));
            d = await gamePage.data();
            if (d.phase === 'playing') break;
        }
        console.log('[4] 开局 phase:', d.phase, '方块数:', d.numCells.length, d.numCells.length === 16 ? 'PASS' : 'FAIL');

        // 5. 用 testAuto 页面跑完成链路
        const gpAuto = await mp.redirectTo('/pages/game/game?level=1&testAuto=1');
        let resultPage = null;
        for (let i = 0; i < 60; i++) {
            await new Promise((r) => setTimeout(r, 500));
            const cur = await mp.currentPage();
            if (cur.path === 'pages/result/result') { resultPage = cur; break; }
        }
        console.log('[5] 自动完成跳结果页:', resultPage ? 'PASS' : 'FAIL');
        if (resultPage) {
            const rd = await resultPage.data();
            console.log('[6] 结果: ' + rd.durationText + 's grade=' + rd.grade + ' level=' + rd.levelName);
        }

        // 7. 选关弹窗：进游戏页，点顶栏按钮开弹窗，切换第二关
        const gp2 = await mp.redirectTo('/pages/game/game?level=1');
        await new Promise((r) => setTimeout(r, 800));
        const tag2 = await gp2.$('.level-tag');
        await tag2.tap();
        await new Promise((r) => setTimeout(r, 500));
        const d2 = await gp2.data();
        console.log('[7] 选关弹窗打开:', d2.showLevelModal ? 'PASS' : 'FAIL',
            '| 选项数:', (d2.levelOptions || []).length);
        const opt = await gp2.$$('.level-option');
        if (opt.length >= 2) {
            await opt[1].tap();
            await new Promise((r) => setTimeout(r, 1500));
            const cur = await mp.currentPage();
            const d3 = await cur.data();
            console.log('[8] 切换第二关:', d3.level ? d3.level.name : '无', /第二关.*25\s*块/.test(d3.level ? d3.level.name : '') ? 'PASS' : 'FAIL',
                '| 推荐用时:', d3.level ? d3.level.recommendedTime + 's' : '无');
        } else {
            console.log('[8] 选项不足,跳过');
        }

        console.log('\n=== E2E 完成 ===');
        clearTimeout(killer);
    } catch (e) {
        console.error('E2E FAIL:', e.message);
        process.exitCode = 1;
    } finally {
        await mp.disconnect();
        process.exit(0);
    }
})();
