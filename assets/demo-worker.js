/*
 * demo-worker.js
 * ---------------------------------------------------------------------------
 * A reduced but logic-faithful port of Chart.js' option-resolver walk:
 *
 *   src/helpers/helpers.config.ts   (master a896869)
 *     getScope / resolveFallback / addScopes / addScopesFromKey
 *
 * Nothing from Chart.js is bundled here. The point of this file is to isolate
 * the *walk* so that an infinite loop can be terminated from the page without
 * hanging the visitor's tab. Real Chart.js would run this on the main thread.
 *
 * Modes:
 *   "buggy" -> exactly the shipped logic: no cycle detection
 *   "fixed" -> the guard proposed in chartjs/Chart.js#12636
 */

const MODE = { BUGGY: 'buggy', FIXED: 'fixed' };

// The option scopes the resolver would search, flattened to the one object that
// matters for this repro: the `options` object from the issue.
const scopes = [
  {
    font: { _fallback: 'b' },
    b: { _fallback: 'c' },
    c: { _fallback: 'b' }
  }
];

// --- ported from helpers.config.ts -----------------------------------------

function resolveFallback(fallback) {
  return typeof fallback === 'function' ? fallback() : fallback;
}

function getScope(key, parent) {
  if (key === true) return parent;
  if (typeof key === 'string') return parent[key];
  return undefined;
}

function addScopes(set, parentScopes, key, parentFallback) {
  for (const parent of parentScopes) {
    const scope = getScope(key, parent);
    if (Array.isArray(scope)) {
      continue;
    }
    if (scope) {
      set.add(scope);
      const fallback = resolveFallback(scope._fallback);
      if (typeof fallback !== 'undefined' && fallback !== key && fallback !== parentFallback) {
        return fallback;
      }
    }
  }
  return false;
}

function addScopesFromKey(set, allScopes, key, parentFallback, mode) {
  const visited = new Set();
  let iterations = 0;
  let lastPost = Date.now();

  while (key) {
    iterations++;

    if (mode === MODE.FIXED) {
      if (visited.has(key)) {
        const chain = [...visited, key].join(' -> ');
        throw new Error('Circular _fallback detected: ' + chain);
      }
      visited.add(key);
    }

    key = addScopes(set, allScopes, key, parentFallback);

    // progress reporting only; the buggy mode never terminates on its own.
    // throttled by time so the message queue does not become the bottleneck.
    const now = Date.now();
    if (now - lastPost >= 120) {
      lastPost = now;
      self.postMessage({ type: 'progress', iterations });
    }
  }

  return { iterations, key };
}

// --- worker plumbing -------------------------------------------------------

self.onmessage = (event) => {
  const mode = event.data && event.data.mode === MODE.FIXED ? MODE.FIXED : MODE.BUGGY;
  const set = new Set();
  const started = Date.now();

  try {
    // Mirrors createSubResolver(): resolving `font` with a fallback of `b`.
    // `parentFallback` is pinned to the key being resolved for the whole walk.
    const result = addScopesFromKey(set, scopes, 'font', 'font', mode);
    self.postMessage({
      type: 'done',
      mode,
      iterations: result.iterations,
      endKey: String(result.key),
      ms: Date.now() - started
    });
  } catch (err) {
    self.postMessage({
      type: 'threw',
      mode,
      message: String(err && err.message ? err.message : err),
      ms: Date.now() - started
    });
  }
};
