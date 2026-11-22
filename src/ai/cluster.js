/**
 * Behaviour clustering: k-means (k-means++ init, best of several seeded restarts) over each
 * household's normalised daily load shape plus a weekend/weekday ratio. Quality is reported
 * as the mean silhouette score; clusters are named from their centroid's shape.
 */
import { mulberry32 } from '../sim/random'

const dist2 = (a, b) => a.reduce((s, v, k) => s + (v - b[k]) ** 2, 0)

function kmeansOnce(points, k, rnd, iterations = 50) {
  // k-means++ seeding
  const centroids = [points[Math.floor(rnd() * points.length)].slice()]
  while (centroids.length < k) {
    const d = points.map((p) => Math.min(...centroids.map((c) => dist2(p, c))))
    const total = d.reduce((a, b) => a + b, 0)
    let pick = rnd() * total
    let idx = 0
    while (idx < d.length - 1 && (pick -= d[idx]) > 0) idx++
    centroids.push(points[idx].slice())
  }
  let labels = new Array(points.length).fill(0)
  for (let it = 0; it < iterations; it++) {
    const next = points.map((p) => {
      let best = 0
      for (let c = 1; c < k; c++) if (dist2(p, centroids[c]) < dist2(p, centroids[best])) best = c
      return best
    })
    const moved = next.some((l, i) => l !== labels[i])
    labels = next
    for (let c = 0; c < k; c++) {
      const members = points.filter((_, i) => labels[i] === c)
      if (members.length) centroids[c] = members[0].map((_, j) => members.reduce((s, m) => s + m[j], 0) / members.length)
    }
    if (!moved && it > 0) break
  }
  const inertia = points.reduce((s, p, i) => s + dist2(p, centroids[labels[i]]), 0)
  return { labels, centroids, inertia }
}

export function kmeans(points, k, { seed = 7, restarts = 12 } = {}) {
  const rnd = mulberry32(seed)
  let best = null
  for (let r = 0; r < restarts; r++) {
    const run = kmeansOnce(points, k, rnd)
    if (!best || run.inertia < best.inertia) best = run
  }
  return best
}

/** Mean silhouette coefficient (−1…1). Singletons score 0, per Rousseeuw. */
export function silhouette(points, labels) {
  const k = Math.max(...labels) + 1
  const d = (a, b) => Math.sqrt(dist2(a, b))
  const scores = points.map((p, i) => {
    const own = points.filter((_, j) => j !== i && labels[j] === labels[i])
    if (!own.length) return 0
    const a = own.reduce((s, q) => s + d(p, q), 0) / own.length
    let b = Infinity
    for (let c = 0; c < k; c++) {
      if (c === labels[i]) continue
      const other = points.filter((_, j) => labels[j] === c)
      if (other.length) b = Math.min(b, other.reduce((s, q) => s + d(p, q), 0) / other.length)
    }
    return b === Infinity ? 0 : (b - a) / Math.max(a, b)
  })
  return scores.reduce((a, b) => a + b, 0) / scores.length
}

/** Name a cluster from its centroid: first 24 dims are the hourly shape (mean 1), last is 2 × weekend/weekday ratio. */
export function nameCentroid(centroid) {
  const shape = centroid.slice(0, 24)
  const weekend = centroid[24] / 2
  const peak = shape.indexOf(Math.max(...shape))
  const peakiness = Math.max(...shape) / (shape.reduce((a, b) => a + b, 0) / 24)
  if (weekend > 1.2) return 'Weekend surgers'
  if (peakiness < 1.5) return 'Round-the-clock steady'
  if (peak >= 5 && peak <= 10) return 'Morning peakers'
  if (peak >= 11 && peak <= 16) return 'Daytime users'
  if (peak >= 17 && peak <= 21) return 'Evening peakers'
  return 'Night owls'
}

/** Majority-label purity of clusters against a reference labelling (validation only). */
export function purity(labels, reference) {
  const groups = new Map()
  labels.forEach((l, i) => {
    if (!groups.has(l)) groups.set(l, new Map())
    const m = groups.get(l)
    m.set(reference[i], (m.get(reference[i]) || 0) + 1)
  })
  let hit = 0
  groups.forEach((m) => { hit += Math.max(...m.values()) })
  return hit / labels.length
}

/** First two principal components (power iteration with deflation) — for plotting clusters. */
export function pca2(points) {
  const n = points.length
  const dim = points[0].length
  const mean = Array.from({ length: dim }, (_, j) => points.reduce((s, p) => s + p[j], 0) / n)
  const X = points.map((p) => p.map((v, j) => v - mean[j]))
  const cov = Array.from({ length: dim }, (_, a) => Array.from({ length: dim }, (_, b) => X.reduce((s, r) => s + r[a] * r[b], 0) / (n - 1)))
  const comps = []
  for (let c = 0; c < 2; c++) {
    let v = Array.from({ length: dim }, (_, j) => 1 / Math.sqrt(dim) + j * 1e-3)
    for (let it = 0; it < 200; it++) {
      const w = cov.map((row) => row.reduce((s, x, j) => s + x * v[j], 0))
      const norm = Math.sqrt(w.reduce((s, x) => s + x * x, 0)) || 1
      v = w.map((x) => x / norm)
    }
    const lambda = cov.map((row) => row.reduce((s, x, j) => s + x * v[j], 0)).reduce((s, x, j) => s + x * v[j], 0)
    comps.push({ v, lambda })
    for (let a = 0; a < dim; a++) for (let b = 0; b < dim; b++) cov[a][b] -= lambda * v[a] * v[b]
  }
  const total = X.reduce((s, r) => s + r.reduce((t, x) => t + x * x, 0), 0) / (n - 1)
  return {
    coords: X.map((r) => comps.map(({ v }) => r.reduce((s, x, j) => s + x * v[j], 0))),
    explained: comps.map(({ lambda }) => lambda / (total || 1)),
  }
}
