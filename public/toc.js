// 根据正文当前阅读位置，高亮目录中对应的章节。
const toc = document.querySelector(".article-toc");

if (toc) {
  const disclosure = toc.querySelector("details");
  const list = toc.querySelector("ol");
  // M4: 窄屏（非 sticky 侧栏）默认折叠目录，桌面端保持展开。
  if (disclosure && getComputedStyle(toc).position !== "sticky") {
    disclosure.open = false;
  }
  const items = [...toc.querySelectorAll('a[href^="#"]')]
    .map((link) => {
      const id = decodeURIComponent(link.hash.slice(1));
      const heading = document.getElementById(id);
      return heading ? { heading, link } : null;
    })
    .filter(Boolean);

  let activeLink = null;
  let framePending = false;

  // APlayer 自带的平滑滚动会接管全页锚点，但无法正确解析中文 hash。
  // 在捕获阶段由本站目录先完成跳转，避免音乐页面的目录链接失效。
  toc.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
    if (!link || !toc.contains(link)) return;

    let id;
    try {
      id = decodeURIComponent(link.hash.slice(1));
    } catch {
      return;
    }
    const heading = document.getElementById(id);
    if (!heading) return;

    event.preventDefault();
    event.stopPropagation();
    // 窄屏的目录位于正文前，先收起再定位，避免收起时改变目标位置。
    if (getComputedStyle(toc).position !== "sticky") disclosure.open = false;
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    heading.scrollIntoView({ behavior, block: "start" });
    if (window.location.hash !== link.hash) window.history.pushState(null, "", link.hash);
    scheduleUpdate();
  }, { capture: true });

  function keepActiveLinkVisible(link) {
    if (!disclosure.open) return;
    const inset = 6;
    const linkTop = link.offsetTop;
    const linkBottom = linkTop + link.offsetHeight;
    const visibleTop = list.scrollTop + inset;
    const visibleBottom = list.scrollTop + list.clientHeight - inset;

    if (linkTop < visibleTop) {
      list.scrollTop = Math.max(0, linkTop - inset);
    } else if (linkBottom > visibleBottom) {
      list.scrollTop += linkBottom - visibleBottom;
    }
  }

  function updateActiveHeading() {
    framePending = false;
    if (!items.length) return;

    const readingLine = 132;
    let current = items[0];
    for (const item of items) {
      if (item.heading.getBoundingClientRect().top <= readingLine) {
        current = item;
      } else {
        break;
      }
    }

    if (activeLink === current.link) return;
    activeLink?.removeAttribute("aria-current");
    current.link.setAttribute("aria-current", "location");
    activeLink = current.link;
    keepActiveLinkVisible(current.link);
  }

  function scheduleUpdate() {
    if (framePending) return;
    framePending = true;
    window.requestAnimationFrame(updateActiveHeading);
  }

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate);
  disclosure.addEventListener("toggle", () => {
    if (activeLink) keepActiveLinkVisible(activeLink);
  });
  updateActiveHeading();
}
