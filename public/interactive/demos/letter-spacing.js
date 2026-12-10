export function mount(demo, signal) {
  const controls = demo.querySelector("fieldset");
  const spacing = controls.querySelector('[name="spacing"]');
  const size = controls.querySelector('[name="size"]');
  const text = controls.querySelector('[name="text"]');
  const spacingValue = demo.querySelector("[data-spacing-value]");
  const sizeValue = demo.querySelector("[data-size-value]");
  const cssLength = demo.querySelector("[data-css-length]");
  const samples = demo.querySelectorAll("[data-sample]");

  function updateSpacing() {
    const value = spacing.valueAsNumber;
    const percent = `${value > 0 ? "+" : ""}${value}%`;
    const length = `${Number((value / 100).toFixed(3))}em`;
    demo.style.setProperty("--demo-spacing", length);
    spacingValue.textContent = percent;
    cssLength.textContent = length;
    spacing.setAttribute("aria-valuetext", percent);
  }

  function updateSize() {
    const pixels = `${size.value}px`;
    demo.style.setProperty("--demo-size", pixels);
    sizeValue.textContent = pixels;
    size.setAttribute("aria-valuetext", `${size.value} 像素`);
  }

  function updateText() {
    for (const sample of samples) sample.textContent = text.value;
  }

  spacing.addEventListener("input", updateSpacing, { signal });
  size.addEventListener("input", updateSize, { signal });
  text.addEventListener("input", updateText, { signal });
  controls.querySelector("button").addEventListener("click", () => {
    for (const input of [spacing, size, text]) input.value = input.defaultValue;
    updateSpacing();
    updateSize();
    updateText();
  }, { signal });

  signal.addEventListener("abort", () => { controls.disabled = true; }, { once: true });
  controls.disabled = false;
}
