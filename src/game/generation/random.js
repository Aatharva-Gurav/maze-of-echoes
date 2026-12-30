export function newSeed(previous) {
  const value = crypto.getRandomValues(new Uint32Array(1))[0]
  return value === previous ? (value + 1) >>> 0 : value
}

export function parseSeed(value) {
  if (!/^\d{1,10}$/.test(String(value)) || Number(value) > 0xffffffff)
    throw new Error('Enter a whole number from 0 to 4294967295.')
  return Number(value)
}

// Mulberry32. A fresh stream for each layout keeps rendering independent of generation.
export function randomStream(seed) {
  let state = seed
  function random() {
    state = (state + 0x6d2b79f5) >>> 0
    let n = Math.imul(state ^ (state >>> 15), state | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[items[i], items[j]] = [items[j], items[i]]
    }
    return items
  }
  return { random, shuffle }
}
