/* site.js — copy buttons + the resolver demo. No dependencies. */
(function () {
  'use strict';

  /* ---------------- copy-to-clipboard on code blocks ---------------- */

  function wireCopy() {
    document.querySelectorAll('.code-block').forEach(function (block) {
      var code = block.querySelector('pre code');
      if (!code) return;

      var btn = document.createElement('button');
      btn.className = 'copy';
      btn.type = 'button';
      btn.textContent = 'copy';
      block.appendChild(btn);

      btn.addEventListener('click', function () {
        var text = code.innerText;
        var done = function () {
          btn.textContent = 'copied';
          btn.classList.add('done');
          setTimeout(function () {
            btn.textContent = 'copy';
            btn.classList.remove('done');
          }, 1600);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, fallback);
        } else {
          fallback();
        }

        function fallback() {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); done(); } catch (e) { /* noop */ }
          document.body.removeChild(ta);
        }
      });
    });
  }

  /* ---------------- resolver demo ---------------- */

  var TIME_BUDGET = { buggy: 2200, fixed: 4000 };

  function initDemo() {
    var root = document.querySelector('[data-demo]');
    if (!root) return;

    var out = root.querySelector('.out');
    var btnBuggy = root.querySelector('[data-run="buggy"]');
    var btnFixed = root.querySelector('[data-run="fixed"]');
    if (!out || !btnBuggy || !btnFixed) return;

    var worker = null;
    var progressLine = null;
    var lastProgress = 0;
    var runStart = 0;

    function line(text, cls) {
      var el = document.createElement('span');
      el.className = 'ln' + (cls ? ' ' + cls : '');
      el.textContent = text;
      out.appendChild(el);
      out.scrollTop = out.scrollHeight;
      return el;
    }

    function stamp() {
      var t = runStart ? (performance.now() - runStart) / 1000 : 0;
      return '[' + t.toFixed(3).padStart(6, ' ') + 's] ';
    }

    function setBusy(busy) {
      btnBuggy.disabled = busy;
      btnFixed.disabled = busy;
    }

    function teardown() {
      if (worker) {
        worker.terminate();
        worker = null;
      }
      progressLine = null;
    }

    function run(mode) {
      teardown();
      out.textContent = '';
      lastProgress = 0;
      runStart = performance.now();
      setBusy(true);

      line(stamp() + (mode === 'buggy'
        ? 'addScopesFromKey(scopes, key="font", parentFallback="font")   // no guard'
        : 'addScopesFromKey(scopes, key="font", parentFallback="font")   // visited-set guard'), 'm-dim');
      line(stamp() + 'worker started (tab stays responsive)', 'm-dim');

      var timedOut = false;
      var budget = TIME_BUDGET[mode] || 2500;

      try {
        worker = new Worker('/assets/demo-worker.js');
      } catch (e) {
        line('Could not start worker: ' + e.message, 'm-err');
        setBusy(false);
        return;
      }

      var watchdog = setTimeout(function () {
        timedOut = true;
        if (worker) { worker.terminate(); worker = null; }
        line(stamp() + 'terminate() — no return value after ' + (budget / 1000).toFixed(1) + ' s', 'm-warn');
        line('', '');
        line('VERDICT  infinite loop confirmed: the walk never leaves the b ⇄ c ring.', 'm-err');
        line('In a browser this is the main thread. In SSR it is a pinned CPU core.', 'm-dim');
        setBusy(false);
      }, budget);

      worker.onmessage = function (ev) {
        var d = ev.data || {};

        if (d.type === 'progress') {
          lastProgress = d.iterations;
          if (!progressLine) {
            progressLine = line(stamp() + 'still spinning — ' + d.iterations.toLocaleString() + ' iterations', 'm-warn');
          } else {
            progressLine.textContent = stamp() + 'still spinning — ' + d.iterations.toLocaleString() + ' iterations';
            out.scrollTop = out.scrollHeight;
          }
          return;
        }

        clearTimeout(watchdog);
        if (worker) { worker.terminate(); worker = null; }

        if (d.type === 'threw') {
          line(stamp() + 'thrown after ' + d.ms + ' ms — guest code stopped itself', 'm-dim');
          line('');
          line('Error: ' + d.message, 'm-ok');
          line('');
          line('VERDICT  bounded: the config is rejected, the caller gets a message.', 'm-ok');
          if (lastProgress) {
            line('(buggy run had already passed ' + lastProgress.toLocaleString() + ' iterations before it was killed)', 'm-dim');
          }
        } else if (d.type === 'done') {
          line(stamp() + 'returned key=' + d.endKey + ' after ' + d.iterations + ' iteration(s), ' + d.ms + ' ms', 'm-hl');
          line('VERDICT  terminated without a guard — unexpected for this config.', 'm-warn');
        }

        setBusy(false);
      };

      worker.onerror = function (e) {
        clearTimeout(watchdog);
        line('worker error: ' + (e.message || 'unknown'), 'm-err');
        setBusy(false);
      };

      worker.postMessage({ mode: mode });
    }

    btnBuggy.addEventListener('click', function () { run('buggy'); });
    btnFixed.addEventListener('click', function () { run('fixed'); });
  }

  /* ---------------- boot ---------------- */

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { wireCopy(); initDemo(); });
  } else {
    wireCopy();
    initDemo();
  }
})();
