// Short original two-oscillator cues, mixed locally.
const riffs = {
  tab: [
    [654, 981, 0.053, 0, 0.073],
    [1175, 1046, 0.045, 0.039, 0.04],
  ],
  back: [[783, 523, 0.085, 0, 0.056]],
  menu: [
    [392, 587, 0.09, 0, 0.065],
    [784, 988, 0.08, 0.061, 0.04],
  ],
  new: [
    [262, 99, 0.14, 0, 0.17],
    [440, 660, 0.085, 0.037, 0.076],
    [880, 1320, 0.094, 0.108, 0.044],
  ],
  grab: [
    [225, 76, 0.097, 0, 0.19],
    [1220, 690, 0.051, 0.008, 0.069],
  ],
  throw: [
    [350, 932, 0.112, 0, 0.067],
    [708, 1640, 0.13, 0.034, 0.043],
  ],
  land: [
    [146, 49, 0.24, 0, 0.19],
    [311, 165, 0.147, 0.052, 0.077],
  ],
  rank: [
    [659, 662, 0.12, 0, 0.067],
    [988, 992, 0.16, 0.076, 0.062],
    [1318, 1324, 0.2, 0.148, 0.058],
  ],
  record: [
    [392, 440, 0.1, 0, 0.067],
    [523, 530, 0.14, 0.071, 0.061],
    [784, 790, 0.162, 0.142, 0.055],
    [1047, 1050, 0.34, 0.224, 0.065],
  ],
}

export function sound(context, bus, name) {
  if (context && bus && riffs[name]) {
    for (const [first, end, duration, delay, volume] of riffs[name]) {
      const at = context.currentTime + delay,
        o = context.createOscillator(),
        a = context.createGain()
      o.type = first > 850 ? 'sine' : 'triangle'
      o.frequency.setValueAtTime(first, at)
      o.frequency.exponentialRampToValueAtTime(end, at + duration)
      a.gain.setValueAtTime(0.0001, at)
      a.gain.linearRampToValueAtTime(volume, at + 0.004)
      a.gain.exponentialRampToValueAtTime(0.0001, at + duration)
      o.connect(a)
      a.connect(bus)
      o.start(at)
      o.stop(at + duration + 0.02)
      o.onended = () => {
        o.disconnect()
        a.disconnect()
      }
    }
  }
}

const motion = matchMedia('(prefers-reduced-motion: reduce)')

export function accent(id, frames, duration = 215) {
  const node = document.getElementById(id)
  !motion.matches &&
    node?.animate &&
    node.animate(frames, {
      duration,
      easing: 'cubic-bezier(.14,.72,.32,1)',
    })
}

export function burst(name) {
  if (name === 'grab' || name === 'throw') {
    const release = name === 'throw'
    accent(
      'flash',
      [
        {
          transform: 'scaleY(.1)',
          opacity: 0,
        },
        {
          transform: 'scaleY(1)',
          opacity: 0.94,
          offset: 0.23,
        },
        {
          transform: 'scaleY(.2)',
          opacity: 0,
        },
      ],
      260,
    )
    accent('hook', [
      {
        transform: 'scale(.86)',
      },
      {
        transform: release ? 'scale(1.13)' : 'scale(1.06)',
      },
      {
        transform: 'scale(1)',
      },
    ])
    release ||
      accent('mark', [
        {
          scale: '1.8',
          opacity: 0.48,
        },
        {
          scale: '1',
          opacity: 1,
        },
      ])
  } else if (name === 'rank') {
    accent(
      'quest',
      [
        {
          scale: '1.08',
          background: '#ff0050',
        },
        {
          scale: '1',
        },
      ],
      340,
    )
  } else if (name === 'menu' || name === 'land' || name === 'record') {
    accent(
      'panel',
      [
        {
          opacity: 0.5,
          clipPath: 'inset(0 0 77% 0)',
        },
        {
          opacity: 1,
          clipPath: 'inset(0)',
        },
      ],
      168,
    )
    accent(
      'numbers',
      [
        {
          opacity: 0.2,
          translate: '-12px 0',
        },
        {
          opacity: 1,
          translate: '0 0',
        },
      ],
      295,
    )
    name === 'record' &&
      accent(
        'headline',
        [
          {
            scale: '1.13',
            color: '#ff0050',
          },
          {
            scale: '1',
            color: '#daff00',
          },
        ],
        460,
      )
  } else {
    name === 'new' || name === 'back'
      ? accent(
          'wash',
          [
            {
              opacity: 0.13,
            },
            {
              opacity: 1,
            },
          ],
          315,
        )
      : name === 'tab' &&
        accent(
          'places',
          [
            {
              opacity: 0.18,
              clipPath: 'inset(0 0 0 34%)',
            },
            {
              opacity: 1,
              clipPath: 'inset(0)',
            },
          ],
          180,
        )
  }
}
