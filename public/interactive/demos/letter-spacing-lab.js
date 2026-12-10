export function mount(demo, signal) {
  const controls = demo.querySelector("fieldset");
  const spacing = controls.querySelector('[name="spacing"]');
  const size = controls.querySelector('[name="size"]');
  const text = controls.querySelector('[name="text"]');
  const spacingValues = demo.querySelectorAll("[data-spacing-value]");
  const sizeValue = demo.querySelector("[data-size-value]");
  const pixelValue = demo.querySelector("[data-pixel-value]");
  const samples = demo.querySelectorAll("[data-sample]");
  const theme = demo.querySelector('[data-action="theme"]');
  const chips = {
    spacing: controls.querySelectorAll('[data-action="spacing"]'),
    weight: controls.querySelectorAll('[data-action="weight"]'),
    text: controls.querySelectorAll('[data-action="text"]'),
  };

  function select(group, value) {
    for (const button of chips[group]) button.setAttribute("aria-pressed", String(button.value === value));
  }

  function updateMetrics() {
    const value = spacing.valueAsNumber;
    const fontSize = size.valueAsNumber;
    const ratio = value / 100;
    const percent = `${value > 0 ? "+" : ""}${value}%`;
    demo.style.setProperty("--demo-spacing", `${Number(ratio.toFixed(3))}em`);
    demo.style.setProperty("--demo-size", `${fontSize}px`);
    for (const label of spacingValues) label.textContent = percent;
    sizeValue.textContent = `${fontSize} px`;
    pixelValue.textContent = `${(value * fontSize / 100).toFixed(2)} px`;
    spacing.setAttribute("aria-valuetext", percent);
    size.setAttribute("aria-valuetext", `${fontSize} 像素`);
    select("spacing", spacing.value);
  }

  function updateText() {
    for (const sample of samples) sample.textContent = text.value;
    select("text", text.value);
  }

  function updateWeight(value) {
    demo.style.setProperty("--demo-weight", value);
    select("weight", value);
  }

  function updateTheme(dark) {
    demo.dataset.preview = dark ? "dark" : "light";
    theme.setAttribute("aria-pressed", String(dark));
  }

  spacing.addEventListener("input", updateMetrics, { signal });
  size.addEventListener("input", updateMetrics, { signal });
  text.addEventListener("input", updateText, { signal });
  theme.addEventListener("click", () => updateTheme(demo.dataset.preview !== "dark"), { signal });
  controls.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    switch (button.dataset.action) {
      case "spacing":
        spacing.value = button.value;
        updateMetrics();
        break;
      case "weight":
        updateWeight(button.value);
        break;
      case "text":
        text.value = button.value;
        updateText();
        break;
      case "reset":
        for (const input of [spacing, size, text]) input.value = input.defaultValue;
        updateWeight(demo.getAttribute("font-weight"));
        updateTheme(false);
        updateMetrics();
        updateText();
        break;
    }
  }, { signal });

  signal.addEventListener("abort", () => {
    controls.disabled = true;
    theme.disabled = true;
  }, { once: true });
  updateMetrics();
  updateText();
  controls.disabled = false;
  theme.disabled = false;
}
