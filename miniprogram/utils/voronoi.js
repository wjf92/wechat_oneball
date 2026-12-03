// Voronoi 不规则碎片拼圆算法
// 管线: sunflower 撒点 → 2 轮圆内 Lloyd 松弛 → Voronoi 半平面裁剪 → 圆弧多边形 clip
'use strict';

function clipHalf(poly, a, b, c) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
        const p = poly[i];
        const q = poly[(i + 1) % poly.length];
        const fp = a * p.x + b * p.y + c;
        const fq = a * q.x + b * q.y + c;
        if (fp <= 0) out.push(p);
        if ((fp <= 0 && fq > 0) || (fp > 0 && fq <= 0)) {
            const t = fp / (fp - fq);
            out.push({ x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) });
        }
    }
    return out;
}

function clipPolyCW(subject, clip) {
    let out = subject;
    for (let i = 0; i < clip.length; i++) {
        const p1 = clip[i];
        const p2 = clip[(i + 1) % clip.length];
        const a = p1.y - p2.y;
        const b = p2.x - p1.x;
        const c = -((p1.y - p2.y) * p1.x + (p2.x - p1.x) * p1.y);
        out = clipHalf(out, a, b, c);
        if (!out.length) break;
    }
    return out;
}

function voronoiCells(seeds, bounds) {
    return seeds.map((s, i) => {
        let cell = bounds;
        for (let j = 0; j < seeds.length; j++) {
            if (i === j) continue;
            const t = seeds[j];
            const a = t.x - s.x;
            const b = t.y - s.y;
            const c = -((t.x * t.x + t.y * t.y) - (s.x * s.x + s.y * s.y)) / 2;
            cell = clipHalf(cell, a, b, c);
            if (cell.length < 3) break;
        }
        return cell;
    });
}

function polygonArea(poly) {
    let s = 0;
    for (let i = 0; i < poly.length; i++) {
        const p = poly[i];
        const q = poly[(i + 1) % poly.length];
        s += p.x * q.y - q.x * p.y;
    }
    return Math.abs(s) / 2;
}

function polygonCentroid(poly) {
    let sx = 0, sy = 0, sa = 0;
    for (let i = 0; i < poly.length; i++) {
        const p = poly[i];
        const q = poly[(i + 1) % poly.length];
        const cr = p.x * q.y - q.x * p.y;
        sx += (p.x + q.x) * cr;
        sy += (p.y + q.y) * cr;
        sa += cr;
    }
    if (Math.abs(sa) < 1e-9) return { x: poly[0].x, y: poly[0].y };
    return { x: sx / (3 * sa), y: sy / (3 * sa) };
}

function sunflowerSeeds(count, R) {
    const GA = Math.PI * (3 - Math.sqrt(5));
    const rot = Math.random() * Math.PI * 2;
    const pts = [];
    for (let i = 0; i < count; i++) {
        const rr = R * Math.sqrt((i + 0.5) / count);
        const a = i * GA + rot;
        pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
    }
    return pts;
}

/**
 * 生成 count 块不规则碎片，无缝拼合成半径 R 的圆（坐标以圆心为原点）
 * @returns {Array<Array<{x,y}>>} 多边形顶点数组
 */
function buildCirclePieces(count, R) {
    const circle = [];
    for (let i = 0; i < 96; i++) {
        const a = -(Math.PI * 2 * i) / 96;
        circle.push({ x: Math.cos(a) * R, y: Math.sin(a) * R });
    }
    const bound = 1.4 * R;
    const bounds = [
        { x: -bound, y: bound }, { x: bound, y: bound },
        { x: bound, y: -bound }, { x: -bound, y: -bound },
    ];
    const cellsInCircle = (seeds) => voronoiCells(seeds, bounds).map((c) => clipPolyCW(c, circle));
    let seeds = sunflowerSeeds(count, R);
    // 2 轮圆内 Lloyd 松弛（面积均衡，max/min ≤ 1.7）
    for (let k = 0; k < 2; k++) {
        seeds = cellsInCircle(seeds).map((cell, i) => (cell.length >= 3 ? polygonCentroid(cell) : seeds[i]));
    }
    return cellsInCircle(seeds);
}

// 射线法：点是否在多边形内（命中检测）
function pointInPolygon(poly, x, y) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x, yi = poly[i].y;
        const xj = poly[j].x, yj = poly[j].y;
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi) / (yj - yi)) + xi) {
            inside = !inside;
        }
    }
    return inside;
}

module.exports = {
    buildCirclePieces,
    polygonArea,
    polygonCentroid,
    pointInPolygon,
};
