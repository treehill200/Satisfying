export type ToyCategory =
  | 'tactile'
  | 'fluids'
  | 'cleaning'
  | 'organizing'
  | 'cutting'
  | 'drawing'
  | 'particles'
  | 'physics'
  | 'mechanical'
  | 'nature';

export type Energy = 'calm' | 'focused' | 'playful' | 'chaotic';

export interface PointerInfo {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  pressure: number;
  type: string;
  down: boolean;
}

export interface SettingSpec {
  key: string;
  label: string;
  type: 'range' | 'select' | 'toggle';
  min?: number;
  max?: number;
  step?: number;
  default: number | string | boolean;
  options?: { value: string; label: string }[];
}

export type SettingValues = Record<string, number | string | boolean>;

export interface SoundApi {
  /** Play a named procedural sound. Pitch is auto-jittered. */
  play(
    name: SfxName,
    opts?: { pitch?: number; volume?: number; pan?: number }
  ): void;
  enabled: boolean;
}

export type SfxName =
  | 'pop'
  | 'click'
  | 'tap'
  | 'thud'
  | 'snap'
  | 'tear'
  | 'slice'
  | 'squish'
  | 'splash'
  | 'drip'
  | 'whoosh'
  | 'spray'
  | 'scrape'
  | 'sand'
  | 'chime'
  | 'ding'
  | 'crack'
  | 'crumble'
  | 'boing'
  | 'clack'
  | 'key'
  | 'zip'
  | 'ratchet'
  | 'success'
  | 'sparkle'
  | 'bubble'
  | 'swoosh';

export interface ToyEnv {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** CSS pixel size of the play area (canvas is DPR-scaled internally). */
  width: number;
  height: number;
  dpr: number;
  theme: 'light' | 'dark';
  /** 0.35 .. 1 particle/detail multiplier from the quality setting. */
  quality: number;
  reducedMotion: boolean;
  settings: SettingValues;
  sound: SoundApi;
  /** Report a meaningful user interaction (counters, played state). */
  interact(): void;
  /** Trigger a small success celebration in the player chrome. */
  complete(message?: string): void;
  /** Announce for screen readers / sound captions ("pop", "water flowing"). */
  caption(text: string): void;
  setCursor(cursor: string): void;
  vibrate(ms: number): void;
}

export interface ToyInstance {
  update(dt: number, t: number): void;
  render(): void;
  pointerDown?(p: PointerInfo): void;
  pointerMove?(p: PointerInfo): void;
  pointerUp?(p: PointerInfo): void;
  wheel?(deltaY: number, x: number, y: number): void;
  keyDown?(key: string): boolean | void;
  resize?(w: number, h: number): void;
  settingChanged?(key: string, value: number | string | boolean): void;
  themeChanged?(theme: 'light' | 'dark'): void;
  reset(): void;
  randomize(): void;
  destroy?(): void;
}

export interface ToyModule {
  settings: SettingSpec[];
  create(env: ToyEnv): ToyInstance;
}

export interface ToyMeta {
  id: string;
  name: string;
  description: string;
  instructions: string;
  category: ToyCategory;
  energy: Energy;
  /** Emoji used on cards + previews. */
  icon: string;
  /** Accent hue 0-360 for the card/preview art. */
  hue: number;
  /** Accessible description of the canvas scene. */
  a11y: string;
  cursor?: string;
  screenshot?: boolean;
  load(): Promise<{ default: ToyModule }>;
}
