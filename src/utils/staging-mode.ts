export const stagingShowcase = () =>
  typeof document !== 'undefined' && document.querySelector('meta[name="yh-environment"]')?.getAttribute('content') === 'staging';
