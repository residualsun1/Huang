const modules = new Map();
const demosDirectory = new URL("../demos/", import.meta.url);

function loadModule(demo) {
  const type = demo.getAttribute("type");
  const source = demo.dataset.module;
  if (!source || !/^[a-z][a-z0-9-]*$/.test(type ?? "")) return;

  const url = new URL(source, import.meta.url);
  if (url.origin !== demosDirectory.origin || url.pathname !== `${demosDirectory.pathname}${type}.js`) return;

  if (!modules.has(url.href)) {
    const module = import(url.href).catch((error) => {
      modules.delete(url.href);
      throw error;
    });
    modules.set(url.href, module);
  }
  return modules.get(url.href);
}

const observer = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    observer.unobserve(target);
    void target.activate();
  }
}, { rootMargin: "160px 0px" }) : null;

class DesignDemo extends HTMLElement {
  #activation;

  connectedCallback() {
    if (!this.hasAttribute("data-module")) return;
    if (observer) observer.observe(this);
    else void this.activate();
  }

  disconnectedCallback() {
    observer?.unobserve(this);
    this.#activation?.abort();
    this.#activation = undefined;
  }

  async activate() {
    if (!this.isConnected || this.#activation) return;
    const { signal } = this.#activation = new AbortController();

    try {
      const module = await loadModule(this);
      if (!signal.aborted) module?.mount(this, signal);
    } catch (error) {
      // The initial example and CSS remain readable if the module cannot run.
      console.warn("交互演示加载失败", error);
    }
  }
}

customElements.define("design-demo", DesignDemo);
