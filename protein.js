(() => {
  let canvas = document.querySelector('#protein');
  const ambient = document.querySelector('#ambient-protein');
  const ambientContext = ambient.getContext('2d');
  const motionButton = document.querySelector('#motion');
  const callouts = document.querySelector('.structure-callouts');
  const binderLabel = callouts.querySelector('.label-binder');
  const targetLabel = callouts.querySelector('.label-target');
  const interfaceLabel = callouts.querySelector('.label-interaction');
  const binderArrow = callouts.querySelector('#binder-arrow');
  const targetArrow = callouts.querySelector('#target-arrow');
  const interfaceArrow = callouts.querySelector('#interaction-arrow');
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const desktopLayout = matchMedia('(width > 45rem)');

  const add = (a, b) => a.map((value, i) => value + b[i]);
  const subtract = (a, b) => a.map((value, i) => value - b[i]);
  const multiply = (a, scalar) => a.map(value => value * scalar);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => multiply(a, 1 / (Math.hypot(...a) || 1));
  const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
  const mean = points => multiply(points.reduce(add), 1 / points.length);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function interpolateBackbone(points, at) {
    const i = Math.floor(at);
    const t = at - i;
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[Math.min(points.length - 1, i + 1)];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    return p1.map((value, k) => .5 * (
      2 * value + (-p0[k] + p2[k]) * t +
      (2 * p0[k] - 5 * value + 4 * p2[k] - p3[k]) * t * t +
      (-p0[k] + 3 * value - 3 * p2[k] + p3[k]) * t * t * t
    ));
  }

  const coordinates = binderComplex.flatMap(({ backbone }) => backbone.map(([point]) => point));
  const center = mean(coordinates);
  const radius = Math.max(...coordinates.map(point => Math.hypot(...subtract(point, center)))) + 1;
  const theme = getComputedStyle(canvas);
  const getColor = role => theme.getPropertyValue('--structure-' + role).split(',').map(Number);
  const cssColor = channels => 'rgb(' + channels.join(',') + ')';
  const ribbons = [];
  const sticks = [];

  function addChain({ role, backbone, secondary, sticks: highlights }) {
    const points = backbone.map(([point]) => subtract(point, center));
    const sections = secondary.map(([kind, first, last]) => {
      const start = first - 1;
      const end = last - 1;
      const middle = Math.floor((start + end) / 2);
      const guide = kind === 'helix'
        ? unit(subtract(points[end], points[start]))
        : unit(backbone[middle][1]);
      return { kind, start, end, guide };
    });
    const lastPoint = points.length - 1;
    const rings = [];
    const sides = 6;
    const steps = 3;
    const samples = steps * lastPoint;
    let previousSide = [0, 1, 0];

    for (let index = 0; index <= samples; index++) {
      const at = index / steps;
      const point = interpolateBackbone(points, at);
      const tangent = unit(subtract(
        interpolateBackbone(points, Math.min(lastPoint, at + .03)),
        interpolateBackbone(points, Math.max(0, at - .03))
      ));
      const section = sections.find(({ start, end }) => at >= start - .55 && at <= end + .55);
      const guide = section?.guide ?? previousSide;
      let side = unit(subtract(guide, multiply(tangent, dot(guide, tangent))));
      if (Math.hypot(...side) < .1) side = unit(cross(tangent, [0, 0, 1]));
      if (dot(side, previousSide) < 0) side = multiply(side, -1);
      previousSide = side;
      const normal = unit(cross(tangent, side));
      let width = .37;
      let thickness = .34;

      if (section) {
        const fromStart = Math.min(1, Math.max(0, (at - section.start + .55) / .9));
        const toEnd = Math.min(1, Math.max(0, (section.end + .55 - at) / .85));
        const blend = Math.min(fromStart, toEnd);
        width += blend * (section.kind === 'helix' ? 1.34 : 1.15);
        thickness -= blend * .18;
        if (section.kind === 'sheet' && at >= section.end - .85) {
          const arrow = (at - section.end + .85) / 1.4;
          width = arrow < .24 ? 2.14 : .37 + 1.77 * (1 - arrow) / .76;
        }
      }

      const vertices = Array.from({ length: sides }, (_, i) => {
        const angle = i * 2 * Math.PI / sides;
        // Flatten the cross-section so the helices read as broad, lit ribbons.
        const along = Math.cos(angle);
        const height = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** .5;
        return add(point, add(multiply(side, along * width), multiply(normal, height * thickness)));
      });
      rings.push({ point, vertices, projected: vertices.map(() => [0, 0]) });
    }

    const base = getColor(role);
    const palette = Array.from({ length: 64 }, (_, index) => {
      const diffuse = index / 63;
      const brightness = .43 + diffuse * .78;
      const highlight = diffuse ** 4 * .22;
      return cssColor(base.map(channel => Math.min(255, Math.round(channel * brightness + 255 * highlight))));
    });

    for (let i = 1; i < rings.length; i++) {
      const before = rings[i - 1];
      const after = rings[i];

      for (let side = 0; side < sides; side++) {
        const next = (side + 1) % sides;
        const points = [before.vertices[side], after.vertices[side], after.vertices[next], before.vertices[next]];
        const midpoint = multiply(points.reduce(add), .25);
        const outward = subtract(midpoint, mix(before.point, after.point, .5));
        let normal = unit(cross(subtract(points[1], points[0]), subtract(points[3], points[0])));
        if (dot(normal, outward) < 0) normal = multiply(normal, -1);
        const vertices = [before.projected[side], after.projected[side], after.projected[next], before.projected[next]];
        ribbons.push({ points, vertices, midpoint, normal, palette, color: base, depth: 0 });
      }
    }

    const channels = getColor(role === 'target' ? 'active' : 'near');
    const color = cssColor(channels);
    for (const [, bonds] of highlights) {
      for (const bond of bonds) {
        const [start, end] = bond.map(point => subtract(point, center));
        const middle = mix(start, end, .5);
        for (const [from, to] of [[start, middle], [middle, end]]) {
          sticks.push({ color, channels, from, to, midpoint: mix(from, to, .5), depth: 0 });
        }
      }
    }
    return rings;
  }

  const rings = binderComplex.flatMap(addChain);
  let packedMesh;
  const getMesh = () => packedMesh ??= packProteinMesh(ribbons, sticks);
  const acceleratedCanvas = canvas.cloneNode();
  const paintGpu = createProteinRenderer(acceleratedCanvas, getMesh, radius);
  if (paintGpu) {
    canvas.replaceWith(acceleratedCanvas);
    canvas = acceleratedCanvas;
  }
  const context = paintGpu ? null : canvas.getContext('2d');
  if (!paintGpu && !context) return;

  const chainCenters = binderComplex.map(({ backbone }) => subtract(mean(backbone.map(([point]) => point)), center));
  const siteCenters = binderComplex.map(({ sticks }) => mean(sticks.flatMap(([, bonds]) => bonds.flat())));
  const interfaceCenter = subtract(mix(siteCenters[0], siteCenters[1], .5), center);
  const visible = [];
  const lamp = unit([-.51, -.64, .65]);
  const projectedBinder = [0, 0];
  const projectedTarget = [0, 0];
  const projectedInterface = [0, 0];
  let yaw = desktopLayout.matches ? .9 : 0;
  let pitch = -.08;
  let spinning = !motionPreference.matches;
  let frame = 0;
  let lastFrame = 0;
  let drawFrame = 0;
  let inView = false;
  let watermarkReady = false;
  let animatedWatermark;
  let paintWatermark;
  let triedWatermark = false;
  let watermarkTimer;
  let watermarkYaw = 0;
  let watermarkTime = 0;
  let width = 0;
  let height = 0;
  let camera;
  let drag = null;
  let turnedByHand = false;
  const lens = { zoom: 1, dim: 0, focus: 0 };

  function project(point, view, out) {
    const perspective = view.scale / (1 - dot(point, view.depth) / (radius * 4.6));
    out[0] = view.originX + dot(point, view.across) * perspective;
    out[1] = view.originY + dot(point, view.down) * perspective;
  }

  function paintCanvas(view, ratio) {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const light = view.across.map((value, i) => value * lamp[0] + view.down[i] * lamp[1] + view.depth[i] * lamp[2]);
    for (const { vertices, projected } of rings) {
      for (let index = 0; index < vertices.length; index++) {
        project(vertices[index], view, projected[index]);
      }
    }
    visible.length = 0;
    for (const ribbon of ribbons) {
      if (dot(ribbon.normal, view.depth) < -.13) continue;
      ribbon.depth = dot(ribbon.midpoint, view.depth);
      visible.push(ribbon);
    }
    for (const stick of sticks) {
      stick.depth = dot(stick.midpoint, view.depth);
      visible.push(stick);
    }
    visible.sort((a, b) => a.depth - b.depth);

    const from = [0, 0];
    const to = [0, 0];
    context.lineJoin = 'round';
    context.lineCap = 'round';
    for (const part of visible) {
      context.beginPath();
      if (!part.vertices) {
        project(part.from, view, from);
        project(part.to, view, to);
        context.strokeStyle = part.color;
        context.lineWidth = Math.max(1.35, view.scale * .36);
        context.moveTo(from[0], from[1]);
        context.lineTo(to[0], to[1]);
        context.stroke();
        continue;
      }

      const [a, b, c, d] = part.vertices;
      const shade = Math.round(Math.max(0, Math.min(1, dot(part.normal, light))) * 63);
      context.fillStyle = context.strokeStyle = part.palette[shade];
      context.lineWidth = .45;
      context.moveTo(a[0], a[1]);
      context.lineTo(b[0], b[1]);
      context.lineTo(c[0], c[1]);
      context.lineTo(d[0], d[1]);
      context.closePath();
      context.fill();
      context.stroke();
    }
  }

  function positionCallouts() {
    project(chainCenters[0], camera, projectedBinder);
    project(chainCenters[1], camera, projectedTarget);
    project(interfaceCenter, camera, projectedInterface);
    const [siteX, siteY] = projectedInterface;
    const offset = clamp(width * .16, 76, 142);
    const binderY = clamp(projectedBinder[1], 16, height - 16);
    const targetY = clamp(projectedTarget[1], 16, height - 16);
    const interfaceX = clamp(siteX + offset + 30, 63, width - 63);
    const interfaceY = clamp(Math.abs(siteY - binderY) < 38 ? siteY + 28 : siteY - 5, 16, height - 16);
    const place = (label, x, y) => {
      label.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%, -50%)';
    };
    const binderX = clamp(projectedBinder[0] + offset, 32, width - 32);
    const targetX = clamp(projectedTarget[0] - offset, 54, width - 54);
    place(binderLabel, binderX, binderY);
    place(targetLabel, targetX, targetY);
    place(interfaceLabel, interfaceX, interfaceY);
    const tail = Math.max(siteX + 8, interfaceX - 54);
    pointArrow(interfaceArrow, tail, interfaceY, siteX, siteY);
    if (desktopLayout.matches) {
      const binderTail = binderX - 30;
      const targetTail = targetX + 54;
      const binderTip = projectedBinder[0] + Math.min(camera.scale * 5, (binderTail - projectedBinder[0]) * .55);
      const targetTip = projectedTarget[0] - Math.min(camera.scale * 5, (projectedTarget[0] - targetTail) * .55);
      pointArrow(binderArrow, binderTail, binderY, binderTip, projectedBinder[1]);
      pointArrow(targetArrow, targetTail, targetY, targetTip, projectedTarget[1]);
    }
  }

  function pointArrow(arrow, fromX, fromY, toX, toY) {
    arrow.setAttribute('d', 'M ' + fromX + ' ' + fromY + ' L ' + toX + ' ' + toY);
  }

  function viewRotation(yaw, pitch) {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosX = Math.cos(pitch);
    const sinX = Math.sin(pitch);
    return {
      across: [cosY, 0, sinY],
      down: [sinY * sinX, cosX, -cosY * sinX],
      depth: [-sinY * cosX, sinX, cosY * cosX],
    };
  }

  function drawWatermark() {
    if (!paintWatermark || !animatedWatermark.isConnected || document.hidden) return;
    const now = performance.now();
    if (watermarkTime && !motionPreference.matches) {
      watermarkYaw = (watermarkYaw + Math.min(now - watermarkTime, 160) * .00011) % (2 * Math.PI);
    }
    watermarkTime = now;
    const size = animatedWatermark.width;
    paintWatermark({
      width: size,
      height: size,
      originX: size * .5,
      originY: size * .46,
      scale: size * .48 / radius,
      ...viewRotation(watermarkYaw, -.08),
    });
    if (!motionPreference.matches) watermarkTimer = setTimeout(drawWatermark, 40);
  }

  function syncWatermark() {
    clearTimeout(watermarkTimer);
    watermarkTime = 0;
    if (!desktopLayout.matches || !paintGpu) {
      if (animatedWatermark?.isConnected) {
        animatedWatermark.replaceWith(ambient);
        requestDraw();
      }
      return;
    }
    if (document.hidden) return;

    if (!triedWatermark) {
      triedWatermark = true;
      const overlay = ambient.cloneNode();
      overlay.width = overlay.height = 640;
      paintWatermark = createProteinRenderer(overlay, getMesh, radius, { antialias: true });
      if (paintWatermark) {
        animatedWatermark = overlay;
        overlay.classList.add('ambient-animated');
        overlay.addEventListener('proteinrestored', syncWatermark);
      }
    }
    if (!paintWatermark) return;
    if (!animatedWatermark.isConnected) ambient.replaceWith(animatedWatermark);
    drawWatermark();
  }

  function draw() {
    if (!width || !height) return;
    const ratio = Math.min(paintGpu ? 1.8 : 1.25, window.devicePixelRatio || 1);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const small = width < 500;
    const desktop = desktopLayout.matches;
    camera = {
      width, height,
      originX: width * (desktop ? .50 : .53),
      originY: height * (desktop ? .44 : .49),
      scale: Math.min(width * (desktop ? .46 : .45), height * (desktop ? .575 : small ? .50 : .51)) / radius,
      ...viewRotation(yaw, pitch),
    };
    camera.scale *= lens.zoom;
    camera.dim = lens.dim;
    if (lens.focus) {
      project(interfaceCenter, camera, projectedInterface);
      camera.originX += (width / 2 - projectedInterface[0]) * lens.focus;
      camera.originY += (height * .42 - projectedInterface[1]) * lens.focus;
    }
    if (paintGpu) paintGpu(camera);
    else paintCanvas(camera, ratio);
    callouts.hidden = false;
    positionCallouts();

    if (ambientContext && !watermarkReady && !animatedWatermark?.isConnected) {
      const size = Math.min(canvas.width, canvas.height);
      const x = clamp(camera.originX * ratio - size / 2, 0, canvas.width - size);
      const y = clamp(camera.originY * ratio - size / 2, 0, canvas.height - size);
      ambient.width = ambient.height = 360;
      ambientContext.filter = 'blur(2px)';
      ambientContext.drawImage(canvas, x, y, size, size, 0, 0, ambient.width, ambient.height);
      watermarkReady = true;
    }
  }

  function requestDraw() {
    if (drawFrame) return;
    drawFrame = requestAnimationFrame(() => {
      drawFrame = 0;
      draw();
    });
  }

  function canAnimate() {
    return spinning && inView && !document.hidden;
  }

  function animate(now) {
    frame = 0;
    if (!canAnimate()) return;
    const interval = paintGpu ? 32 : 45;
    const elapsed = lastFrame ? now - lastFrame : interval;
    if (elapsed >= interval) {
      yaw = (yaw + Math.min(elapsed, 70) * .00018) % (Math.PI * 2);
      draw();
      lastFrame = now;
    }
    frame = requestAnimationFrame(animate);
  }

  function syncAnimation() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = 0;
    if (canAnimate()) frame = requestAnimationFrame(animate);
  }

  function setSpinning(next) {
    spinning = next;
    const label = spinning ? 'Pause rotation' : 'Resume rotation';
    motionButton.setAttribute('aria-label', label);
    motionButton.title = label;
    motionButton.classList.toggle('paused', !spinning);
    syncAnimation();
  }

  motionButton.addEventListener('click', () => setSpinning(!spinning));
  motionPreference.addEventListener('change', event => {
    setSpinning(!event.matches);
    syncWatermark();
  });
  desktopLayout.addEventListener('change', () => {
    requestDraw();
    syncWatermark();
  });
  document.addEventListener('visibilitychange', syncAnimation);
  document.addEventListener('visibilitychange', syncWatermark);
  canvas.addEventListener('proteinrestored', requestDraw);

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, started: event.pointerType !== 'touch' };
    if (drag.started) setSpinning(false);
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const horizontal = event.clientX - drag.x;
    const vertical = event.clientY - drag.y;
    if (!drag.started) {
      if (Math.abs(horizontal) < Math.max(6, Math.abs(vertical))) return;
      drag.started = true;
      setSpinning(false);
    }
    turnedByHand = true;
    yaw += horizontal * .009;
    // Positive pitch moves the front of the model up on the canvas.
    pitch -= vertical * .009;
    drag.x = event.clientX;
    drag.y = event.clientY;
    requestDraw();
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('keydown', event => {
    const rotations = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.15], ArrowDown: [0, .15] };
    if (!Object.hasOwn(rotations, event.key)) return;
    event.preventDefault();
    const [horizontal, vertical] = rotations[event.key];
    turnedByHand = true;
    yaw += horizontal;
    pitch += vertical;
    setSpinning(false);
    requestDraw();
  });

  new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    requestDraw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncAnimation();
  }).observe(canvas);
  setSpinning(spinning);
  syncWatermark();

  // Camera moves used by guide.js.
  let move = 0;
  function setView(view) {
    if ('yaw' in view) yaw = view.yaw;
    if ('pitch' in view) pitch = view.pitch;
    for (const key of ['zoom', 'dim', 'focus']) if (key in view) lens[key] = view[key];
    draw();
  }
  window.proteinView = {
    set: setView,
    spin: setSpinning,
    isSpinning: () => spinning,
    animateTo(goal, duration) {
      const id = ++move;
      turnedByHand = false;
      const from = { yaw, pitch, ...lens };
      const target = { ...goal };
      if ('yaw' in target) {
        const turn = target.yaw - from.yaw;
        target.yaw = from.yaw + Math.atan2(Math.sin(turn), Math.cos(turn));
      }
      if (motionPreference.matches) {
        setView(target);
        return Promise.resolve();
      }
      const start = performance.now();
      return new Promise(resolve => {
        function step(now) {
          if (id !== move) return resolve();
          const progress = Math.min(1, Math.max(0, (now - start) / duration));
          const eased = 1 - (1 - progress) ** 3;
          if (turnedByHand) {
            delete target.yaw;
            delete target.pitch;
          }
          setView(Object.fromEntries(Object.entries(target).map(([key, value]) => [key, from[key] + (value - from[key]) * eased])));
          if (progress < 1) requestAnimationFrame(step);
          else resolve();
        }
        requestAnimationFrame(step);
      });
    },
  };
})();
