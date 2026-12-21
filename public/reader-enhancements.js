// 文章阅读页轻量增强：M3 图片放大预览、M5-b 章节锚点复制、M5-c 顶部阅读进度线。
(() => {
  const prose = document.querySelector(".prose");
  if (!prose) return;

  // M3: 正文图片原生 <dialog> 轻量放大预览（Lightbox）。
  const zoomableImages = [...prose.querySelectorAll(".markdown-image img, .image-loop img")];
  if (zoomableImages.length && typeof HTMLDialogElement === "function") {
    const dialog = document.createElement("dialog");
    dialog.className = "image-lightbox";
    dialog.setAttribute("aria-label", "图片放大预览");

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "image-lightbox-close";
    closeButton.setAttribute("aria-label", "关闭图片预览");
    closeButton.textContent = "×";

    const figure = document.createElement("figure");
    figure.className = "image-lightbox-frame";

    const preview = document.createElement("img");
    preview.className = "image-lightbox-img";
    preview.alt = "";

    const caption = document.createElement("figcaption");
    caption.className = "image-lightbox-caption";

    figure.append(preview, caption);
    dialog.append(closeButton, figure);
    document.body.append(dialog);

    const close = () => {
      if (dialog.open) dialog.close();
    };

    closeButton.addEventListener("click", close);
    preview.addEventListener("click", close);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) close();
    });

    zoomableImages.forEach((img) => {
      img.addEventListener("click", () => {
        const src = img.currentSrc || img.src;
        if (!src) return;
        const figCaption = img.closest("figure")?.querySelector("figcaption")?.textContent?.trim() || "";
        preview.src = src;
        preview.alt = img.alt || "";
        caption.textContent = figCaption || img.alt || "";
        dialog.showModal();
      });
    });
  }

  // M5-b: 正文 h2 / h3 悬浮 # 章节锚点复制按钮。
  async function copyUrl(value) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return;
    }
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }

  prose.querySelectorAll("h2[id], h3[id]").forEach((heading) => {
    const id = heading.id;
    if (!id) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "heading-anchor";
    button.setAttribute("aria-label", `复制章节链接：${heading.textContent.trim()}`);
    button.title = "复制章节链接";
    button.textContent = "#";

    let timer = null;
    button.addEventListener("click", async () => {
      const hash = `#${encodeURIComponent(id)}`;
      const url = new URL(hash, window.location.href).href;
      try {
        await copyUrl(url);
        if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
        button.textContent = "✓";
        button.classList.add("is-copied");
        button.title = "已复制链接";
      } catch {
        button.title = "复制失败";
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        button.textContent = "#";
        button.classList.remove("is-copied");
        button.title = "复制章节链接";
      }, 1500);
    });

    heading.append(button);
  });

  // M5-c: 文章页顶部 1.5px 极细阅读进度线。
  const progress = document.createElement("div");
  progress.className = "reading-progress";
  progress.setAttribute("aria-hidden", "true");
  const bar = document.createElement("div");
  bar.className = "reading-progress-bar";
  progress.append(bar);
  document.body.append(progress);

  let rafPending = false;
  function updateProgress() {
    rafPending = false;
    const rect = prose.getBoundingClientRect();
    const total = Math.max(1, prose.offsetHeight - window.innerHeight * 0.65);
    const passed = Math.min(total, Math.max(0, -rect.top + window.innerHeight * 0.15));
    bar.style.transform = `scaleX(${(passed / total).toFixed(4)})`;
  }

  function scheduleProgress() {
    if (rafPending) return;
    rafPending = true;
    window.requestAnimationFrame(updateProgress);
  }

  window.addEventListener("scroll", scheduleProgress, { passive: true });
  window.addEventListener("resize", scheduleProgress);
  updateProgress();
})();
