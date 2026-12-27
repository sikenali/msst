export function computeOmissions(history: number[][], range: number): Map<number, number> {
  const m = new Map<number, number>()
  for (let n = 1; n <= range; n++) {
    let miss = 0
    for (const draw of history) {
      if (draw.includes(n)) break
      miss++
    }
    m.set(n, miss)
  }
  return m
}
