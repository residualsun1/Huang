import { assetUrl } from "./assets.mjs";
import { escapeHtml } from "./frontmatter.mjs";

function initialNumber(value, fallback, min, max, decimals = 0) {
  if (value == null || !/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value.trim())) return fallback;
  return Number(Math.min(max, Math.max(min, Number(value))).toFixed(decimals));
}

const spacingRange = { min: -10, max: 5, step: 0.1 };
const weights = [[400, "Regular"], [500, "Medium"], [600, "Semibold"], [700, "Bold"]];
const presets = ["Spotify", "Apple Music", "NETFLIX", "Youtube", "Residualsun", "霸王别姬"];
const scale = [[3, "宽松"], [0, "默认"], [-2, "轻微收紧"], [-4, "明显收紧"], [-8, "过度收紧"]];
const percent = (value) => `${value > 0 ? "+" : ""}${value}%`;
const em = (value) => `${Number((value / 100).toFixed(3))}em`;

function chips(action, choices, selected) {
  return choices.map(([value, label]) => `<button type="button" class="design-demo__chip" data-action="${action}" value="${escapeHtml(value)}" aria-pressed="${value === selected}">${escapeHtml(label)}</button>`).join("");
}

function renderLetterSpacingLab(attributes) {
  if (Object.keys(attributes).some((name) => !["type", "text", "spacing", "font-size", "font-weight"].includes(name))) return "";

  const initialText = attributes.text?.trim() || "Residualsun";
  const text = escapeHtml(initialText);
  const spacing = initialNumber(attributes.spacing, -2, spacingRange.min, spacingRange.max, 1);
  const size = initialNumber(attributes["font-size"], 48, 24, 80);
  const weight = weights.some(([value]) => String(value) === attributes["font-weight"]) ? Number(attributes["font-weight"]) : 700;
  const pixels = (spacing * size / 100).toFixed(2);
  const moduleUrl = assetUrl("/interactive/demos/letter-spacing-lab.js");

  return `<design-demo type="letter-spacing-lab" text="${text}" spacing="${spacing}" font-size="${size}" font-weight="${weight}" data-module="${moduleUrl}" role="region" aria-label="Typography Lab" style="--demo-size: ${size}px; --demo-spacing: ${em(spacing)}; --demo-weight: ${weight}">
    <div class="design-demo__header">
      <div class="design-demo__title" lang="en">Typography Lab</div>
      <button type="button" class="design-demo__chip" data-action="theme" aria-pressed="false" disabled>深色预览</button>
    </div>
    <div class="design-demo__preview">
      <div class="design-demo__row">
        <div class="design-demo__caption"><span><span lang="en">BEFORE</span> · 默认字距</span></div>
        <div class="design-demo__sample" data-sample>${text}</div>
      </div>
      <div class="design-demo__row">
        <div class="design-demo__caption"><span><span lang="en">AFTER</span> · 调整字距</span><span data-spacing-value>${percent(spacing)}</span></div>
        <div class="design-demo__sample design-demo__sample--adjusted" data-sample>${text}</div>
        <div class="design-demo__muted">每个字符的字距调整量：<span data-pixel-value>${pixels} px</span></div>
      </div>
    </div>
    <fieldset class="design-demo__controls" aria-label="调节排版" disabled>
      <div class="design-demo__setting">
        <label class="design-demo__range">
          <span class="design-demo__control-label">字距 <span lang="en">Letter spacing</span></span>
          <span class="design-demo__value design-demo__value--main" data-spacing-value aria-hidden="true">${percent(spacing)}</span>
          <input type="range" name="spacing" min="${spacingRange.min}" max="${spacingRange.max}" step="${spacingRange.step}" value="${spacing}" aria-valuetext="${percent(spacing)}">
        </label>
        <div class="design-demo__ticks" aria-hidden="true">${[spacingRange.min, -4, 0, spacingRange.max].map(value => `<span style="--demo-tick: ${(value - spacingRange.min) * 100 / (spacingRange.max - spacingRange.min)}%">${percent(value)}</span>`).join("")}</div>
        <div class="design-demo__chips design-demo__chips--spacing" role="group" aria-label="字距快捷选项">${chips("spacing", [0, -2, -3, -4].map(value => [value, percent(value)]), spacing)}</div>
      </div>
      <label class="design-demo__range">
        <span class="design-demo__control-label">字体大小</span><span class="design-demo__value" data-size-value aria-hidden="true">${size} px</span>
        <input type="range" name="size" min="24" max="80" step="1" value="${size}" aria-valuetext="${size} 像素">
      </label>
      <div class="design-demo__setting" role="group" aria-label="字重 Font weight">
        <div class="design-demo__control-label">字重 <span lang="en">Font weight</span></div>
        <div class="design-demo__chips design-demo__chips--weight">${chips("weight", weights, weight)}</div>
      </div>
      <div class="design-demo__setting">
        <div class="design-demo__control-label">预设文字</div>
        <div class="design-demo__chips" role="group" aria-label="预设文字">${chips("text", presets.map(value => [value, value]), initialText)}</div>
        <input class="design-demo__input" type="text" name="text" value="${text}" aria-label="自定义文字" spellcheck="false">
      </div>
      <button type="button" class="design-demo__reset" data-action="reset">恢复初始设置</button>
    </fieldset>
  </design-demo>`;
}

function renderLetterSpacingScale(attributes) {
  if (Object.keys(attributes).some((name) => !["type", "text"].includes(name))) return "";
  const text = escapeHtml(attributes.text?.trim() || "Apple Music");

  return `<design-demo type="letter-spacing-scale" text="${text}" role="region" aria-label="字距效果速览">
    <div class="design-demo__title">字距效果速览</div>
    <div class="design-demo__scale">${scale.map(([value, label]) => `
      <div class="design-demo__row" style="--demo-spacing: ${em(value)}">
        <div class="design-demo__caption"><span>${label}</span><span>${percent(value)}</span></div>
        <div class="design-demo__sample design-demo__sample--adjusted">${text}</div>
      </div>`).join("")}
    </div>
  </design-demo>`;
}

function renderEasingStudio(attributes) {
  if (Object.keys(attributes).some((name) => !["type", "preset", "duration"].includes(name))) return "";
  const preset = ["linear", "ease", "ease-in", "ease-out", "ease-in-out", "apple", "map-final", "spring"].includes(attributes.preset)
    ? attributes.preset
    : "ease-out";
  const duration = initialNumber(attributes.duration, 480, 120, 1000, 0);
  const moduleUrl = assetUrl("/interactive/demos/easing-studio.js");

  return `<design-demo type="easing-studio" data-preset="${preset}" data-duration="${duration}" data-module="${moduleUrl}" data-theme="light" role="region" aria-label="Easing &amp; Motion Studio">
    <div class="es-placeholder">正在加载 Easing &amp; Motion Studio…</div>
  </design-demo>`;
}

const demos = new Map([
  ["letter-spacing-lab", renderLetterSpacingLab],
  ["letter-spacing-scale", renderLetterSpacingScale],
  ["easing-studio", renderEasingStudio],
]);

export function renderDesignDemo(attributes) {
  return demos.get(attributes.type)?.(attributes) ?? "";
}
