const language = new URLSearchParams(location.search).get('lang') === 'en' ? 1 : 0
import copy from '../copy.json'
export function tr(id, params = {}) {
  return (copy[id][language] ?? copy[id][0]).replace(/\{(\w+)\}/g, (_, k) => String(params[k]))
}
