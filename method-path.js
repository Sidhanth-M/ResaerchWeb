// Draws the glowing path that links the four method steps. site.js calls setup() when that note opens.
const methodPath = (() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let methodObserver = null;

  function teardownMethodPath() {
    if (methodObserver) {
      methodObserver.disconnect();
      methodObserver = null;
    }
  }

  function layoutMethodPath(container) {
    const svg = container.querySelector('.method-path');
    const panels = [...container.querySelectorAll('.highlight-panel')];
    if (!svg || panels.length < 4) return;
    const host = container.getBoundingClientRect();
    if (host.width < 10 || host.height < 10) return;

    const W = host.width;
    const H = host.height;
    const rects = panels.map(panel => {
      const r = panel.getBoundingClientRect();
      return {
        left: r.left - host.left,
        right: r.right - host.left,
        top: r.top - host.top,
        bottom: r.bottom - host.top,
        width: r.width,
        height: r.height,
      };
    });

    const ns = 'http://www.w3.org/2000/svg';
    const isDesktop = rects[1].left > rects[0].right - 20;
    const pad = 70;

    svg.setAttribute('viewBox', `0 0 ${W.toFixed(1)} ${H.toFixed(1)}`);
    for (const el of svg.querySelectorAll('filter, mask')) {
      el.setAttribute('x', String(-pad));
      el.setAttribute('y', String(-pad));
      el.setAttribute('width', (W + pad * 2).toFixed(1));
      el.setAttribute('height', (H + pad * 2).toFixed(1));
    }

    const auraG = svg.querySelector('.method-layer-aura');
    const ribbonG = svg.querySelector('.method-layer-ribbon');
    const coreG = svg.querySelector('.method-layer-core');
    const sheenG = svg.querySelector('.method-layer-sheen');
    const revealPath = svg.querySelector('.method-reveal-stroke');
    const leadSpark = svg.querySelector('.method-lead-spark');
    const flowPulse = svg.querySelector('.method-flow-pulse');

    const setLineGrad = (id, x1, y1, x2, y2, stops) => {
      const grad = svg.querySelector(`#${id}`);
      if (!grad) return;
      grad.setAttribute('x1', x1.toFixed(1));
      grad.setAttribute('y1', y1.toFixed(1));
      grad.setAttribute('x2', x2.toFixed(1));
      grad.setAttribute('y2', y2.toFixed(1));
      if (stops) {
        const stopEls = [...grad.querySelectorAll('stop')];
        stops.forEach((pct, i) => {
          if (stopEls[i]) stopEls[i].setAttribute('offset', `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`);
        });
      }
    };

    const fillLayer = (group, segments, width) => {
      group.replaceChildren(...segments.map(([d, stroke]) => {
        const p = document.createElementNS(ns, 'path');
        p.setAttribute('d', d);
        p.setAttribute('fill', 'none');
        p.setAttribute('stroke', stroke);
        p.setAttribute('stroke-width', String(width));
        p.setAttribute('stroke-linecap', 'round');
        p.setAttribute('stroke-linejoin', 'round');
        return p;
      }));
    };

    const bezierTime = progress => {
      const sample = (u, p1, p2) => 3 * (1 - u) ** 2 * u * p1 + 3 * (1 - u) * u ** 2 * p2 + u ** 3;
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        if (sample(mid, 0.06, 0.96) < progress) lo = mid;
        else hi = mid;
      }
      return sample((lo + hi) / 2, 0.38, 0.52);
    };

    let fullD = '';
    let segments = [];
    let fractions = [0.04, 0.28, 0.65, 0.86];

    if (isDesktop) {
      // Level lines above each row, joined by one even turn on the right.
      const [r1, r2, r3, r4] = rects;
      const rise = 34;
      const y1 = r1.top - rise;
      const y2 = r3.top - rise;
      const [x1, x2, x3, x4] = rects.map(r => r.left + r.width / 2);
      const xTurn = W - 10;
      const radius = Math.min(64, (y2 - y1) / 2);
      const xBend = xTurn - radius;
      const turn = `A ${radius} ${radius} 0 0 1 ${xTurn} ${y1 + radius} V ${y2 - radius} A ${radius} ${radius} 0 0 1 ${xBend} ${y2}`;

      fullD = `M ${r1.left} ${y1} H ${xBend} ${turn} H ${r4.left}`;
      segments = [
        [`M ${r1.left} ${y1} H ${xBend}`, 'url(#method-grad-1)'],
        [`M ${xBend} ${y1} ${turn}`, 'url(#method-grad-2)'],
        [`M ${xBend} ${y2} H ${r4.left}`, 'url(#method-grad-3)'],
      ];

      const row = xBend - r1.left;
      const along = x => ((x - r1.left) / row) * 100;
      setLineGrad('method-grad-1', r1.left, y1, xBend, y1, [0, 16, along(x1), along(x2), 100]);
      setLineGrad('method-grad-2', xTurn, y1, xTurn, y2, [0, 12, 88, 100]);
      setLineGrad('method-grad-3', xBend, y2, r4.left, y2, [0, 100 - along(x3), 100 - along(x4), 84, 100]);

      fillLayer(auraG, segments, 40);
      fillLayer(ribbonG, segments, 13);
      fillLayer(coreG, segments, 3.8);
      fillLayer(sheenG, segments, 1.8);

      const side = Math.PI * radius + (y2 - y1 - 2 * radius);
      const total = row * 2 + side;
      fractions = [x1 - r1.left, x2 - r1.left, row + side + xBend - x3, row + side + xBend - x4].map(length => length / total);
    } else {
      const orbY = rects.map(r => r.top + 24.8);
      const xRail = Math.max(18, rects[0].left - 28.8);
      const sway = Math.min(8.5, Math.max(4.5, xRail * 0.42));
      const yStart = Math.max(2, orbY[0] - 34);
      const yEnd = Math.min(H - 2, orbY[3] + 58);

      const parts = [
        `M ${(xRail + sway * 0.7).toFixed(1)} ${yStart.toFixed(1)}`,
        `C ${(xRail + sway * 0.6).toFixed(1)} ${(yStart + 14).toFixed(1)}, ${xRail.toFixed(1)} ${(orbY[0] - 12).toFixed(1)}, ${xRail.toFixed(1)} ${orbY[0].toFixed(1)}`,
      ];
      for (let i = 0; i < 3; i++) {
        const ya = orbY[i];
        const yb = orbY[i + 1];
        const dy = yb - ya;
        const dir = i % 2 === 0 ? -1 : 1;
        parts.push(
          `C ${(xRail + dir * sway).toFixed(1)} ${(ya + dy * 0.34).toFixed(1)}, ${(xRail - dir * sway).toFixed(1)} ${(yb - dy * 0.34).toFixed(1)}, ${xRail.toFixed(1)} ${yb.toFixed(1)}`
        );
      }
      parts.push(
        `C ${(xRail + sway * 0.6).toFixed(1)} ${(orbY[3] + 24).toFixed(1)}, ${(xRail - sway * 0.4).toFixed(1)} ${(yEnd - 12).toFixed(1)}, ${(xRail - sway * 0.5).toFixed(1)} ${yEnd.toFixed(1)}`
      );

      fullD = parts.join(' ');
      segments = [[fullD, 'url(#method-grad-mobile)']];
      const span = yEnd - yStart || 1;
      setLineGrad('method-grad-mobile', xRail, yStart, xRail, yEnd, [
        0,
        ((orbY[0] - yStart) / span) * 100,
        ((orbY[1] - yStart) / span) * 100,
        ((orbY[2] - yStart) / span) * 100,
        ((orbY[3] - yStart) / span) * 100,
        100,
      ]);

      fillLayer(auraG, segments, 30);
      fillLayer(ribbonG, segments, 10.5);
      fillLayer(coreG, segments, 3.4);
      fillLayer(sheenG, segments, 1.6);
      fractions = orbY.map(y => Math.max(0.02, Math.min(0.95, (y - yStart) / span)));
    }

    revealPath.setAttribute('d', fullD);
    leadSpark.setAttribute('d', fullD);
    flowPulse.setAttribute('d', fullD);
    panels.forEach((panel, i) => {
      const delay = Math.round(bezierTime(fractions[i]) * 1500);
      panel.style.setProperty('--step-delay', `${delay}ms`);
    });
  }

  function setupMethodPath(container) {
    teardownMethodPath();
    if (!container) return;
    layoutMethodPath(container);
    if (!reducedMotion.matches) {
      container.classList.add('is-path-active');
    }
    if ('ResizeObserver' in window) {
      methodObserver = new ResizeObserver(() => layoutMethodPath(container));
      methodObserver.observe(container);
      for (const panel of container.querySelectorAll('.highlight-panel')) methodObserver.observe(panel);
    }
  }

  return { setup: setupMethodPath, teardown: teardownMethodPath };
})();
