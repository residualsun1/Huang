import { assetUrl } from "./assets.mjs";
import { escapeHtml } from "./frontmatter.mjs";

function initialNumber(value, fallback, min, max, decimals = 0) {
  if (value == null || !/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value.trim())) return fallback;
  return Number(Math.min(max, Math.max(min, Number(value))).toFixed(decimals));
}

function renderLetterSpacing(attributes) {
  if (Object.keys(attributes).some((name) => !["type", "text", "spacing", "font-size"].includes(name))) return "";

  const text = escapeHtml((attributes.text?.trim() || "Residualsun").slice(0, 80));
  const spacing = initialNumber(attributes.spacing, -3, -8, 5, 1);
  const size = initialNumber(attributes["font-size"], 48, 24, 72);
  const percent = `${spacing > 0 ? "+" : ""}${spacing}%`;
  const length = `${Number((spacing / 100).toFixed(3))}em`;
  const moduleUrl = assetUrl("/interactive/demos/letter-spacing.js");

  return `<design-demo type="letter-spacing" text="${text}" spacing="${spacing}" font-size="${size}" data-module="${moduleUrl}" style="--demo-size: ${size}px; --demo-spacing: ${length}">
    <div class="design-demo__title">负字距实验</div>
    <div class="design-demo__preview">
      <div class="design-demo__caption">BEFORE · 默认字距</div>
      <div class="design-demo__sample" data-sample>${text}</div>
    </div>
    <div class="design-demo__preview">
      <div class="design-demo__caption">AFTER · 调整后字距</div>
      <div class="design-demo__sample design-demo__sample--adjusted" data-sample>${text}</div>
    </div>
    <div class="design-demo__example">当前样式 <code>letter-spacing: <span data-css-length>${length}</span>;</code></div>
    <fieldset class="design-demo__controls" aria-label="调节文字排版" disabled>
      <label class="design-demo__control">
        <span>字距</span><span data-spacing-value aria-hidden="true">${percent}</span>
        <input type="range" name="spacing" min="-8" max="5" step="0.1" value="${spacing}" aria-valuetext="${percent}">
      </label>
      <label class="design-demo__control">
        <span>字号</span><span data-size-value aria-hidden="true">${size}px</span>
        <input type="range" name="size" min="24" max="72" step="1" value="${size}" aria-valuetext="${size} 像素">
      </label>
      <label class="design-demo__control design-demo__text">
        <span>文字</span>
        <input type="text" name="text" value="${text}" maxlength="80" spellcheck="false">
      </label>
      <button class="design-demo__reset" type="button">恢复默认</button>
    </fieldset>
  </design-demo>`;
}

const demos = new Map([["letter-spacing", renderLetterSpacing]]);

export function renderDesignDemo(attributes) {
  return demos.get(attributes.type)?.(attributes) ?? "";
}
