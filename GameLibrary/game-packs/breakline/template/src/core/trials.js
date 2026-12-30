import { zone } from '../world/world.js'
// All runs use the same forces and scoring clock. A skill is a second, independent objective.
export const types = [
  ['双索远航', 'm', [110, 173, 226], '只计前两根索，延迟换索飞得更远'],
  ['换手穿街', '次', [1, 3, 6], '转向另一侧楼面，让双手交替挂索'],
  ['贴地掠影', 'm', [25, 72, 148], '低于 48 米时累计飞行距离'],
  ['深谷回升', 'm', [9, 23, 41], '先下潜再拉起，争取更大的回升高度'],
  ['无碰穿行', 'm', [105, 220, 408], '避开墙面，连续无碰撞飞行'],
  ['松索滑翔', 'm', [20, 43, 63], '主动松手滑行，接回下一索才计距离'],
  ['七秒闪接', '索', [3, 5, 7], '前 7 秒换楼挂索，每次至少飞 12 米'],
  ['空中转弯', '°', [60, 155, 285], '同向转弯，撞墙或反向后重新累计'],
]
export const iconSkills = [3, 1, 4, 2, 5, 0, 7, 6, 7, 2, 5, 6]
const regions = [2, 4, 1, 5, 0, 3, 7, 5, 1, 4, 2, 0, 4, 0, 3, 1, 7, 5, 6, 3, 4, 6, 0, 1, 7]
export function routeId(home) {
  return home.view != null ? 25 + home.view : zone(home.x, home.z)
}
export const typeAt = (id) => (id < 25 ? regions[id] : iconSkills[id - 25])
const localGoals = {
  3: [14, 25, 36],
  32: [2, 4, 5],
  33: [45, 95, 175],
  34: [28, 64, 104],
  35: [12, 26, 41],
  36: [2, 3, 5],
}
export const goalsAt = (id) => localGoals[id] || types[typeAt(id)][2]
export function rank(id, value) {
  const goals = goalsAt(id)
  return value >= goals[2] ? 3 : value >= goals[1] ? 2 : value >= goals[0] ? 1 : 0
}
export function run(home) {
  let id = routeId(home)
  return {
    id,
    type: typeAt(id),
    value: 0,
    lastY: null,
    prev: null,
    dist: 0,
    hits: 0,
    clean: 0,
    lastGrip: -1,
    building: -1,
    hand: 0,
    air: null,
    signed: 0,
    anchorAt: -50,
  }
}
export function letGo(a, g) {
  if (g.hook && g.phase === 'air' && g.hook.time >= 0.32) a.air = g.meters
}
export function sample(a, g) {
  if (a.lastY == null) {
    a.lastY = g.home.y + 1
    a.prev = g.course
  }
  const delta = Math.max(0, g.meters - a.dist),
    impact = g.hits !== a.hits
  let fresh = g.hook && a.lastGrip !== g.chain
  if (fresh) a.lastGrip = g.chain
  let valid = fresh && a.building !== g.hook.id && g.meters - a.anchorAt >= 12
  switch (a.type) {
    case 0:
      if (g.chain <= 2) a.value = g.meters
      break
    case 1:
      if (valid && a.hand !== 0 && a.hand !== g.hook.side) a.value++
      break
    case 2:
      if (g.y < 48 && g.phase === 'air') a.value += delta
      break
    case 3:
      a.lastY = Math.min(a.lastY, g.y)
      a.value = Math.max(a.value, g.y - a.lastY)
      break
    case 4:
      a.clean = impact ? 0 : a.clean + delta
      a.value = Math.max(a.value, a.clean)
      break
    case 5:
      if (impact) a.air = null
      if (fresh && a.air != null) {
        a.value = Math.max(a.value, g.meters - a.air)
        a.air = null
      }
      break
    case 6:
      if (g.age <= 7 && valid) a.value++
      break
    case 7: {
      const d = (Math.atan2(Math.sin(g.course - a.prev), Math.cos(g.course - a.prev)) * 180) / Math.PI
      if (impact || g.wall > 0) a.signed = 0
      else if (Math.abs(g.turn) > 0.13) a.signed = a.signed * d < 0 ? d : a.signed + d
      a.value = Math.max(a.value, Math.abs(a.signed))
    }
  }
  if (valid) {
    a.anchorAt = g.meters
    a.building = g.hook.id
    a.hand = g.hook.side
  }
  a.dist = g.meters
  a.hits = g.hits
  a.prev = g.course
}
// Seven-day logbook. A new pair of disciplines every week, no forced chain.
export function season(ms = Date.now()) {
  const week = Math.floor((ms + 8 * 3600000 + 3 * 86400000) / 604800000)
  return { week, first: week % 8, second: (week + 3) % 8 }
}
export function recordFlight(log, a, cycle) {
  const result = Math.floor(a.value),
    old = log.pb[a.id] || 0
  if (result > old) log.pb[a.id] = result
  if (cycle.week !== log.week) {
    log.week = cycle.week
    log.won = []
  }
  if (
    (a.type === cycle.first || a.type === cycle.second) &&
    rank(a.id, result) >= 2 &&
    !log.won.includes(a.type)
  )
    log.won.push(a.type)
  if (log.won.length === 2 && log.lastAward !== cycle.week) {
    log.trophies++
    log.lastAward = cycle.week
  }
  return rank(a.id, result) > rank(a.id, old)
}
export function badgeTotal(log) {
  return Object.entries(log.pb).reduce((n, [id, value]) => n + rank(+id, value), 0)
}
