export const stagingShowcase = () =>
  document.querySelector('meta[name="yh-environment"]')?.getAttribute('content') === 'staging';
