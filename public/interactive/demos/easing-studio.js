const PRESETS = {
  linear:        { name: "linear",       pts: [0.00, 0.00, 1.00, 1.00], css: "linear" },
  ease:          { name: "ease",         pts: [0.25, 0.10, 0.25, 1.00], css: "ease" },
  "ease-in":     { name: "ease-in",      pts: [0.42, 0.00, 1.00, 1.00], css: "ease-in" },
  "ease-out":    { name: "ease-out",     pts: [0.00, 0.00, 0.58, 1.00], css: "ease-out" },
  "ease-in-out": { name: "ease-in-out",  pts: [0.42, 0.00, 0.58, 1.00], css: "ease-in-out" },
  apple:         { name: "类 iOS 抽屉",  pts: [0.32, 0.72, 0.00, 1.00], css: "cubic-bezier(0.32, 0.72, 0, 1)" },
  "map-final":   { name: "easeOutCubic", pts: [0.22, 0.61, 0.36, 1.00], css: "cubic-bezier(0.22, 0.61, 0.36, 1)" },
  spring:        { name: "弹性过冲",     pts: [0.34, 1.35, 0.64, 1.00], css: "cubic-bezier(0.34, 1.35, 0.64, 1)" },
};

const SPRING_PRESETS = {
  ios:    { name: "iOS 临界阻尼", stiffness: 300, damping: 32, mass: 1.0 },
  snappy: { name: "灵动微弹",     stiffness: 380, damping: 24, mass: 1.0 },
  heavy:  { name: "厚重阻尼",     stiffness: 180, damping: 26, mass: 1.4 },
  bouncy: { name: "果冻弹跳",     stiffness: 420, damping: 14, mass: 1.0 },
};

const MICRO_PROPS = {
  pulse: "scale + opacity",
  toggle: "translateX + background",
  like: "scale + ring",
  press: "scale(0.91 → 1)",
};

const SCENE_NAMES = {
  drawer: "侧边抽屉",
  sheet: "底部面板",
  modal: "弹窗",
  page: "页面切换",
};

const escapeText = (value = "") =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function parseEasingSpec(spec, fallbackKey = "ease-out") {
  const raw = String(spec || "").trim();
  if (raw && PRESETS[raw]) {
    const p = PRESETS[raw];
    return { presetKey: raw, label: p.name, css: p.css, pts: [...p.pts] };
  }
  if (raw.toLowerCase() === "easeoutcubic") {
    const p = PRESETS["map-final"];
    return { presetKey: "map-final", label: p.name, css: p.css, pts: [...p.pts] };
  }
  const parts = raw.split(",").map((n) => Number(n.trim()));
  if (parts.length === 4 && parts.every((n) => !Number.isNaN(n))) {
    const [x1, y1, x2, y2] = [
      Math.max(0, Math.min(1, parts[0])),
      Math.max(-0.3, Math.min(1.45, parts[1])),
      Math.max(0, Math.min(1, parts[2])),
      Math.max(-0.3, Math.min(1.45, parts[3])),
    ];
    const formatted = `cubic-bezier(${+x1.toFixed(2)}, ${+y1.toFixed(2)}, ${+x2.toFixed(2)}, ${+y2.toFixed(2)})`;
    return { presetKey: "custom", label: formatted, css: formatted, pts: [x1, y1, x2, y2] };
  }
  const fb = PRESETS[fallbackKey];
  return { presetKey: fallbackKey, label: fb.name, css: fb.css, pts: [...fb.pts] };
}

let mapRoadUid = 0;

const BOX = { x0: 36, y0: 168, w: 174, h: 140 };
const toSvg = (nx, ny) => [BOX.x0 + nx * BOX.w, BOX.y0 - ny * BOX.h];
const cubic = (t, p1, p2) => 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3;

function solveY(xTarget, x1, y1, x2, y2) {
  if (xTarget <= 0) return 0;
  if (xTarget >= 1) return 1;
  let lo = 0, hi = 1, t = xTarget;
  for (let i = 0; i < 14; i++) {
    const x = cubic(t, x1, x2);
    if (Math.abs(x - xTarget) < 1e-4) break;
    if (x < xTarget) lo = t; else hi = t;
    t = (lo + hi) / 2;
  }
  return cubic(t, y1, y2);
}

function simulateSpringCurve(k, c, m) {
  const dt = 0.004;
  let x = 0, v = 0, maxX = 1, settledAt = 0.5, quiet = 0;
  const samples = [{ t: 0, x: 0 }];
  for (let t = dt; t <= 2.4; t += dt) {
    const a = (-k * (x - 1) - c * v) / m;
    v += a * dt;
    x += v * dt;
    if (x > maxX) maxX = x;
    samples.push({ t, x });
    if (Math.abs(1 - x) < 0.002 && Math.abs(v) < 0.01) {
      if (++quiet === 12) { settledAt = t; break; }
    } else quiet = 0;
  }
  if (quiet < 12) settledAt = 2.4;
  return { samples, settledMs: Math.round(settledAt * 1000), overshoot: Math.max(0, maxX - 1), zeta: c / (2 * Math.sqrt(k * m)) };
}

function templateHtml(defaultPreset, defaultDuration) {
  return `<div class="es-studio">
    <div class="es-header">
      <div class="es-title" lang="en">Easing &amp; Motion Studio</div>
      <div class="es-header-actions">
        <div class="es-seg-group" role="group" aria-label="动效模型">
          <button type="button" class="es-seg-btn" data-model="bezier" aria-pressed="true">贝塞尔</button>
          <button type="button" class="es-seg-btn" data-model="spring" aria-pressed="false">物理弹簧</button>
        </div>
        <button type="button" class="es-btn" data-role="theme-toggle" aria-label="切换浅色或深色主题">
          <svg data-role="icon-sun" class="es-hidden" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>
          <svg data-role="icon-moon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
          <span data-role="theme-label">深色模式</span>
        </button>
        <label class="es-btn" style="user-select:none;">
          <input type="checkbox" data-role="reduced-motion" style="accent-color:var(--es-primary);margin:0;">
          <span>减弱动态</span>
        </label>
        <button type="button" class="es-btn" data-role="reset">重置</button>
        <button type="button" class="es-btn es-btn-primary" data-role="play" title="Space">重播</button>
      </div>
    </div>

    <div class="es-card es-param-rows">
      <div class="es-param-row">
        <div class="es-param-group">
          <span class="es-term">缓动<small lang="en">Easing</small></span>
          <div class="es-presets" data-role="bezier-presets" role="group" aria-label="缓动预设">
            <button type="button" class="es-pill" data-preset="linear" aria-pressed="${defaultPreset === "linear"}">linear</button>
            <button type="button" class="es-pill" data-preset="ease" aria-pressed="${defaultPreset === "ease"}">ease</button>
            <button type="button" class="es-pill" data-preset="ease-in" aria-pressed="${defaultPreset === "ease-in"}">ease-in</button>
            <button type="button" class="es-pill" data-preset="ease-out" aria-pressed="${defaultPreset === "ease-out"}">ease-out</button>
            <button type="button" class="es-pill" data-preset="ease-in-out" aria-pressed="${defaultPreset === "ease-in-out"}">ease-in-out</button>
            <span class="es-divider" aria-hidden="true"></span>
            <button type="button" class="es-pill" data-preset="apple" aria-pressed="${defaultPreset === "apple"}">类 iOS 抽屉</button>
            <button type="button" class="es-pill" data-preset="map-final" aria-pressed="${defaultPreset === "map-final"}">easeOutCubic</button>
            <button type="button" class="es-pill" data-preset="spring" aria-pressed="${defaultPreset === "spring"}">弹性过冲</button>
          </div>
          <div class="es-presets es-hidden" data-role="spring-presets" role="group" aria-label="弹簧预设">
            <button type="button" class="es-pill" data-sp="ios" aria-pressed="true">iOS 临界阻尼</button>
            <button type="button" class="es-pill" data-sp="snappy" aria-pressed="false">灵动微弹</button>
            <button type="button" class="es-pill" data-sp="heavy" aria-pressed="false">厚重阻尼</button>
            <button type="button" class="es-pill" data-sp="bouncy" aria-pressed="false">果冻弹跳</button>
          </div>
        </div>
      </div>

      <div class="es-param-row">
        <div class="es-param-group">
          <div class="es-param-group" data-role="duration-wrap">
            <span class="es-term">时长<small lang="en">Duration</small></span>
            <input type="range" data-role="dur-range" min="120" max="1000" step="20" value="${defaultDuration}" aria-label="时长滑块">
            <span class="es-num-wrap">
              <input type="number" class="es-num-input" data-role="dur-input" min="60" max="2000" step="20" value="${defaultDuration}" aria-label="时长（毫秒）">
              <span class="es-muted" style="margin-left:2px;">ms</span>
            </span>
          </div>
          <div class="es-seg-group" role="group" aria-label="慢放倍率">
            <span class="es-muted" style="padding:0 6px;font-size:12px;">慢放</span>
            <button type="button" class="es-seg-btn" data-speed="1" aria-pressed="true">1×</button>
            <button type="button" class="es-seg-btn" data-speed="1.5" aria-pressed="false">1.5×</button>
            <button type="button" class="es-seg-btn" data-speed="2" aria-pressed="false">2×</button>
            <button type="button" class="es-seg-btn" data-speed="3" aria-pressed="false">3×</button>
          </div>
        </div>

        <div class="es-param-group">
          <span class="es-term">变化方式<small lang="en">Property</small></span>
          <div class="es-param-group" data-role="property-wrap">
            <div class="es-seg-group" data-role="property-group" role="group" aria-label="位移方式">
              <button type="button" class="es-seg-btn" data-prop="slide" aria-pressed="true">实体 100%</button>
              <button type="button" class="es-seg-btn" data-prop="short" aria-pressed="false">短距位移</button>
              <button type="button" class="es-seg-btn" data-prop="scale" aria-pressed="false">缩放浮现</button>
              <button type="button" class="es-seg-btn" data-prop="none" aria-pressed="false">无位移</button>
            </div>
            <span class="es-num-wrap es-hidden" data-role="short-dist-wrap">
              <input type="number" class="es-num-input" data-role="short-dist-input" min="4" max="120" step="4" value="16" aria-label="短距位移像素" style="width:36px;">
              <span class="es-muted" style="margin-left:2px;">px</span>
            </span>
            <button type="button" class="es-pill" data-role="prop-fade" aria-pressed="false">+ opacity</button>
          </div>
          <span class="es-num-wrap es-muted es-hidden" data-role="micro-prop-badge">scale + opacity</span>
        </div>
      </div>
    </div>

    <div class="es-grid-main">
      <div class="es-card es-curve-col">
        <div class="es-section-head">
          <div class="es-section-title" data-role="curve-heading">缓动曲线<small lang="en">Easing</small></div>
          <span class="es-mono es-muted" data-role="curve-formula" style="font-size:12px;">ease-out</span>
        </div>

        <div class="es-curve-box">
          <svg data-role="curve-svg" viewBox="0 0 234 198" style="width:100%;max-width:280px;display:block;margin:0 auto;overflow:visible;user-select:none;">
            <rect x="36" y="6" width="174" height="22" rx="3" fill="var(--es-secondary)" fill-opacity="0.55" />
            <text x="206" y="21" text-anchor="end" font-size="12" fill="var(--es-muted)">过冲区</text>
            <rect x="36" y="28" width="174" height="140" rx="4" fill="none" stroke="var(--es-border)" stroke-width="1" />
            <line x1="36" y1="98" x2="210" y2="98" stroke="var(--es-border)" stroke-dasharray="3 3" stroke-width="1" />
            <line x1="123" y1="28" x2="123" y2="168" stroke="var(--es-border)" stroke-dasharray="3 3" stroke-width="1" />
            <line x1="36" y1="168" x2="210" y2="28" stroke="var(--es-muted)" stroke-opacity="0.32" stroke-dasharray="4 4" stroke-width="1" />
            <line data-role="line-p1" x1="36" y1="168" x2="36" y2="168" stroke="var(--es-primary)" stroke-opacity="0.48" stroke-width="1.6" />
            <line data-role="line-p2" x1="210" y1="28" x2="137" y2="28" stroke="var(--es-accent-b)" stroke-opacity="0.62" stroke-width="1.6" />
            <path data-role="curve-path" d="M 36 168 C 36 168, 137 28, 210 28" fill="none" stroke="var(--es-primary)" stroke-width="2.6" stroke-linecap="round" />
            <circle data-role="curve-dot" cx="36" cy="168" r="4.8" fill="var(--es-primary)" opacity="0" />
            <circle cx="36" cy="168" r="3.2" fill="var(--es-muted)" />
            <circle cx="210" cy="28" r="3.2" fill="var(--es-muted)" />
            <circle data-role="handle-p1" class="es-handle" cx="36" cy="168" r="7.5" fill="var(--es-card)" stroke="var(--es-primary)" stroke-width="2.5" />
            <circle data-role="handle-p2" class="es-handle" cx="137" cy="28" r="7.5" fill="var(--es-card)" stroke="var(--es-accent-b)" stroke-width="2.5" />
            <text data-role="label-p1" x="47" y="164" font-size="12" font-weight="600" fill="var(--es-primary)" pointer-events="none">P1 起步</text>
            <text data-role="label-p2" x="148" y="42" font-size="12" font-weight="600" fill="var(--es-accent-b)" pointer-events="none">P2 刹车</text>
            <text x="29" y="32" text-anchor="end" font-size="12" fill="var(--es-muted)">1.0</text>
            <text x="29" y="102" text-anchor="end" font-size="12" fill="var(--es-muted)">0.5</text>
            <text x="29" y="172" text-anchor="end" font-size="12" fill="var(--es-muted)">0</text>
            <text x="36" y="187" text-anchor="middle" font-size="12" fill="var(--es-muted)">0</text>
            <text x="123" y="187" text-anchor="middle" font-size="12" fill="var(--es-muted)">0.5</text>
            <text x="210" y="187" text-anchor="middle" font-size="12" fill="var(--es-muted)">1.0</text>
          </svg>
        </div>

        <div class="es-coords-row" data-role="bezier-coords">
          <div class="es-coord-pill">
            <i style="background:var(--es-primary)"></i>
            <span class="es-muted" style="flex:none;">P1</span>
            <input type="number" data-pt="0" min="0" max="1" step="0.01" aria-label="P1 x1">
            <span class="es-muted">,</span>
            <input type="number" data-pt="1" min="-0.3" max="1.45" step="0.01" aria-label="P1 y1">
          </div>
          <div class="es-coord-pill">
            <i style="background:var(--es-accent-b)"></i>
            <span class="es-muted" style="flex:none;">P2</span>
            <input type="number" data-pt="2" min="0" max="1" step="0.01" aria-label="P2 x2">
            <span class="es-muted">,</span>
            <input type="number" data-pt="3" min="-0.3" max="1.45" step="0.01" aria-label="P2 y2">
          </div>
        </div>

        <div class="es-spring-controls es-hidden" data-role="spring-controls">
          <div class="es-spring-param"><span class="es-muted">刚度 k</span><input type="range" data-sp-r="stiffness" min="60" max="700" step="10" value="300" aria-label="刚度滑块"><input type="number" data-sp-n="stiffness" min="40" max="1000" step="10" value="300" aria-label="刚度数值"></div>
          <div class="es-spring-param"><span class="es-muted">阻尼 c</span><input type="range" data-sp-r="damping" min="6" max="60" step="1" value="32" aria-label="阻尼滑块"><input type="number" data-sp-n="damping" min="4" max="100" step="1" value="32" aria-label="阻尼数值"></div>
          <div class="es-spring-param"><span class="es-muted">质量 m</span><input type="range" data-sp-r="mass" min="0.4" max="3" step="0.1" value="1" aria-label="质量滑块"><input type="number" data-sp-n="mass" min="0.2" max="5" step="0.1" value="1" aria-label="质量数值"></div>
        </div>

        <div class="es-live-code">
          <code data-role="live-css">transition: transform ${defaultDuration}ms ease-out;</code>
          <button type="button" class="es-live-copy" data-role="copy-css">复制</button>
        </div>

        <div class="es-metrics">
          <div class="es-metric"><span data-role="m1-label">前 25% 进度</span><strong data-role="m1-val">43%</strong></div>
          <div class="es-metric"><span data-role="m2-label">峰值速度</span><strong data-role="m2-val">1.7×</strong></div>
          <div class="es-metric"><span data-role="m3-label">过冲回弹</span><strong data-role="m3-val">无</strong></div>
        </div>
      </div>

      <div class="es-card es-stage-col">
        <div class="es-stage-bar">
          <div class="es-seg-group" role="group" aria-label="交互形态大类">
            <button type="button" class="es-seg-btn" data-cat="transition" aria-pressed="true">界面过渡 Transitions</button>
            <button type="button" class="es-seg-btn" data-cat="micro" aria-pressed="false">微交互 Micro-interactions</button>
          </div>
          <div style="display:inline-flex;align-items:center;gap:8px;">
            <button type="button" class="es-btn es-hidden" data-role="interrupt" style="min-height:28px;padding:0 10px;">中途折返</button>
            <span class="es-mono es-muted" data-role="dir-badge" style="font-size:12px;">入场 ${defaultDuration}ms</span>
          </div>
        </div>

        <div class="es-stage-bar">
          <div class="es-seg-group" data-role="transition-scenes" role="group" aria-label="界面过渡场景">
            <button type="button" class="es-seg-btn" data-scene="drawer" aria-pressed="true">侧边抽屉</button>
            <button type="button" class="es-seg-btn" data-scene="sheet" aria-pressed="false">底部面板</button>
            <button type="button" class="es-seg-btn" data-scene="modal" aria-pressed="false">弹窗</button>
            <button type="button" class="es-seg-btn" data-scene="page" aria-pressed="false">页面切换</button>
          </div>
          <div class="es-seg-group es-hidden" data-role="micro-scenes" role="group" aria-label="微交互场景">
            <button type="button" class="es-seg-btn" data-scene="pulse" aria-pressed="false">定位脉冲</button>
            <button type="button" class="es-seg-btn" data-scene="toggle" aria-pressed="false">开关拨动</button>
            <button type="button" class="es-seg-btn" data-scene="like" aria-pressed="false">点赞弹跳</button>
            <button type="button" class="es-seg-btn" data-scene="press" aria-pressed="false">按钮按压</button>
          </div>
          <div class="es-seg-group" data-role="dir-group" role="group" aria-label="方向">
            <button type="button" class="es-seg-btn" data-dir="enter" aria-pressed="true">入场</button>
            <button type="button" class="es-seg-btn" data-dir="exit" aria-pressed="false">退场</button>
            <button type="button" class="es-seg-btn" data-dir="loop" aria-pressed="false">往返</button>
          </div>
        </div>

        <div class="es-stage" data-role="stage" title="点击舞台重播">
          ${renderMapBackdrop("380 85 1940 1055")}
          ${renderStageOverlaysHtml()}
        </div>
      </div>
    </div>
  </div>`;
}

function renderMapBackdrop(viewBox = "380 85 1940 1055") {
  const roadId = `es-map-road-${++mapRoadUid}`;
  return `<svg data-role="map-backdrop" viewBox="${viewBox}" preserveAspectRatio="xMidYMid slice" style="position:absolute;inset:0;width:100%;height:100%;" aria-hidden="true">
            <rect x="0" y="0" width="2450" height="1200" fill="var(--es-stage-land)" />
            <path d="M2047 0H2450V351H2047Z" fill="var(--es-stage-wood)" />
            <path d="M2047 350H2450V721H2047Z" fill="var(--es-stage-beach)" />
            <path d="M2047 720H2450V1200H2047Z" fill="var(--es-stage-sea)" />
            <path d="M0 265 63 350 110 440 80 490 90 565 151 550 183 558 151 582 115 630 120 693 123 762 147 820 195 865 211 865 294 926 348 963 485 1043 610 1049 735 1018 817 1000 922 953 1032 917 1134 896 1201 844 1270 814 1362 798 1430 822 1510 822 1594 795 1688 782 1791 765 1879 769 1913 739 2048 720 2048 1150 0 1150Z" fill="var(--es-stage-sea)" />
            <path d="M48 36 153 18 245 0 322 15 388 0 505 17 598 15 648-9 751-9 902 0 979 0 1075 0 1162 0 1238 0 1334 12 1420 22 1500 50 1593 15 1710 8 1820 15 1940 6 2048 4 2048 351 1985 385 1960 451 1970 510 1965 546 1910 574 1855 602 1810 637 1742 662 1655 664 1590 716 1420 718 1395 676 1330 665 1254 678 1220 720 1170 747 1130 743 1110 709 1050 715 990 740 940 763 879 778 819 812 743 842 673 870 597 892 535 924 485 933 411 911 350 880 282 859 228 830 186 799 148 742 124 680 123 624 142 616 209 571 270 611 314 649 350 641 314 606 318 562 342 584 388 583 418 552 469 530 504 531 532 552 513 602 491 643 423 657 379 658 350 680 280 650 180 590 90 565 80 490 110 440 63 350 0 265 0 112Z" fill="var(--es-stage-land)" />
            <path d="M222 2 264 9 300 0 344 5 382 0 425 11 467 0 510 8 551 0 578 6 600 3Q530 35 494 88L492 129 474 171 473 192 470 286 463 353 451 386 424 405 361 406 317 327 298 264 283 236 278 222 328 212 360 183 367 147 349 110 327 85 305 76 295 65 258 55 240 38ZM905 0 942 9 979 0 1028 7 1075 0 1119 13 1162 0 1204 7 1238 0 1275 20 1310 9 1350 33 1332 73 1291 137 1185 196 1128 201 1097 206 1036 225 992 228 958 243 876 260 892 310 774 338 795 420 836 407 854 449 767 437 720 333 692 297 639 285 637 431 625 528 609 529 477 508 479 423 603 430 597 208 490 193 474 170 513 81 533 64 514 151 526 171 611 191 602 58 621 22 626 214 626 250 666 263 686 254 699 219 696 183 706 171 756 170 779 158 784 168 902 147ZM1304 0 2048 4 2048 349 1987 411 1957 476 1967 532 1894 571 1831 615 1760 648 1766 608 1784 568 1772 521 1811 477 1818 428 1772 395 1734 348 1687 337 1639 368 1597 378 1603 318 1540 310 1453 306 1523 276 1547 262 1569 249 1608 194 1641 128 1613 62 1593 15 1526 47 1291 140ZM202 590 270 580 325 601 402 669 468 683 553 650 576 751 545 770 574 839 565 909 512 928 446 893 432 916 384 890 308 846 259 790 221 739 183 693 187 660 181 610ZM647 635 654 610 700 607 735 613 723 638 739 649 747 701 722 717 698 720 658 731 656 712ZM987 677 1045 651 1064 658 1070 704 1057 714 1026 725 1032 738 972 753 969 741 1005 725ZM1510 635 1521 641 1523 659 1549 663 1553 653 1558 647 1560 658 1572 660 1579 694 1547 711 1532 717 1527 696 1504 693 1510 662 1492 659 1494 641ZM622 528 672 586 731 577ZM1066 650 1107 635 1136 655 1138 677 1123 686 1102 694 1090 679 1079 681ZM490 193 597 208 490 193 479 280 478 423 479 423 477 501 432 494 400 464 378 424 392 413 393 413 422 412 423 412 425 411 454 393 455 391 456 390 468 359 469 358 476 294 479 177ZM1910 574 1880 585 1878 582 1894 571 1924 555ZM599 57 541 65 563 47 632-1 608 41ZM1412 670 1440 664 1447 698 1420 706ZM1455 674 1457 684 1469 688 1478 685 1478 673 1465 668ZM1458 636 1472 631 1489 643 1492 655 1481 663 1468 665 1454 655ZM1418 589 1404 596 1399 615 1393 637 1424 654 1442 652 1454 637 1441 613 1428 601 1430 592ZM1211 573 1247 553 1287 564 1290 576 1280 576 1276 596 1265 604 1256 600 1214 603ZM1217 648 1203 673 1210 689 1236 687 1260 657 1258 646ZM999 412 1012 417 1009 434 1030 447 1029 435 1060 427 1045 405 1014 389 1000 396ZM981 474 1006 446 1015 467 1011 481 1006 493 984 497ZM631 633 658 606 657 573 628 571 610 598 608 622ZM607 740 632 735 620 646 595 647ZM747 701 776 778 838 748 827 698 835 674 806 660 775 671 754 617 739 650ZM845 676 839 698 852 715 842 740 860 759 867 744 877 753 896 747 907 763 924 757 943 762 953 750 947 730 908 716 885 686 865 688ZM943 672 962 667 967 687 968 697 967 705 959 713 955 688 947 689ZM968 665 973 682 983 683 989 672 985 661ZM979 695 997 716 984 731 971 730 956 724 955 717 961 711 972 700ZM1366 580 1381 593 1388 600 1383 622 1369 627 1354 626ZM1648 365 1652 386 1669 396 1700 402 1721 388 1728 358 1720 345 1704 341 1672 357ZM1583 397 1604 408 1629 407 1637 389 1630 371 1606 378 1596 382ZM1400 337 1426 336 1445 335 1456 352 1445 376 1403 372ZM1302 411 1343 422 1351 402 1357 403 1368 395 1378 397 1384 388 1369 378 1375 370 1333 353 1318 386ZM1301 423 1316 426 1309 465 1296 465ZM1295 468 1306 471 1302 504 1291 504ZM1241 407 1263 411 1255 459 1239 456 1227 457 1225 451 1236 434Z" fill="var(--es-stage-wood)" fill-rule="evenodd" />
            <path d="M1386 104 1465 75 1593 15 1641 128 1612 188 1569 250 1513 281 1443 310 1374 287 1369 226 1353 190 1305 213 1284 178 1329 128Z" fill="var(--es-stage-farm)" />
            <path d="M534 66 602 57 611 191 524 171 514 151ZM490 193 597 208 603 430 478 423 479 280Z" fill="var(--es-stage-salt)" />
            <path d="M648-9 751-9 780 160Q774 165 751 172L657 169Q620 166 619 132L620 29Q621 6 648-9ZM751-9 904 0 904 62 766 74ZM766 75 904 63 901 147 780 168ZM634 162 695 179 699 220 686 254 665 263 626 250 626 178ZM639 285 690 295 720 333 767 437 638 425ZM638 425 758 436 751 506 731 578 620 526ZM706 171 696 183 699 218 695 179 659 169ZM625 153 626 155 627 157 629 158 631 160 632 161 634 162 626 178 626 214 625 153ZM110 440Q211 447 276 463L329 494 367 531 369 570 393 578 438 543 473 530 506 533 539 559 553 651 472 682 400 669 338 603 250 556 197 557 156 578 92 566 81 495Z" fill="var(--es-stage-pond)" />
            <path d="M183 558 235 552 336 603 205 590 183 626 184 685 248 776 312 849 364 878 423 913 444 896 499 921 535 924 597 892 673 870 743 842 819 812 879 778 940 763 995 747 1031 738 1050 715 1107 692 1136 678 1136 689 1150 694 1154 721 1190 718 1184 679 1203 673 1212 694 1236 687 1260 657 1258 646 1286 644 1324 635 1354 637 1359 630 1369 627 1401 641 1419 653 1412 670 1420 706 1445 698 1486 695 1504 698 1505 687 1526 695 1532 717 1578 694 1572 658 1597 660 1603 635 1651 662 1659 652 1670 654 1679 663 1722 679 1759 661 1796 623 1808 618 1807 613 1813 607 1832 596 1842 594 1846 581 1860 575 1874 576 1880 585 1910 574 1942 530 1945 510 1929 495 1952 469 1981 434 1973 423 2048 351 2048 720 1913 739 1879 769 1791 765 1688 782 1594 795 1510 822 1430 822 1362 798 1270 814 1201 844 1134 896 1032 917 922 953 817 1000 735 1018 610 1049 485 1043 348 963 294 926 211 865 195 865 147 820 123 762 120 693 115 630 151 582Z" fill="var(--es-stage-beach)" />
            <path d="M45 48 121 120 203 218 284 312 373 477 430 500M521 515 572 539 586 642 593 708 638 806M598 15Q509 57 485 150L474 300 454 393M938 301 974 414 986 461 1000 511M1227 279 1218 380 1205 461M1372 366 1374 401" fill="none" stroke="var(--es-stage-footpath)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.72" />
            <path d="M1179 200 1291 140 1351 42M430 500 395 468 361 406 305 305 38 38M361 406 392 407 422 406 451 387 463 357 470 294 473 173 511 83 568 35M632 550 594 631 580 667 587 738 633 884" fill="none" stroke="var(--es-stage-footpath)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
            <defs><path id="${roadId}" d="M999 412Q984 351 975 308 967 266 966 242 1016 231 1058 231 1112 207 1134 199L1178 198 1179 200 1232 277 1286 322 1389 370 1449 377 1486 359 1604 379 1672 357 1721 327 1752 132 1800 101 1849 87 1887 35M430 500 521 515 609 529 632 550 670 585 750 607 800 606 851 592 911 575 985 552 1052 534 1120 515 1197 507 1260 509 1325 521 1415 537 1515 551 1605 563 1715 580 1770 586"/></defs>
            <use href="#${roadId}" fill="none" stroke="var(--es-stage-road-edge)" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" opacity="0.85" />
            <use href="#${roadId}" fill="none" stroke="var(--es-stage-road)" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" />
            <g stroke="var(--es-stage-ink)" stroke-width="2.2" stroke-linejoin="round">
              <path d="M604 748 634 740 644 781 615 790ZM649 735 675 727 700 792 677 798 669 777 663 777ZM678 729 714 717 736 775 703 787 688 743 684 744ZM719 720 749 710 768 761 737 771ZM764 632 820 616 829 653 777 670ZM858 604 881 598 891 636 868 643ZM854 652 899 639 918 691 903 696 895 676 864 685ZM920 676 942 672 946 690 955 688 958 713 929 718ZM910 633 935 627 936 636 940 636 942 643 937 644 943 661 919 667 917 653 910 655 908 646 913 642ZM889 586 925 579 933 618 897 625ZM929 575 965 567 975 612 939 619ZM980 620 1020 610 1026 636 1029 650 1004 655 1006 668 995 671 991 657 987 634 982 636ZM969 568 1000 561 1012 608 981 614ZM1002 557 1033 550 1039 574 1007 582ZM1008 584 1040 577 1044 598 1013 605ZM1022 606 1044 601 1053 643 1031 648ZM1046 601 1070 596 1077 635 1054 641ZM1077 535 1114 529 1121 572 1084 579ZM1098 585 1127 579 1134 628 1107 635ZM1131 581 1170 575 1180 657 1189 717 1155 722ZM1171 573 1203 569 1211 609 1177 613ZM1169 520 1206 515 1211 565 1174 568ZM1212 511 1253 509 1256 550 1215 553ZM1293 514 1321 518 1313 565 1286 562ZM1326 570 1366 576 1356 617 1317 611 1319 608ZM1343 519 1380 524 1371 558 1361 557 1359 562 1334 557ZM1417 537 1436 542 1430 580 1409 577ZM1441 542 1475 548 1465 607 1430 599ZM1476 585 1517 591 1509 629 1467 623ZM1520 591 1549 597 1559 621 1550 662 1523 658 1523 646 1539 647 1542 630 1514 623ZM1555 557 1588 560 1582 603 1549 598ZM1622 571 1634 573 1630 600 1619 599ZM1644 572 1682 579 1666 644 1634 637ZM1686 579 1753 587 1744 636 1677 623ZM767 557 774 559 777 551 800 555 798 562 791 598 760 592ZM758 492 815 504 801 553 745 544ZM758 442 814 445 811 492 756 490ZM779 339 830 325 846 377 794 391ZM806 545 835 540 843 598 808 601 804 556ZM837 539 866 537 874 592 859 594 857 584 844 585 842 573ZM826 500 863 496 867 532 830 535ZM820 449 865 452 864 492 818 490ZM871 538 922 537 925 570 873 573ZM868 464 896 462 900 485 870 487ZM924 536 950 530 958 561 932 568ZM864 429 928 422 936 480 908 482 905 456 867 460ZM859 382 895 372 904 412 870 422ZM839 321 886 312 902 367 854 379ZM902 372 914 370 924 415 912 421ZM916 369 941 363 952 410 927 417ZM942 360 959 355 972 407 954 411ZM928 421 968 412 980 462 940 470ZM948 474 978 467 995 547 963 556ZM961 353 982 348 995 401 974 407ZM932 309 968 301 979 346 943 355ZM916 253 958 244 969 296 927 307ZM978 303 1014 292 1025 333 991 344ZM1005 346 1027 338 1035 379 1015 383ZM1021 469 1056 462 1062 477 1020 487 1025 485ZM1033 486 1062 480 1069 533 1039 537ZM1065 478 1107 473 1118 527 1075 535ZM1061 406 1097 401 1108 471 1069 476ZM1040 378 1077 370 1085 397 1048 404ZM1033 339 1045 336 1042 331 1069 324 1078 363 1039 372ZM1061 275 1092 266 1102 310 1072 316ZM1078 326 1113 319 1123 359 1085 368ZM1089 378 1140 371 1142 418 1102 421 1101 398 1091 400ZM1110 433 1148 427 1151 465 1115 468ZM1116 474 1154 470 1158 521 1122 524ZM1138 260 1167 253 1175 292 1147 299ZM1119 314 1146 307 1161 364 1129 367ZM1153 307 1179 300 1185 333 1193 330 1203 359 1166 369ZM1145 377 1207 371 1214 414 1180 417 1181 403 1161 405 1162 413 1146 415ZM1155 425 1170 423 1173 469 1159 472ZM1171 422 1189 421 1193 467 1174 468ZM1162 473 1198 470 1203 507 1165 513ZM1216 460 1256 465 1252 507 1209 507ZM1257 466 1294 471 1290 505 1255 505ZM1265 413 1302 416 1296 466 1257 462ZM1310 472 1348 480 1341 509 1304 503ZM1359 479 1388 484 1381 517 1370 513 1369 520 1351 516ZM1392 418 1453 427 1436 488 1386 477ZM1396 377 1459 384 1451 421 1393 413ZM1442 318 1457 309 1476 312 1494 342 1465 359ZM1461 427 1506 435 1499 465 1454 458ZM1451 463 1499 470 1494 497 1441 490 1442 477 1449 479ZM1425 494 1446 497 1439 536 1417 530ZM1450 498 1487 503 1483 529 1446 522ZM1446 524 1485 532 1484 546 1443 538ZM1492 503 1510 505 1506 531 1501 530 1499 543 1486 543ZM1509 439 1550 446 1535 505 1496 497ZM1541 312 1598 319 1588 369 1533 359ZM1548 376 1584 383 1573 444 1539 438ZM1553 444 1578 449 1570 495 1543 492ZM1544 498 1563 502 1555 551 1536 547ZM1566 501 1587 501 1579 553 1557 550ZM1589 502 1612 507 1601 556 1581 555ZM1612 506 1638 511 1626 561 1604 557ZM1728 358 1784 370 1777 406 1720 395ZM1713 403 1744 408 1739 437 1790 445 1784 465 1705 458ZM1747 409 1762 406 1799 411 1795 433 1786 439 1743 432Z" fill="var(--es-stage-bldg)" />
              <path d="M823 611 853 602 864 642 834 652ZM942 625 976 617 984 658 949 666ZM1038 546 1072 540 1080 585 1046 593ZM1214 603 1257 600 1259 643 1219 647ZM1593 561 1621 566 1615 608 1586 603ZM787 396 825 387 830 407 796 418ZM868 493 908 490 911 527 872 531ZM877 260 912 253 925 304 891 313ZM1031 436 1060 429 1065 454 1039 459ZM1093 232 1148 220 1156 254 1133 259 1141 299 1106 307ZM1191 420 1215 419 1219 454 1209 456 1210 464 1194 466ZM1318 419 1360 427 1352 478 1308 470ZM1467 385 1511 391 1503 431 1460 425ZM1513 502 1539 508 1533 546 1508 540Z" fill="var(--es-stage-bldg-toned)" />
              <path d="M562 765 596 764 595 806 565 808ZM1281 576 1298 580 1295 603 1278 599ZM1300 570 1318 571 1316 596 1299 595ZM1321 518 1333 520 1326 566 1314 564ZM1388 573 1408 576 1397 614 1386 613 1391 595 1384 593ZM911 490 938 488 941 525 914 527ZM988 497 1023 490 1036 539 1000 552ZM976 434 992 431 996 456 983 460ZM972 252 1003 248 1005 263 975 267ZM1017 293 1059 280 1071 322 1031 333ZM1011 247 1029 245 1031 257 1013 259ZM1275 345 1312 350 1305 386 1269 381ZM1351 405 1369 405 1369 420 1351 420ZM1377 432 1388 434 1382 475 1372 472ZM1580 407 1621 414 1614 444 1574 437ZM1613 461 1633 462 1628 497 1609 495ZM1647 393 1708 404 1699 454 1639 441ZM1640 456 1696 465 1689 513 1633 504ZM1639 522 1658 526 1650 566 1629 562ZM1661 528 1685 532 1678 571 1655 566ZM1718 527 1757 527 1757 570 1718 570Z" fill="var(--es-stage-bldg)" stroke-dasharray="7 5" />
              <path d="M1270 601 1293 603 1286 643 1261 641ZM1492 660 1508 663 1504 697 1486 694Z" fill="var(--es-stage-bldg-pub)" />
            </g>
            <g>
              <polygon data-role="b38-pulse" points="1483,547 1530,556 1526,590 1475,583" fill="none" stroke="var(--es-stage-hi-stroke)" stroke-width="7" stroke-linejoin="round" opacity="0" />
              <polygon points="1483,547 1530,556 1526,590 1475,583" fill="var(--es-stage-hi-fill)" stroke="var(--es-stage-hi-stroke)" stroke-width="4" stroke-linejoin="round" />
              <text x="1504" y="578" text-anchor="middle" font-size="24" font-weight="700" fill="var(--es-stage-ink)">38</text>
            </g>
          </svg>`;
}

function renderStageOverlaysHtml() {
  return `<div class="es-ink-frame" data-role="ink-frame" aria-hidden="true"></div>

          <div class="es-scrim es-hidden" data-role="scrim"></div>
          <div class="es-rm-badge es-hidden" data-role="rm-badge">减弱动态</div>

          <div class="es-drawer" data-role="drawer">
            <span class="es-grip" aria-hidden="true"></span>
            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                <strong style="font-size:16px;letter-spacing:-0.02em;">38号建筑</strong>
                <span class="es-stage-tag">已访谈</span>
              </div>
              <div class="es-stage-card"><strong>张三户</strong><div style="color:var(--es-stage-drawer-muted);margin-top:2px;">张三 · 李四</div></div>
            </div>
            <div class="es-stage-cta">记一条笔记</div>
          </div>

          <div class="es-sheet es-hidden" data-role="sheet">
            <div style="width:36px;height:3px;border-radius:99px;background:var(--es-stage-drawer-line);margin:0 auto 10px;"></div>
            <div style="font-size:12px;font-weight:600;margin-bottom:8px;">风格与图层</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div class="es-stage-card" style="border-color:var(--es-stage-accent);font-weight:600;">绘本水墨</div>
              <div class="es-stage-card" style="color:var(--es-stage-drawer-muted);">矢量测绘</div>
            </div>
          </div>

          <div class="es-modal es-hidden" data-role="modal">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <strong style="font-size:14px;">确认归档记录</strong>
              <span class="es-muted" style="font-size:12px;">38号</span>
            </div>
            <div class="es-stage-card" style="margin-bottom:12px;color:var(--es-stage-drawer-muted);">保存后同步更新至当前图谱索引。</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div class="es-stage-card" style="text-align:center;padding:7px;">取消</div>
              <div class="es-stage-cta" style="padding:7px;">确认</div>
            </div>
          </div>

          <div class="es-hidden" data-role="page-wrap" style="position:absolute;inset:0;">
            <div class="es-page-base" data-role="page-base">
              <div style="display:flex;justify-content:space-between;align-items:center;"><strong style="font-size:15px;">建筑列表</strong><span class="es-stage-tag">137</span></div>
              <div class="es-stage-card" style="display:flex;justify-content:space-between;"><span>37号建筑</span><span class="es-muted">›</span></div>
              <div class="es-stage-card" style="display:flex;justify-content:space-between;border-color:var(--es-stage-accent);"><strong>38号建筑</strong><span style="color:var(--es-stage-accent);">›</span></div>
              <div class="es-stage-card" style="display:flex;justify-content:space-between;"><span>39号建筑</span><span class="es-muted">›</span></div>
            </div>
            <div class="es-page-next" data-role="page-next">
              <div style="display:flex;align-items:center;gap:8px;"><span style="color:var(--es-stage-accent);font-size:13px;">‹ 返回</span><strong style="font-size:15px;">38号详情页</strong></div>
              <div class="es-stage-card"><strong>张三户</strong><div style="color:var(--es-stage-drawer-muted);margin-top:2px;">张三 · 李四</div></div>
              <div class="es-stage-card" style="color:var(--es-stage-drawer-muted);">田野笔记 · 2 条记录</div>
            </div>
          </div>

          <div class="es-micro-center es-hidden" data-role="toggle-wrap">
            <div class="es-toggle" data-role="toggle-track"><div class="es-toggle-knob" data-role="toggle-knob"></div></div>
          </div>

          <div class="es-micro-center es-hidden" data-role="like-wrap">
            <div class="es-like-wrap">
              <div class="es-like-ring" data-role="like-ring"></div>
              <div class="es-like-btn" data-role="like-btn">
                <svg data-role="like-heart" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--es-stage-drawer-fg)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                </svg>
              </div>
            </div>
          </div>

          <div class="es-micro-center es-hidden" data-role="press-wrap">
            <div class="es-press-btn" data-role="press-btn">保存记录</div>
          </div>

          <div class="es-progress"><i data-role="stage-progress"></i></div>`;
}

const PRESET_OPTIONS = [
  ["linear", "linear"],
  ["ease", "ease"],
  ["ease-in", "ease-in"],
  ["ease-out", "ease-out"],
  ["ease-in-out", "ease-in-out"],
  ["apple", "类 iOS 抽屉"],
  ["map-final", "easeOutCubic"],
  ["spring", "弹性过冲"],
  ["custom", "自定义曲线"],
];

function compareStageCardHtml(side, cfg, scene, dir, accentCss) {
  const sceneName = SCENE_NAMES[scene] || "侧边抽屉";
  const viewBox = "380 85 1940 1055";
  const easingOptions = PRESET_OPTIONS
    .map(([key, name]) => `<option value="${key}"${cfg.easing.presetKey === key ? " selected" : ""}>${name}</option>`)
    .join("");
  const isCustom = cfg.easing.presetKey === "custom";
  return `<div class="es-card es-stage-col" data-cmp-side="${side}">
    <div class="es-stage-bar">
      <span class="es-compare-model"><i style="background:${accentCss}"></i><span>${escapeText(cfg.label)}</span></span>
      <span class="es-mono es-muted" data-cmp-badge="${side}" style="font-size:12px;">入场 ${cfg.duration}ms</span>
    </div>
    <div class="es-stage-bar">
      <div class="es-seg-group" aria-label="交互场景">
        <span class="es-seg-btn es-compare-tag" aria-pressed="true">${escapeText(sceneName)}</span>
      </div>
      <div class="es-seg-group" role="group" aria-label="方向">
        <button type="button" class="es-seg-btn" data-cmp-dir="enter" aria-pressed="${dir === "enter"}">入场</button>
        <button type="button" class="es-seg-btn" data-cmp-dir="exit" aria-pressed="${dir === "exit"}">退场</button>
        <button type="button" class="es-seg-btn" data-cmp-dir="loop" aria-pressed="${dir === "loop"}">往返</button>
      </div>
    </div>
    <div class="es-stage" data-cmp-stage="${side}" title="点击舞台同步重播">
      ${renderMapBackdrop(viewBox)}
      ${renderStageOverlaysHtml()}
    </div>
    <div class="es-cmp-controls" data-cmp-controls="${side}">
      <div class="es-cmp-row">
        <label class="es-cmp-field">
          <span class="es-cmp-label">缓动</span>
          <select class="es-cmp-select" data-cmp-easing="${side}" aria-label="${escapeText(cfg.label)} 缓动曲线">${easingOptions}</select>
        </label>
        <div class="es-cmp-field">
          <span class="es-cmp-label">时长</span>
          <input type="range" data-cmp-dur-range="${side}" min="120" max="1000" step="20" value="${Math.max(120, Math.min(1000, cfg.duration))}" aria-label="${escapeText(cfg.label)} 时长滑块">
          <span class="es-num-wrap">
            <input type="number" class="es-num-input" data-cmp-dur-input="${side}" min="60" max="2000" step="20" value="${cfg.duration}" aria-label="${escapeText(cfg.label)} 时长（毫秒）">
            <span class="es-muted" style="margin-left:2px;">ms</span>
          </span>
        </div>
      </div>
      <div class="es-cmp-bezier${isCustom ? "" : " es-hidden"}" data-cmp-bezier="${side}">
        <div class="es-coord-pill">
          <i style="background:${accentCss}"></i>
          <span class="es-muted" style="flex:none;">P1</span>
          <input type="number" data-cmp-pt="${side}:0" min="0" max="1" step="0.01" value="${cfg.easing.pts[0].toFixed(2)}" aria-label="${escapeText(cfg.label)} P1 x1">
          <span class="es-muted">,</span>
          <input type="number" data-cmp-pt="${side}:1" min="-0.3" max="1.45" step="0.01" value="${cfg.easing.pts[1].toFixed(2)}" aria-label="${escapeText(cfg.label)} P1 y1">
        </div>
        <div class="es-coord-pill">
          <i style="background:var(--es-muted)"></i>
          <span class="es-muted" style="flex:none;">P2</span>
          <input type="number" data-cmp-pt="${side}:2" min="0" max="1" step="0.01" value="${cfg.easing.pts[2].toFixed(2)}" aria-label="${escapeText(cfg.label)} P2 x2">
          <span class="es-muted">,</span>
          <input type="number" data-cmp-pt="${side}:3" min="-0.3" max="1.45" step="0.01" value="${cfg.easing.pts[3].toFixed(2)}" aria-label="${escapeText(cfg.label)} P2 y2">
        </div>
      </div>
      <div class="es-cmp-row">
        <span class="es-cmp-label">位移</span>
        <div class="es-seg-group" role="group" aria-label="${escapeText(cfg.label)} 位移方式">
          <button type="button" class="es-seg-btn" data-cmp-prop="${side}:slide" aria-pressed="${cfg.prop === "slide"}">实体 100%</button>
          <button type="button" class="es-seg-btn" data-cmp-prop="${side}:short" aria-pressed="${cfg.prop === "short"}">短距位移</button>
          <button type="button" class="es-seg-btn" data-cmp-prop="${side}:scale" aria-pressed="${cfg.prop === "scale"}">缩放浮现</button>
          <button type="button" class="es-seg-btn" data-cmp-prop="${side}:none" aria-pressed="${cfg.prop === "none"}">无位移</button>
        </div>
        <span class="es-num-wrap${cfg.prop === "short" ? "" : " es-hidden"}" data-cmp-dist-wrap="${side}">
          <input type="number" class="es-num-input" data-cmp-dist-input="${side}" min="4" max="120" step="4" value="${cfg.dist}" aria-label="${escapeText(cfg.label)} 短距位移像素" style="width:36px;">
          <span class="es-muted" style="margin-left:2px;">px</span>
        </span>
        <button type="button" class="es-pill" data-cmp-fade="${side}" aria-pressed="${cfg.fade}">+ opacity</button>
      </div>
    </div>
  </div>`;
}

function compareTemplateHtml(scene, dir, left, right) {
  return `<div class="es-compare">
    <div class="es-compare-stages">
      ${compareStageCardHtml("left", left, scene, dir, "var(--es-primary)")}
      ${compareStageCardHtml("right", right, scene, dir, "var(--es-accent-b)")}
    </div>
    <div class="es-card">
      <div class="es-section-head">
        <div class="es-section-title">双曲线同台赛跑</div>
        <div style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:8px;">
          <div class="es-seg-group" role="group" aria-label="慢放倍率">
            <span class="es-muted" style="padding:0 6px;font-size:12px;">慢放</span>
            <button type="button" class="es-seg-btn" data-cmp-speed="1" aria-pressed="true">1×</button>
            <button type="button" class="es-seg-btn" data-cmp-speed="1.5" aria-pressed="false">1.5×</button>
            <button type="button" class="es-seg-btn" data-cmp-speed="2" aria-pressed="false">2×</button>
          </div>
          <button type="button" class="es-btn" data-cmp-reset style="min-height:28px;padding:0 11px;">重置</button>
          <button type="button" class="es-btn es-btn-primary" data-cmp-play style="min-height:28px;padding:0 11px;">重播</button>
        </div>
      </div>
      <div class="es-race-list">
        <div>
          <div class="es-race-head">
            <span class="es-race-label"><i style="background:var(--es-primary)"></i><span data-cmp-race-label="left">${escapeText(left.label)} · ${escapeText(left.easing.label)} · ${left.duration}ms</span></span>
            <span class="es-mono es-muted" data-cmp-pct="left">0%</span>
          </div>
          <div class="es-race-rail"><div class="es-race-mid"></div><div class="es-race-inner" data-cmp-track="left"><div class="es-race-dot" data-cmp-dot="left" style="background:var(--es-primary);color:var(--es-primary-fg);">${escapeText(left.label)}</div></div></div>
        </div>
        <div>
          <div class="es-race-head">
            <span class="es-race-label"><i style="background:var(--es-accent-b)"></i><span data-cmp-race-label="right">${escapeText(right.label)} · ${escapeText(right.easing.label)} · ${right.duration}ms</span></span>
            <span class="es-mono es-muted" data-cmp-pct="right">0%</span>
          </div>
          <div class="es-race-rail"><div class="es-race-mid"></div><div class="es-race-inner" data-cmp-track="right"><div class="es-race-dot" data-cmp-dot="right" style="background:var(--es-accent-b);color:var(--es-accent-b-fg);">${escapeText(right.label)}</div></div></div>
        </div>
      </div>
    </div>
  </div>`;
}

function mountCompare(demo, signal) {
  const scene = SCENE_NAMES[demo.dataset.scene] ? demo.dataset.scene : "drawer";
  const defaultDir = ["enter", "exit", "loop"].includes(demo.dataset.dir) ? demo.dataset.dir : "enter";
  let direction = defaultDir;
  let speedFactor = 1;

  const readSideConfig = (prefix, fallbackLabel, fallbackEasing, fallbackDur) => ({
    label: (demo.dataset[`${prefix}Label`] || fallbackLabel).trim(),
    easing: parseEasingSpec(demo.dataset[`${prefix}Easing`], fallbackEasing),
    duration: Math.max(60, Math.min(2000, Number(demo.dataset[`${prefix}Duration`]) || fallbackDur)),
    prop: ["slide", "short", "scale", "none"].includes(demo.dataset[`${prefix}Prop`]) ? demo.dataset[`${prefix}Prop`] : "slide",
    dist: Math.max(4, Math.min(120, Number(demo.dataset[`${prefix}Dist`]) || 16)),
    fade: demo.dataset[`${prefix}Fade`] === "true",
  });

  const cloneCfg = (c) => ({ ...c, easing: { ...c.easing, pts: [...c.easing.pts] } });
  const initLeft = readSideConfig("left", "GPT", "ease-out", 240);
  const initRight = readSideConfig("right", "Gemini", "map-final", 480);
  const configs = { left: cloneCfg(initLeft), right: cloneCfg(initRight) };

  demo.innerHTML = compareTemplateHtml(scene, direction, configs.left, configs.right);

  const stageHandle = (side) => {
    const root = demo.querySelector(`[data-cmp-side="${side}"]`);
    const q = (role) => root.querySelector(`[data-role="${role}"]`);
    const drawerEl = q("drawer");
    const sheetEl = q("sheet");
    const modalEl = q("modal");
    const scrimEl = q("scrim");
    const pageWrapEl = q("page-wrap");
    const pageBaseEl = q("page-base");
    const pageNextEl = q("page-next");
    const progressEl = q("stage-progress");
    const badgeEl = demo.querySelector(`[data-cmp-badge="${side}"]`);
    const raceLabelEl = demo.querySelector(`[data-cmp-race-label="${side}"]`);
    const trackEl = demo.querySelector(`[data-cmp-track="${side}"]`);
    const dotEl = demo.querySelector(`[data-cmp-dot="${side}"]`);
    const pctEl = demo.querySelector(`[data-cmp-pct="${side}"]`);
    const easingSel = demo.querySelector(`[data-cmp-easing="${side}"]`);
    const bezierWrap = demo.querySelector(`[data-cmp-bezier="${side}"]`);
    const ptEls = [0, 1, 2, 3].map((idx) => demo.querySelector(`[data-cmp-pt="${side}:${idx}"]`));
    const durRangeEl = demo.querySelector(`[data-cmp-dur-range="${side}"]`);
    const durInputEl = demo.querySelector(`[data-cmp-dur-input="${side}"]`);
    const distWrapEl = demo.querySelector(`[data-cmp-dist-wrap="${side}"]`);
    const distInputEl = demo.querySelector(`[data-cmp-dist-input="${side}"]`);
    const fadeBtnEl = demo.querySelector(`[data-cmp-fade="${side}"]`);

    const showMap = scene === "drawer" || scene === "sheet" || scene === "modal";
    q("map-backdrop").classList.toggle("es-hidden", !showMap);
    q("ink-frame").classList.toggle("es-hidden", !showMap);
    scrimEl.classList.toggle("es-hidden", scene !== "modal");
    drawerEl.classList.toggle("es-hidden", scene !== "drawer");
    sheetEl.classList.toggle("es-hidden", scene !== "sheet");
    modalEl.classList.toggle("es-hidden", scene !== "modal");
    pageWrapEl.classList.toggle("es-hidden", scene !== "page");

    const syncControls = () => {
      const cfg = configs[side];
      easingSel.value = cfg.easing.presetKey;
      bezierWrap.classList.toggle("es-hidden", cfg.easing.presetKey !== "custom");
      ptEls.forEach((el, idx) => {
        if (document.activeElement !== el) el.value = cfg.easing.pts[idx].toFixed(2);
      });
      durRangeEl.value = String(Math.max(120, Math.min(1000, cfg.duration)));
      if (document.activeElement !== durInputEl) durInputEl.value = String(cfg.duration);
      root.querySelectorAll(`[data-cmp-prop^="${side}:"]`).forEach((b) => {
        b.setAttribute("aria-pressed", String(b.dataset.cmpProp === `${side}:${cfg.prop}`));
      });
      distWrapEl.classList.toggle("es-hidden", cfg.prop !== "short");
      if (document.activeElement !== distInputEl) distInputEl.value = String(cfg.dist);
      fadeBtnEl.setAttribute("aria-pressed", String(cfg.fade));
      raceLabelEl.textContent = `${cfg.label} · ${cfg.easing.label} · ${cfg.duration}ms`;
    };

    const applyPos = (p, rm) => {
      const cfg = configs[side];
      const cl = Math.max(0, Math.min(1, p));
      progressEl.style.width = `${cl * 100}%`;
      const alpha = rm || cfg.fade ? String(cl) : "1";

      if (scene === "drawer") {
        const slideSpan = drawerEl.offsetWidth ? drawerEl.offsetWidth + 10 : 186;
        if (rm || cfg.prop === "none") drawerEl.style.transform = "translateX(0)";
        else if (cfg.prop === "slide") drawerEl.style.transform = `translateX(${(1 - p) * slideSpan}px)`;
        else if (cfg.prop === "short") drawerEl.style.transform = `translateX(${(1 - p) * cfg.dist}px)`;
        else drawerEl.style.transform = `scale(${0.92 + p * 0.08})`;
        drawerEl.style.opacity = alpha;
      } else if (scene === "sheet") {
        if (rm || cfg.prop === "none") sheetEl.style.transform = "translate(-50%, 0)";
        else if (cfg.prop === "slide") sheetEl.style.transform = `translate(-50%, ${(1 - p) * 165}px)`;
        else if (cfg.prop === "short") sheetEl.style.transform = `translate(-50%, ${(1 - p) * cfg.dist}px)`;
        else sheetEl.style.transform = `translate(-50%, 0) scale(${0.92 + p * 0.08})`;
        sheetEl.style.opacity = alpha;
      } else if (scene === "modal") {
        scrimEl.style.opacity = String(cl);
        if (rm || cfg.prop === "none") modalEl.style.transform = "translate(-50%, -50%)";
        else if (cfg.prop === "slide") modalEl.style.transform = `translate(-50%, calc(-50% + ${(1 - p) * 165}px))`;
        else if (cfg.prop === "short") modalEl.style.transform = `translate(-50%, calc(-50% + ${(1 - p) * cfg.dist}px))`;
        else modalEl.style.transform = `translate(-50%, -50%) scale(${0.86 + p * 0.14})`;
        modalEl.style.opacity = alpha;
      } else if (scene === "page") {
        if (rm || cfg.prop === "none") { pageNextEl.style.transform = "translateX(0)"; pageBaseEl.style.transform = "translateX(0)"; }
        else if (cfg.prop === "slide") { pageNextEl.style.transform = `translateX(${(1 - p) * 100}%)`; pageBaseEl.style.transform = `translateX(${-p * 24}%)`; }
        else if (cfg.prop === "short") { pageNextEl.style.transform = `translateX(${(1 - p) * cfg.dist}px)`; pageBaseEl.style.transform = "translateX(0)"; }
        else { pageNextEl.style.transform = `scale(${0.94 + p * 0.06})`; pageBaseEl.style.transform = "translateX(0)"; }
        pageNextEl.style.opacity = alpha;
      }
    };

    const applyRace = (prog) => {
      const span = Math.max(0, trackEl.clientWidth - (dotEl.offsetWidth || 38));
      dotEl.style.transform = `translateX(${prog * span}px)`;
      pctEl.textContent = `${Math.round(prog * 100)}%`;
    };

    return { badgeEl, syncControls, applyPos, applyRace };
  };

  const handles = { left: stageHandle("left"), right: stageHandle("right") };
  const mqReduced = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  let animId = null;
  let loopTimer = null;
  let inViewport = true;
  let lastExitState = false;

  const stopAll = () => {
    if (animId) cancelAnimationFrame(animId);
    if (loopTimer) clearTimeout(loopTimer);
    animId = null;
    loopTimer = null;
  };

  const playPhase = (isExit) => {
    stopAll();
    lastExitState = isExit;
    const rm = Boolean(mqReduced?.matches);
    const left = configs.left;
    const right = configs.right;
    const effA = rm ? Math.min(160, left.duration) : left.duration;
    const effB = rm ? Math.min(160, right.duration) : right.duration;
    const durA = effA * speedFactor;
    const durB = effB * speedFactor;
    const phaseLabel = isExit ? "退场" : "入场";
    const speedSuffix = speedFactor > 1 ? ` (×${speedFactor})` : "";
    handles.left.badgeEl.textContent = `${phaseLabel} ${effA}ms${speedSuffix}`;
    handles.right.badgeEl.textContent = `${phaseLabel} ${effB}ms${speedSuffix}`;

    const [ax1, ay1, ax2, ay2] = left.easing.pts;
    const [bx1, by1, bx2, by2] = right.easing.pts;
    const start = performance.now();

    const tick = (now) => {
      if (signal.aborted) return;
      const elapsed = now - start;
      const tA = Math.min(1, elapsed / durA);
      const tB = Math.min(1, elapsed / durB);
      const pA = rm ? tA : solveY(tA, ax1, ay1, ax2, ay2);
      const pB = rm ? tB : solveY(tB, bx1, by1, bx2, by2);

      handles.left.applyPos(isExit ? 1 - pA : pA, rm);
      handles.right.applyPos(isExit ? 1 - pB : pB, rm);
      handles.left.applyRace(pA);
      handles.right.applyRace(pB);

      if (tA < 1 || tB < 1) {
        animId = requestAnimationFrame(tick);
      } else {
        animId = null;
        if (direction === "loop" && inViewport && !document.hidden) {
          loopTimer = setTimeout(() => playPhase(!isExit), 650);
        }
      }
    };
    animId = requestAnimationFrame(tick);
  };

  const play = () => playPhase(direction === "exit");

  demo.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (btn) {
      if (btn.dataset.cmpDir) {
        direction = btn.dataset.cmpDir;
        demo.querySelectorAll("[data-cmp-dir]").forEach((b) => {
          b.setAttribute("aria-pressed", String(b.dataset.cmpDir === direction));
        });
        play();
      } else if (btn.dataset.cmpSpeed) {
        speedFactor = Number(btn.dataset.cmpSpeed);
        demo.querySelectorAll("[data-cmp-speed]").forEach((b) => {
          b.setAttribute("aria-pressed", String(b === btn));
        });
        play();
      } else if (btn.dataset.cmpProp) {
        const [side, prop] = btn.dataset.cmpProp.split(":");
        if (configs[side]) {
          configs[side].prop = prop;
          handles[side].syncControls();
          play();
        }
      } else if (btn.dataset.cmpFade) {
        const side = btn.dataset.cmpFade;
        if (configs[side]) {
          configs[side].fade = !configs[side].fade;
          handles[side].syncControls();
          play();
        }
      } else if (btn.hasAttribute("data-cmp-reset")) {
        configs.left = cloneCfg(initLeft);
        configs.right = cloneCfg(initRight);
        direction = defaultDir;
        speedFactor = 1;
        demo.querySelectorAll("[data-cmp-dir]").forEach((b) => {
          b.setAttribute("aria-pressed", String(b.dataset.cmpDir === direction));
        });
        demo.querySelectorAll("[data-cmp-speed]").forEach((b) => {
          b.setAttribute("aria-pressed", String(b.dataset.cmpSpeed === "1"));
        });
        handles.left.syncControls();
        handles.right.syncControls();
        play();
      } else if (btn.hasAttribute("data-cmp-play")) {
        play();
      }
      return;
    }
    if (e.target.closest("[data-cmp-stage]")) {
      play();
    }
  }, { signal });

  for (const side of ["left", "right"]) {
    const easingSel = demo.querySelector(`[data-cmp-easing="${side}"]`);
    const durRange = demo.querySelector(`[data-cmp-dur-range="${side}"]`);
    const durInput = demo.querySelector(`[data-cmp-dur-input="${side}"]`);
    const distInput = demo.querySelector(`[data-cmp-dist-input="${side}"]`);

    easingSel.addEventListener("change", () => {
      const key = easingSel.value;
      if (key === "custom") {
        const [x1, y1, x2, y2] = configs[side].easing.pts;
        configs[side].easing = {
          presetKey: "custom",
          label: `cubic-bezier(${+x1.toFixed(2)}, ${+y1.toFixed(2)}, ${+x2.toFixed(2)}, ${+y2.toFixed(2)})`,
          css: `cubic-bezier(${+x1.toFixed(2)}, ${+y1.toFixed(2)}, ${+x2.toFixed(2)}, ${+y2.toFixed(2)})`,
          pts: [x1, y1, x2, y2],
        };
      } else if (PRESETS[key]) {
        const p = PRESETS[key];
        configs[side].easing = { presetKey: key, label: p.name, css: p.css, pts: [...p.pts] };
      }
      handles[side].syncControls();
      play();
    }, { signal });

    for (let idx = 0; idx < 4; idx += 1) {
      const ptEl = demo.querySelector(`[data-cmp-pt="${side}:${idx}"]`);
      const isX = idx === 0 || idx === 2;
      const min = isX ? 0 : -0.3;
      const max = isX ? 1 : 1.45;
      const commitPt = (replay) => {
        const v = Number(ptEl.value);
        if (ptEl.value === "" || Number.isNaN(v)) {
          if (replay) ptEl.value = configs[side].easing.pts[idx].toFixed(2);
          return;
        }
        configs[side].easing.pts[idx] = Math.max(min, Math.min(max, v));
        const [x1, y1, x2, y2] = configs[side].easing.pts;
        const fmt = `cubic-bezier(${+x1.toFixed(2)}, ${+y1.toFixed(2)}, ${+x2.toFixed(2)}, ${+y2.toFixed(2)})`;
        configs[side].easing.presetKey = "custom";
        configs[side].easing.label = fmt;
        configs[side].easing.css = fmt;
        if (replay) ptEl.value = configs[side].easing.pts[idx].toFixed(2);
        handles[side].syncControls();
        if (replay) play();
      };
      ptEl.addEventListener("input", () => commitPt(false), { signal });
      ptEl.addEventListener("change", () => commitPt(true), { signal });
    }

    durRange.addEventListener("input", () => {
      configs[side].duration = Number(durRange.value);
      handles[side].syncControls();
    }, { signal });
    durRange.addEventListener("change", play, { signal });

    durInput.addEventListener("input", () => {
      const v = Number(durInput.value);
      if (!Number.isNaN(v) && v >= 40 && v <= 5000) {
        configs[side].duration = Math.round(v);
        handles[side].syncControls();
      }
    }, { signal });
    durInput.addEventListener("change", () => {
      const v = Number(durInput.value);
      configs[side].duration = Number.isNaN(v) ? configs[side].duration : Math.max(60, Math.min(2000, Math.round(v)));
      durInput.value = String(configs[side].duration);
      handles[side].syncControls();
      play();
    }, { signal });

    distInput.addEventListener("input", () => {
      const v = Number(distInput.value);
      if (!Number.isNaN(v) && v >= 0 && v <= 200) {
        configs[side].dist = Math.round(v);
      }
    }, { signal });
    distInput.addEventListener("change", () => {
      const v = Number(distInput.value);
      configs[side].dist = Number.isNaN(v) ? 16 : Math.max(4, Math.min(120, Math.round(v)));
      distInput.value = String(configs[side].dist);
      play();
    }, { signal });
  }

  if (typeof IntersectionObserver === "function") {
    const visObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        inViewport = entry.isIntersecting;
        if (!inViewport) stopAll();
        else if (direction === "loop" && !animId && !loopTimer) playPhase(!lastExitState);
      }
    }, { threshold: 0.05 });
    visObserver.observe(demo);
    signal.addEventListener("abort", () => visObserver.disconnect(), { once: true });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAll();
    else if (direction === "loop" && inViewport && !animId && !loopTimer) playPhase(!lastExitState);
  }, { signal });
  signal.addEventListener("abort", stopAll, { once: true });

  handles.left.syncControls();
  handles.right.syncControls();
  play();
}

export function mount(demo, signal) {
  if (demo.dataset.mode === "compare") {
    mountCompare(demo, signal);
    return;
  }
  mountStudio(demo, signal);
}

function mountStudio(demo, signal) {
  const defaultPreset = PRESETS[demo.dataset.preset] ? demo.dataset.preset : "ease-out";
  const defaultDuration = Math.max(120, Math.min(1000, Number(demo.dataset.duration) || 480));
  demo.innerHTML = templateHtml(defaultPreset, defaultDuration);

  const $ = (role) => demo.querySelector(`[data-role="${role}"]`);
  const $$ = (sel) => demo.querySelectorAll(sel);

  let model = "bezier";
  let category = "transition";
  let scene = "drawer";
  let propertyMode = "slide";
  let shortDist = 16;
  let propFade = false;
  let pts = [...PRESETS[defaultPreset].pts];
  let activePreset = defaultPreset;
  let spring = { stiffness: 300, damping: 32, mass: 1.0 };
  let activeSpringPreset = "ios";
  let springState = { pos: 1, vel: 0, target: 1 };
  let direction = "enter";
  let speedFactor = 1;
  let currentDuration = defaultDuration;
  let animId = null, loopTimer = null;

  const svg = $("curve-svg");
  const curvePath = $("curve-path");
  const curveDot = $("curve-dot");
  const bezierHandles = ["line-p1", "line-p2", "handle-p1", "handle-p2", "label-p1", "label-p2"].map($);
  const [lineP1, lineP2, handleP1, handleP2, labelP1, labelP2] = bezierHandles;
  const ptInputs = [0, 1, 2, 3].map((i) => demo.querySelector(`[data-pt="${i}"]`));
  const durRange = $("dur-range");
  const durInput = $("dur-input");
  const reducedEl = $("reduced-motion");
  const rmBadge = $("rm-badge");
  const dirBadge = $("dir-badge");
  const interruptBtn = $("interrupt");
  const stageProgress = $("stage-progress");
  const mapBackdrop = $("map-backdrop");
  const scrim = $("scrim");
  const drawer = $("drawer");
  const sheet = $("sheet");
  const modal = $("modal");
  const pageWrap = $("page-wrap");
  const pageBase = $("page-base");
  const pageNext = $("page-next");
  const toggleWrap = $("toggle-wrap");
  const toggleTrack = $("toggle-track");
  const toggleKnob = $("toggle-knob");
  const likeWrap = $("like-wrap");
  const likeBtn = $("like-btn");
  const likeHeart = $("like-heart");
  const likeRing = $("like-ring");
  const pressWrap = $("press-wrap");
  const pressBtn = $("press-btn");
  const b38Pulse = $("b38-pulse");

  function applyTheme(dark) {
    demo.dataset.theme = dark ? "dark" : "light";
    $("icon-sun").classList.toggle("es-hidden", !dark);
    $("icon-moon").classList.toggle("es-hidden", dark);
    $("theme-label").textContent = dark ? "浅色模式" : "深色模式";
  }

  function timingStr() {
    if (activePreset && PRESETS[activePreset]) return PRESETS[activePreset].css;
    const [x1, y1, x2, y2] = pts.map((n) => +n.toFixed(2));
    return `cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})`;
  }

  function liveCssString() {
    if (model === "spring") {
      return `spring({ stiffness: ${spring.stiffness}, damping: ${spring.damping}, mass: ${spring.mass} })`;
    }
    const timing = timingStr();
    if (category === "micro") {
      if (scene === "toggle") return `transition: transform ${currentDuration}ms ${timing}, background-color ${currentDuration}ms ${timing};`;
      if (scene === "press") return `transition: transform ${currentDuration}ms ${timing};`;
      return `transition: transform ${currentDuration}ms ${timing}, opacity ${currentDuration}ms ${timing};`;
    }
    if (propertyMode === "none") {
      return propFade ? `transition: opacity ${currentDuration}ms ${timing};` : `transition: none;`;
    }
    return propFade
      ? `transition: transform ${currentDuration}ms ${timing}, opacity ${currentDuration}ms ${timing};`
      : `transition: transform ${currentDuration}ms ${timing};`;
  }

  function updateUI() {
    const isSpring = model === "spring";
    const isTrans = category === "transition";
    $("bezier-presets").classList.toggle("es-hidden", isSpring);
    $("spring-presets").classList.toggle("es-hidden", !isSpring);
    $("bezier-coords").classList.toggle("es-hidden", isSpring);
    $("spring-controls").classList.toggle("es-hidden", !isSpring);
    $("duration-wrap").classList.toggle("es-hidden", isSpring);
    $("transition-scenes").classList.toggle("es-hidden", !isTrans);
    $("micro-scenes").classList.toggle("es-hidden", isTrans);
    $("dir-group").classList.toggle("es-hidden", !isTrans);
    $("property-wrap").classList.toggle("es-hidden", !isTrans);
    $("short-dist-wrap").classList.toggle("es-hidden", !(isTrans && propertyMode === "short"));
    $("prop-fade").setAttribute("aria-pressed", String(propFade));
    const shortInput = $("short-dist-input");
    if (document.activeElement !== shortInput) shortInput.value = String(shortDist);
    const mBadge = $("micro-prop-badge");
    mBadge.classList.toggle("es-hidden", isTrans);
    if (!isTrans) mBadge.textContent = MICRO_PROPS[scene] || "transform";

    interruptBtn.classList.toggle("es-hidden", !(isSpring && isTrans));
    bezierHandles.forEach((el) => el.classList.toggle("es-hidden", isSpring));
    drawer.classList.toggle("is-draggable", isSpring && scene === "drawer");
    sheet.classList.toggle("is-draggable", isSpring && scene === "sheet");

    if (isSpring) {
      const sim = simulateSpringCurve(spring.stiffness, spring.damping, spring.mass);
      $("curve-heading").innerHTML = '物理弹簧曲线<small lang="en">Spring</small>';
      $("curve-formula").textContent = `k=${spring.stiffness} · c=${spring.damping} · m=${spring.mass}`;
      const d = sim.samples.map((s, i) => {
        const [sx, sy] = toSvg(s.t / (sim.settledMs / 1000), Math.max(-0.3, Math.min(1.42, s.x)));
        return `${i === 0 ? "M" : "L"} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
      }).join(" ");
      curvePath.setAttribute("d", d);

      for (const key of ["stiffness", "damping", "mass"]) {
        demo.querySelector(`[data-sp-r="${key}"]`).value = String(spring[key]);
        const n = demo.querySelector(`[data-sp-n="${key}"]`);
        if (document.activeElement !== n) n.value = String(spring[key]);
      }

      $("m1-label").textContent = "自然稳定耗时";
      $("m2-label").textContent = "阻尼比 ζ";
      $("m3-label").textContent = "过冲回弹";
      $("m1-val").textContent = `${sim.settledMs}ms`;
      $("m2-val").textContent = sim.zeta.toFixed(2);
      $("m3-val").textContent = sim.overshoot > 0.005 ? `+${Math.round(sim.overshoot * 100)}%` : "无";
      $("live-css").textContent = liveCssString();
      rmBadge.classList.toggle("es-hidden", !reducedEl.checked);
      return;
    }

    $("curve-heading").innerHTML = '缓动曲线<small lang="en">Easing</small>';
    $("m1-label").textContent = "前 25% 进度";
    $("m2-label").textContent = "峰值速度";
    $("m3-label").textContent = "过冲回弹";

    const [x1, y1, x2, y2] = pts;
    const [sx1, sy1] = toSvg(x1, y1);
    const [sx2, sy2] = toSvg(x2, y2);
    curvePath.setAttribute("d", `M ${BOX.x0} ${BOX.y0} C ${sx1} ${sy1}, ${sx2} ${sy2}, ${BOX.x0 + BOX.w} ${BOX.y0 - BOX.h}`);
    lineP1.setAttribute("x2", sx1); lineP1.setAttribute("y2", sy1);
    lineP2.setAttribute("x2", sx2); lineP2.setAttribute("y2", sy2);
    handleP1.setAttribute("cx", sx1); handleP1.setAttribute("cy", sy1);
    handleP2.setAttribute("cx", sx2); handleP2.setAttribute("cy", sy2);

    const placeLabel = (el, sx, sy, flip) => {
      const right = sx < 158;
      el.setAttribute("x", right ? sx + 11 : sx - 11);
      el.setAttribute("text-anchor", right ? "start" : "end");
      el.setAttribute("y", Math.max(18, Math.min(176, sy + (sy < 24 ? 15 : flip ? 16 : 4))));
    };
    const close = Math.hypot(sx1 - sx2, sy1 - sy2) < 38;
    placeLabel(labelP1, sx1, sy1, close && sy1 >= sy2);
    placeLabel(labelP2, sx2, sy2, close && sy2 > sy1);

    ptInputs.forEach((el, idx) => { if (document.activeElement !== el) el.value = pts[idx].toFixed(2); });
    if (document.activeElement !== durInput) durInput.value = String(currentDuration);
    durRange.value = String(Math.max(120, Math.min(1000, currentDuration)));

    const q1 = solveY(0.25, x1, y1, x2, y2);
    let peak = 0, maxY = 1, prev = 0;
    for (let i = 1; i <= 60; i++) {
      const y = solveY(i / 60, x1, y1, x2, y2);
      peak = Math.max(peak, Math.abs(y - prev) * 60);
      maxY = Math.max(maxY, y);
      prev = y;
    }
    $("m1-val").textContent = `${Math.round(q1 * 100)}%`;
    $("m2-val").textContent = `${peak.toFixed(1)}×`;
    $("m3-val").textContent = maxY > 1.005 ? `+${Math.round((maxY - 1) * 100)}%` : "无";
    $("curve-formula").textContent = timingStr();
    $("live-css").textContent = liveCssString();
    rmBadge.classList.toggle("es-hidden", !reducedEl.checked);
  }

  function syncStage() {
    const showMap = scene === "drawer" || scene === "sheet" || scene === "modal" || scene === "pulse";
    mapBackdrop.classList.toggle("es-hidden", !showMap); $("ink-frame").classList.toggle("es-hidden", !showMap);
    scrim.classList.toggle("es-hidden", scene !== "modal");
    drawer.classList.toggle("es-hidden", scene !== "drawer");
    sheet.classList.toggle("es-hidden", scene !== "sheet");
    modal.classList.toggle("es-hidden", scene !== "modal");
    pageWrap.classList.toggle("es-hidden", scene !== "page");
    toggleWrap.classList.toggle("es-hidden", scene !== "toggle");
    likeWrap.classList.toggle("es-hidden", scene !== "like");
    pressWrap.classList.toggle("es-hidden", scene !== "press");
    b38Pulse.setAttribute("opacity", "0");
  }

  function applyStagePos(p) {
    const cl = Math.max(0, Math.min(1, p));
    stageProgress.style.width = `${cl * 100}%`;
    const rm = reducedEl.checked;
    const alpha = rm || propFade ? String(cl) : "1";

    if (scene === "drawer") {
      if (rm || propertyMode === "none") { drawer.style.transform = "translateX(0)"; }
      else if (propertyMode === "slide") { drawer.style.transform = `translateX(${(1 - p) * 190}px)`; }
      else if (propertyMode === "short") { drawer.style.transform = `translateX(${(1 - p) * shortDist}px)`; }
      else { drawer.style.transform = `scale(${0.92 + p * 0.08})`; }
      drawer.style.opacity = alpha;
    } else if (scene === "sheet") {
      if (rm || propertyMode === "none") { sheet.style.transform = "translate(-50%, 0)"; }
      else if (propertyMode === "slide") { sheet.style.transform = `translate(-50%, ${(1 - p) * 175}px)`; }
      else if (propertyMode === "short") { sheet.style.transform = `translate(-50%, ${(1 - p) * shortDist}px)`; }
      else { sheet.style.transform = `translate(-50%, 0) scale(${0.92 + p * 0.08})`; }
      sheet.style.opacity = alpha;
    } else if (scene === "modal") {
      scrim.style.opacity = String(cl);
      if (rm || propertyMode === "none") { modal.style.transform = "translate(-50%, -50%)"; }
      else if (propertyMode === "slide") { modal.style.transform = `translate(-50%, calc(-50% + ${(1 - p) * 180}px))`; }
      else if (propertyMode === "short") { modal.style.transform = `translate(-50%, calc(-50% + ${(1 - p) * shortDist}px))`; }
      else { modal.style.transform = `translate(-50%, -50%) scale(${0.86 + p * 0.14})`; }
      modal.style.opacity = alpha;
    } else if (scene === "page") {
      if (rm || propertyMode === "none") { pageNext.style.transform = "translateX(0)"; pageBase.style.transform = "translateX(0)"; }
      else if (propertyMode === "slide") { pageNext.style.transform = `translateX(${(1 - p) * 100}%)`; pageBase.style.transform = `translateX(${-p * 24}%)`; }
      else if (propertyMode === "short") { pageNext.style.transform = `translateX(${(1 - p) * shortDist}px)`; pageBase.style.transform = "translateX(0)"; }
      else { pageNext.style.transform = `scale(${0.94 + p * 0.06})`; pageBase.style.transform = "translateX(0)"; }
      pageNext.style.opacity = alpha;
    } else if (scene === "pulse") {
      if (rm) { b38Pulse.setAttribute("transform", ""); b38Pulse.setAttribute("opacity", String(p > 0.1 && p < 0.9 ? 0.65 : 0)); }
      else {
        const s = 1 + p * 1.45;
        b38Pulse.setAttribute("transform", `translate(${1504 * (1 - s)} ${569 * (1 - s)}) scale(${s})`);
        b38Pulse.setAttribute("opacity", String(Math.max(0, (1 - p) * 0.85)));
      }
    } else if (scene === "toggle") {
      toggleKnob.style.transform = rm ? `translateX(${p > 0.5 ? 38 : 0}px)` : `translateX(${p * 38}px)`;
      toggleTrack.style.background = p > 0.45 ? "var(--es-stage-accent)" : "var(--es-track-bg)";
    } else if (scene === "like") {
      if (rm) {
        likeBtn.style.transform = "scale(1)";
        likeHeart.setAttribute("fill", p > 0.3 ? "var(--es-stage-accent)" : "none");
        likeHeart.setAttribute("stroke", p > 0.3 ? "var(--es-stage-accent)" : "var(--es-stage-drawer-fg)");
        likeRing.style.opacity = "0";
      } else {
        const scale = p < 0.5 ? 1 + p * 0.44 : 1.22 - (p - 0.5) * 0.44;
        likeBtn.style.transform = `scale(${Math.max(0.85, scale)})`;
        likeHeart.setAttribute("fill", p > 0.15 ? "var(--es-stage-accent)" : "none");
        likeHeart.setAttribute("stroke", p > 0.15 ? "var(--es-stage-accent)" : "var(--es-stage-drawer-fg)");
        likeRing.style.transform = `scale(${1 + p * 0.65})`;
        likeRing.style.opacity = String(Math.max(0, (1 - p) * 0.75));
      }
    } else if (scene === "press") {
      if (rm) { pressBtn.style.transform = "scale(1)"; pressBtn.style.opacity = String(p < 0.5 ? 0.75 : 1); }
      else {
        const dip = p < 0.4 ? 1 - (p / 0.4) * 0.09 : 0.91 + ((p - 0.4) / 0.6) * 0.09;
        pressBtn.style.transform = `scale(${dip})`;
        pressBtn.style.opacity = "1";
      }
    }
  }

  function stopAll() {
    if (animId) cancelAnimationFrame(animId);
    if (loopTimer) clearTimeout(loopTimer);
    animId = null; loopTimer = null;
  }

  function runSpringTo(target, initialPos = null, initialVel = null) {
    stopAll();
    syncStage();
    const sim = simulateSpringCurve(spring.stiffness, spring.damping, spring.mass);
    if (initialPos !== null) springState.pos = initialPos;
    if (initialVel !== null) springState.vel = initialVel;
    springState.target = target;

    const isExit = category === "transition" && target === 0;
    const startPos = springState.pos;
    const startTime = performance.now();
    let lastTime = startTime;
    const plotDur = Math.max(220, sim.settledMs) * speedFactor;
    dirBadge.textContent = `${category === "micro" ? "弹簧" : isExit ? "弹簧退场" : "弹簧入场"} ≈${sim.settledMs}ms${speedFactor > 1 ? ` (×${speedFactor})` : ""}`;
    curveDot.setAttribute("opacity", "1");

    let quiet = 0;

    function tick(now) {
      if (signal.aborted) return;
      const realDt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;
      const dt = realDt / speedFactor;

      if (reducedEl.checked) {
        const t = Math.min(1, (now - startTime) / (150 * speedFactor));
        springState.pos = startPos + (target - startPos) * t;
        springState.vel = 0;
        if (t >= 1) quiet = 20;
      } else {
        for (let i = 0; i < 2; i++) {
          const sdt = dt / 2;
          const a = (-spring.stiffness * (springState.pos - target) - spring.damping * springState.vel) / spring.mass;
          springState.vel += a * sdt;
          springState.pos += springState.vel * sdt;
        }
        if (Math.abs(target - springState.pos) < 0.0015 && Math.abs(springState.vel) < 0.008) quiet++;
        else quiet = 0;
      }

      applyStagePos(springState.pos);
      const elapsed = (now - startTime) / plotDur;
      const tNorm = Math.min(1, elapsed);
      const pAProg = isExit ? 1 - springState.pos : springState.pos;
      const [dx, dy] = toSvg(tNorm, Math.max(-0.3, Math.min(1.42, pAProg)));
      curveDot.setAttribute("cx", dx); curveDot.setAttribute("cy", dy);

      if (quiet < 10 && elapsed < 3.2) animId = requestAnimationFrame(tick);
      else {
        springState.pos = target; springState.vel = 0;
        applyStagePos(target);
        animId = null;
        if (category === "transition" && direction === "loop") loopTimer = setTimeout(() => runSpringTo(target === 1 ? 0 : 1), 650);
        else loopTimer = setTimeout(() => { if (!animId) curveDot.setAttribute("opacity", "0"); }, 350);
      }
    }
    animId = requestAnimationFrame(tick);
  }

  function playPhase(isExit) {
    if (model === "spring") { runSpringTo(isExit ? 0 : 1, isExit ? 1 : 0, 0); return; }
    stopAll();
    syncStage();

    const baseDur = category === "transition" && isExit ? Math.round(currentDuration * 0.72) : currentDuration;
    const effDur = reducedEl.checked ? Math.min(160, baseDur) : baseDur;
    const totalDur = effDur * speedFactor;
    dirBadge.textContent = `${category === "micro" ? "微交互" : isExit ? "退场" : "入场"} ${effDur}ms${speedFactor > 1 ? ` (×${speedFactor})` : ""}`;

    const start = performance.now();
    const [x1, y1, x2, y2] = pts;
    curveDot.setAttribute("opacity", "1");

    function tick(now) {
      if (signal.aborted) return;
      const t = Math.min(1, (now - start) / totalDur);
      const pA = reducedEl.checked ? t : solveY(t, x1, y1, x2, y2);
      const [dx, dy] = toSvg(t, pA);
      curveDot.setAttribute("cx", dx); curveDot.setAttribute("cy", dy);
      applyStagePos(category === "transition" && isExit ? 1 - pA : pA);

      if (t < 1) animId = requestAnimationFrame(tick);
      else {
        animId = null;
        if (category === "transition" && direction === "loop") loopTimer = setTimeout(() => playPhase(!isExit), 650);
        else loopTimer = setTimeout(() => { if (!animId) curveDot.setAttribute("opacity", "0"); }, 350);
      }
    }
    animId = requestAnimationFrame(tick);
  }
  const play = () => playPhase(category === "transition" && direction === "exit");

  // Event bindings (all scoped with { signal })
  $("theme-toggle").addEventListener("click", () => applyTheme(demo.dataset.theme !== "dark"), { signal });

  demo.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.dataset.model) {
      model = btn.dataset.model;
      $$("[data-model]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      updateUI(); play();
    } else if (btn.dataset.cat) {
      category = btn.dataset.cat;
      $$("[data-cat]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      scene = category === "transition" ? "drawer" : "pulse";
      $$("[data-scene]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.scene === scene)));
      updateUI(); play();
    } else if (btn.dataset.scene) {
      scene = btn.dataset.scene;
      $$("[data-scene]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      updateUI(); play();
    } else if (btn.dataset.prop) {
      propertyMode = btn.dataset.prop;
      propFade = propertyMode !== "slide";
      $$("[data-prop]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      updateUI(); play();
    } else if (btn.dataset.role === "prop-fade") {
      propFade = !propFade;
      updateUI(); play();
    } else if (btn.dataset.preset) {
      activePreset = btn.dataset.preset;
      pts = [...PRESETS[activePreset].pts];
      $$("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      updateUI(); play();
    } else if (btn.dataset.sp) {
      activeSpringPreset = btn.dataset.sp;
      const p = SPRING_PRESETS[activeSpringPreset];
      spring = { stiffness: p.stiffness, damping: p.damping, mass: p.mass };
      $$("[data-sp]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      updateUI(); play();
    } else if (btn.dataset.speed) {
      speedFactor = Number(btn.dataset.speed);
      $$("[data-speed]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      play();
    } else if (btn.dataset.dir) {
      direction = btn.dataset.dir;
      $$("[data-dir]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      play();
    }
  }, { signal });

  interruptBtn.addEventListener("click", () => {
    if (model === "spring" && category === "transition") runSpringTo(springState.target === 1 ? 0 : 1);
  }, { signal });

  $("play").addEventListener("click", play, { signal });
  $("stage").addEventListener("click", play, { signal });
  reducedEl.addEventListener("change", () => { updateUI(); play(); }, { signal });

  $("reset").addEventListener("click", () => {
    pts = [...PRESETS[defaultPreset].pts];
    activePreset = defaultPreset;
    spring = { stiffness: 300, damping: 32, mass: 1.0 };
    activeSpringPreset = "ios";
    currentDuration = defaultDuration;
    speedFactor = 1;
    direction = "enter";
    propertyMode = "slide";
    shortDist = 16;
    propFade = false;
    reducedEl.checked = false;
    $$("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.preset === defaultPreset)));
    $$("[data-sp]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sp === "ios")));
    $$("[data-speed]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.speed === "1")));
    $$("[data-dir]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.dir === "enter")));
    $$("[data-prop]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.prop === "slide")));
    updateUI(); play();
  }, { signal });

  $("copy-css").addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText($("live-css").textContent);
      e.currentTarget.textContent = "已复制";
      setTimeout(() => { if (!signal.aborted) e.currentTarget.textContent = "复制"; }, 1200);
    } catch {}
  }, { signal });

  const shortDistInput = $("short-dist-input");
  shortDistInput.addEventListener("input", () => {
    const v = Number(shortDistInput.value);
    if (!Number.isNaN(v) && v >= 0 && v <= 200) { shortDist = Math.round(v); updateUI(); }
  }, { signal });
  shortDistInput.addEventListener("change", () => {
    const v = Number(shortDistInput.value);
    shortDist = Number.isNaN(v) ? 16 : Math.max(4, Math.min(120, Math.round(v)));
    shortDistInput.value = String(shortDist);
    updateUI(); play();
  }, { signal });

  // Duration & Point & Spring inputs
  durRange.addEventListener("input", () => { currentDuration = Number(durRange.value); updateUI(); }, { signal });
  durRange.addEventListener("change", play, { signal });
  durInput.addEventListener("input", () => {
    const v = Number(durInput.value);
    if (!Number.isNaN(v) && v >= 40 && v <= 5000) { currentDuration = Math.round(v); updateUI(); }
  }, { signal });
  durInput.addEventListener("change", () => {
    const v = Number(durInput.value);
    currentDuration = Number.isNaN(v) ? defaultDuration : Math.max(60, Math.min(2000, Math.round(v)));
    durInput.value = String(currentDuration);
    updateUI(); play();
  }, { signal });

  ptInputs.forEach((el, idx) => {
    const isX = idx === 0 || idx === 2, min = isX ? 0 : -0.3, max = isX ? 1 : 1.45;
    el.addEventListener("input", () => {
      const v = Number(el.value);
      if (el.value !== "" && !Number.isNaN(v)) {
        pts[idx] = Math.max(min, Math.min(max, v));
        activePreset = null;
        $$("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", "false"));
        updateUI();
      }
    }, { signal });
    el.addEventListener("change", () => {
      const v = Number(el.value);
      pts[idx] = Number.isNaN(v) ? pts[idx] : Math.max(min, Math.min(max, v));
      el.value = pts[idx].toFixed(2);
      activePreset = null;
      $$("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", "false"));
      updateUI(); play();
    }, { signal });
  });

  for (const [key, bounds] of [["stiffness", [40, 1000]], ["damping", [4, 100]], ["mass", [0.2, 5]]]) {
    const r = demo.querySelector(`[data-sp-r="${key}"]`);
    const n = demo.querySelector(`[data-sp-n="${key}"]`);
    const clearPreset = () => {
      activeSpringPreset = null;
      $$("[data-sp]").forEach((b) => b.setAttribute("aria-pressed", "false"));
    };
    r.addEventListener("input", () => { spring[key] = Number(r.value); clearPreset(); updateUI(); }, { signal });
    r.addEventListener("change", play, { signal });
    n.addEventListener("input", () => {
      const v = Number(n.value);
      if (!Number.isNaN(v) && v >= bounds[0] && v <= bounds[1]) { spring[key] = v; clearPreset(); updateUI(); }
    }, { signal });
    n.addEventListener("change", () => {
      const v = Number(n.value);
      spring[key] = Number.isNaN(v) ? spring[key] : Math.max(bounds[0], Math.min(bounds[1], v));
      n.value = String(spring[key]);
      clearPreset(); updateUI(); play();
    }, { signal });
  }

  // Dragging handles
  function bindDrag(el, ix, iy) {
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const r = svg.getBoundingClientRect();
        const vx = ((ev.clientX - r.left) / r.width) * 234;
        const vy = ((ev.clientY - r.top) / r.height) * 198;
        pts[ix] = Math.max(0, Math.min(1, (vx - BOX.x0) / BOX.w));
        pts[iy] = Math.max(-0.3, Math.min(1.45, (BOX.y0 - vy) / BOX.h));
        activePreset = null;
        $$("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", "false"));
        updateUI();
      };
      const up = () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        play();
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    }, { signal });
  }
  bindDrag(handleP1, 0, 1);
  bindDrag(handleP2, 2, 3);

  // Spring drag & flick
  function bindSpringDrag(el, axis, span) {
    el.addEventListener("pointerdown", (e) => {
      if (model !== "spring" || category !== "transition") return;
      e.preventDefault(); e.stopPropagation(); stopAll();
      el.setPointerCapture(e.pointerId);
      let lastCoord = axis === "x" ? e.clientX : e.clientY, lastTime = performance.now(), vel = 0;
      const move = (ev) => {
        const coord = axis === "x" ? ev.clientX : ev.clientY, now = performance.now();
        const dt = Math.max(0.004, (now - lastTime) / 1000);
        const deltaP = -(coord - lastCoord) / span;
        springState.pos = Math.max(-0.15, Math.min(1.12, springState.pos + deltaP));
        vel = vel * 0.4 + (deltaP / dt) * 0.6;
        lastCoord = coord; lastTime = now;
        applyStagePos(springState.pos);
      };
      const up = () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        runSpringTo(springState.pos + vel * 0.12 >= 0.45 ? 1 : 0, springState.pos, vel);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    }, { signal });
  }
  bindSpringDrag(drawer, "x", 190);
  bindSpringDrag(sheet, "y", 175);

  document.addEventListener("visibilitychange", () => { if (document.hidden) stopAll(); }, { signal });
  signal.addEventListener("abort", stopAll, { once: true });

  updateUI();
  play();
}
