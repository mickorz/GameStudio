export function scorebook() {
  const key = 'run2046.endless.1'
  let storage
  try {
    storage = localStorage
  } catch {}
  let entries = [],
    last = null,
    active = false,
    persisted = true
  function merge() {
    let list = []
    try {
      list = JSON.parse(storage.getItem(key) || '[]')
    } catch {}
    if (!Array.isArray(list)) list = []
    const valid = list.filter(
      (e) =>
        e &&
        typeof e.id === 'string' &&
        Number.isSafeInteger(e.points) &&
        Number.isSafeInteger(e.meters) &&
        Number.isSafeInteger(e.at),
    )
    entries = [...new Map([...valid, ...entries].map((e) => [e.id, e])).values()]
      .sort((a, b) => b.points - a.points || a.at - b.at)
      .slice(0, 10)
  }
  merge()
  return {
    storage,
    get personal() {
      return entries[0]?.points || 0
    },
    get ranks() {
      merge()
      return entries
    },
    get last() {
      return last
    },
    get persisted() {
      return persisted
    },
    start() {
      active = false
      last = null
      merge()
    },
    move() {
      active = true
    },
    target(points) {
      return entries.findLast((row) => row.points > points)?.points
    },
    finish(run) {
      if (!active) return
      active = false
      merge()
      const id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
      last = {
        id,
        points: run.points,
        meters: run.distance,
        at: Date.now(),
        record: run.points > this.personal,
      }
      entries.push(last)
      merge()
      try {
        storage.setItem(key, JSON.stringify(entries))
        persisted = true
      } catch {
        persisted = false
      }
    },
  }
}
