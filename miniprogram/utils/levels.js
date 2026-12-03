// 关卡配置：按碎片块数命名（第一关 25 块 …），推荐目标用时基于舒尔特方格参考标准
'use strict';

// 评级：按目标时间达成率
// ratio = 用时 / 目标时间
// ratio ≤ 0.6 → S；≤ 0.8 → A；≤ 1 → B；> 1 → C（未达标）
function gradeByRatio(ratio) {
    if (ratio <= 0.6) return 'S';
    if (ratio <= 0.8) return 'A';
    if (ratio <= 1) return 'B';
    return 'C';
}

// 计分：基础分 = 目标时间 - 实际用时（秒），减错误×5，下限 0
// durationSec：实际用时（秒，可含小数）
function computeScore(params) {
    const base = params.targetTime - params.durationSec;
    const penalty = params.errors * 5;
    return Math.max(0, Math.round(base - penalty));
}

// 推荐目标用时（科学依据）
// 舒尔特方格研究（Schulte, 1971 及后续应用）：5x5=25 格成年人均值 25~35s，优秀 <20s；
// 视觉搜索时间随目标数 N 近似线性增长（约 0.8~1.2s/目标），不规则碎片布局额外增加
// 视觉扫描成本（较规则网格 +30%~50%）；难度反馈（原色/数字消失）再增加记忆负荷：
// keep +30%、vanish +60%。取「均值上界」作为「达标」目标（B 级），S 级即优秀水平。
function recommendedTime(blockCount, feedback) {
    const basePerTarget = 1.1; // 秒/目标（线性搜索模型）
    let t = blockCount * basePerTarget + 8; // +8s 起步扫描缓冲
    if (feedback === 'keep') t *= 1.3;
    if (feedback === 'vanish') t *= 1.6;
    // 取 5 的倍数，向上
    return Math.ceil(t / 5) * 5;
}

// 关卡模板：blockCount 决定名称与推荐时间；feedback 决定难度反馈
// 关卡数量由「屏幕尺寸评估」动态生成（getLevelsForScreen），模板覆盖常见档位
const LEVEL_TEMPLATES = [
    { count: 16, feedback: 'dim' },     // 入门：5x5 以下，点对变暗
    { count: 25, feedback: 'dim' },
    { count: 36, feedback: 'dim' },
    { count: 49, feedback: 'keep' },    // 7x7 起保持原色（记忆负荷）
    { count: 64, feedback: 'keep' },
    { count: 81, feedback: 'vanish' },  // 高阶：数字消失
    { count: 100, feedback: 'vanish' },
    { count: 121, feedback: 'vanish' },
];

// 屏幕评估：按屏幕宽估算可用棋盘直径（86vw 画布 × 95% 圆），推荐关卡数量
// 可点击性约束：最小碎片特征尺寸 ≥ 28px（触控目标 44px 指南的碎片内切下限，兼顾数字 17px 可读）
// 均匀 Voronoi 下碎片特征尺寸 ≈ D/sqrt(N) → N_max ≈ (D/28)^2 × 0.75（面积覆盖系数）
function screenLevels(screenPx) {
    const D = Math.max(250, screenPx * 0.86 * 0.95); // 棋盘直径估算，小屏下限保护
    const nMax = Math.floor((D / 28) * (D / 28) * 0.75);
    // 从模板挑选：count ≤ nMax 的全部；至少 3 关（16/25/36 保底）
    const usable = LEVEL_TEMPLATES.filter((t) => t.count <= nMax);
    if (usable.length < 3) {
        return LEVEL_TEMPLATES.slice(0, 3).map(buildLevel);
    }
    return usable.map(buildLevel);
}

let cachedLevels = null;
let cachedKey = '';

function buildLevel(t, index) {
    const time = recommendedTime(t.count, t.feedback);
    return {
        id: index + 1,
        key: 'lv' + t.count,
        name: '第' + toCN(index + 1) + '关 ' + t.count + ' 块',
        blockCount: t.count,
        feedback: t.feedback,
        defaultTime: time,   // 科学推荐目标用时（自动带出，可调）
        recommendedTime: time,
        minTime: 10,
        maxTime: 600,
        desc: feedbackDesc(t.feedback),
    };
}

function toCN(n) {
    const chars = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    if (n <= 10) return chars[n - 1];
    if (n < 20) return '十' + chars[n - 11];
    if (n < 100) return chars[Math.floor(n / 10) - 1] + '十' + (n % 10 === 0 ? '' : chars[n % 10 - 1]);
    return String(n);
}

function feedbackDesc(f) {
    if (f === 'dim') return '点对碎片变暗';
    if (f === 'keep') return '点击保持原色';
    return '数字消失';
}

// 对外：初始化（应用启动或进入游戏页时按屏幕调用一次）
function initLevels(screenPx) {
    const key = String(screenPx);
    if (cachedKey === key && cachedLevels) return cachedLevels;
    cachedLevels = screenLevels(screenPx);
    cachedKey = key;
    return cachedLevels;
}

function getLevels() {
    if (!cachedLevels) initLevels(375); // 兜底
    return cachedLevels;
}

function getLevelById(id) {
    return getLevels().find((l) => l.id === Number(id)) || getLevels()[0];
}

module.exports = {
    getLevels,
    getLevelById,
    initLevels,
    gradeByRatio,
    computeScore,
    recommendedTime,
};
