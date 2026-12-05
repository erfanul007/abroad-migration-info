import "@testing-library/jest-dom";

// jsdom lacks ResizeObserver, which Radix floating content (tooltips) measures with.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
