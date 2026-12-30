import * as T from 'three'
// Four display-referred grading looks. The HUD stays outside this transform.
// Map a 32-cubed RGB lattice per zone into one filterable texture for WebGL 2.
export function grades() {
  const size = 32,
    width = size * size,
    height = 4 * size
  const pixels = new Uint8ClampedArray(width * height * 4)
  const profiles = [
    // shadow tint, highlight tint, midtone saturation, exposure, contrast
    [[-0.031, 0.012, 0.052], [0.046, 0.019, -0.032], 1.137, 0.971, 1.132],
    [[-0.04, 0.026, 0.046], [0.084, 0.042, -0.023], 1.174, 0.967, 1.16],
    [[-0.022, 0.006, 0.025], [0.069, 0.031, 0.003], 1.121, 0.977, 1.135],
    [[-0.012, 0.014, 0.052], [0.059, 0.044, 0.047], 1.14, 1.015, 1.121],
  ]
  profiles.forEach(([low, high, sat, exposure, contrast], j) => {
    for (let b = 0; b < 32; b++)
      for (let g = 0; g < 32; g++)
        for (let r = 0; r < 32; r++) {
          const rgb = [r / 31, g / 31, b / 31],
            l = 0.24 * rgb[0] + 0.67 * rgb[1] + 0.09 * rgb[2]
          const idx = 4 * (r + b * size + (g + j * size) * width)
          const mid = 4 * l * (1 - l)
          for (let c = 0; c < 3; c++) {
            let v = (l + (rgb[c] - l) * (1 + (sat - 1) * mid)) * exposure
            v = (v - 0.325) * (1 + (contrast - 1) * mid) + 0.325
            v += low[c] * (1 - l) * (1 - l) * Math.min(1, l * 8) + high[c] * l * mid
            if (v > 0.84) v = 0.84 + 0.16 * (1 - Math.exp(-7.6 * (v - 0.84)))
            pixels[idx + c] = 255 * (v + 0.009 * (1 - l))
          }
          pixels[idx + 3] = 255
        }
  })
  const tex = new T.DataTexture(new Uint8Array(pixels.buffer), width, height)
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}
