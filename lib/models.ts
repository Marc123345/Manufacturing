import versions from './model-versions.json';
export type ModelName = keyof typeof versions;
/** Cache-busted URL of a compressed model; the loader fetches the .gz copy. */
export const modelUrl = (name: ModelName) => `/models/${name}.glb?v=${versions[name]}`;
export const fetchUrl = (url: string) => { const [p, q] = url.split('?'); return `${p}.gz${q ? `?${q}` : ''}`; };
export const HERO_MODELS: ModelName[] = ['impeller-finished'];
export const LATER_MODELS: ModelName[] = ['impeller-raw', 'metal-grains', 'robotic-assembly', 'rotary-platform', 'forge-m1', 'manufacturing-facility', 'industrial-environment', 'material-specimen'];
