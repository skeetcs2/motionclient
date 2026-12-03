/**
 * Hero background recipe ("creation of adam", 21st.dev community ASCII recipe).
 * Owner-requested changes vs. the original: finer grid (cellSize 9 → 4), softer blur layer and contrast
 * so the painting stays recognisable.
 * Rendered by app/components/ascii-art.tsx. Source image: Michelangelo, "The Creation of Adam"
 * (public domain, Wikimedia Commons), cropped to the hands — /public/art/creation-of-adam.jpg.
 */
export const ASCII_RECIPE = {
  renderMode: "dither",
  bgMode: "blur",
  bgBlur: 60,
  bgOpacity: 30,
  cellSize: 4,
  coverage: 100,
  invert: false,
  styleBlend: "source-over",
  charSet: "standard",
  customChars: "",
  brightness: 0,
  contrast: 125,
  edgeEmphasis: 0,
  density: 20,
  toneCurve: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
  tint: "#3ca6ff",
  tintOpacity: 0,
  overlayBlend: "multiply",
  saturation: 100,
  grayscale: 0,
  blurType: "off",
  blurAmount: 35,
  pfx: {
    vignette: { enabled: false, intensity: 38 },
    scanLines: { enabled: false, intensity: 40 },
    chromatic: { enabled: false, intensity: 15 },
    bloom: { enabled: false, intensity: 25 },
    filmGrain: { enabled: false, intensity: 30 },
    glitch: { enabled: false, intensity: 20 },
    pixelate: { enabled: false, intensity: 15 },
    halftone: { enabled: false, intensity: 20 },
    filmDust: { enabled: false, intensity: 20 },
  },
  animated: true,
  animStyle: "pulse",
  animSpeed: { enabled: true, intensity: 100 },
  animIntensity: { enabled: true, intensity: 60 },
  lights: { enabled: false, points: [] as { x: number; y: number; radius: number; intensity: number }[] },
  mask: { enabled: false, invert: false, dataUrl: null as string | null },
} as const;

export type AsciiRecipe = typeof ASCII_RECIPE;
