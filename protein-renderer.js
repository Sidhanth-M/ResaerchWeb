function createProteinRenderer(canvas, getMesh, radius, { antialias = true } = {}) {
  const gl = canvas.getContext('webgl', { antialias, powerPreference: 'low-power' });
  if (!gl) return null;

  const vertexSource = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec3 aColor;
    uniform mat3 uRotation;
    uniform vec4 uView;
    uniform float uRadius;
    uniform float uDim;
    varying vec3 vColor;

    void main() {
      vec3 p = uRotation * aPosition;
      float weight = 1.0 - p.z / (4.6 * uRadius);
      gl_Position = vec4(uView.xy * weight + p.xy * uView.zw, -0.55 * p.z / uRadius, weight);
      vec3 lamp = normalize(vec3(-0.51, -0.64, 0.65));
      float light = clamp(dot(uRotation * aNormal, lamp), 0.0, 1.0);
      vColor = dot(aNormal, aNormal) > 0.0
        ? clamp(aColor * (0.43 + light * 0.78) + pow(light, 4.0) * 0.22, 0.0, 1.0)
        : aColor;
      // Darken the ribbons, but not the highlighted sticks, when the view is zoomed in.
      if (dot(aNormal, aNormal) > 0.0) vColor *= 1.0 - 0.8 * uDim;
    }
  `;
  const fragmentSource = `
    precision mediump float;
    varying vec3 vColor;
    void main() { gl_FragColor = vec4(vColor, 1.0); }
  `;

  const vertices = getMesh();
  const rotation = new Float32Array(9);

  function initialize() {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    ['aPosition', 'aNormal', 'aColor'].forEach((name, i) => {
      const attribute = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 36, i * 12);
    });
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.uniform1f(gl.getUniformLocation(program, 'uRadius'), radius);
    const rotationUniform = gl.getUniformLocation(program, 'uRotation');
    const dimUniform = gl.getUniformLocation(program, 'uDim');
    const viewUniform = gl.getUniformLocation(program, 'uView');

    return ({ across, down, depth, originX, originY, width, height, scale, dim = 0 }) => {
      gl.uniform1f(dimUniform, dim);
      for (let i = 0; i < 3; i++) {
        rotation[i * 3] = across[i];
        rotation[i * 3 + 1] = down[i];
        rotation[i * 3 + 2] = depth[i];
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(rotationUniform, false, rotation);
      gl.uniform4f(viewUniform, 2 * originX / width - 1, 1 - 2 * originY / height, 2 * scale / width, -2 * scale / height);
      gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 9);
    };
  }

  let paint = initialize();
  if (!paint) return null;
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    paint = null;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    paint = initialize();
    canvas.dispatchEvent(new Event('proteinrestored'));
  });
  return camera => paint?.(camera);
}

function packProteinMesh(ribbons, sticks) {
  const geometry = [];
  function addFace(a, b, c, d, normal, color) {
    for (const point of [a, b, c, a, c, d]) {
      geometry.push(...point, ...normal, color[0] / 255, color[1] / 255, color[2] / 255);
    }
  }
  for (const { points, normal, color } of ribbons) addFace(...points, normal, color);

  // Narrow cylinders give the highlighted bonds their own depth in the same draw.
  for (const { from, to, channels } of sticks) {
    const axis = to.map((value, i) => value - from[i]);
    const length = Math.hypot(...axis);
    if (length === 0) continue;
    const [x, y, z] = axis.map(value => value / length);
    const side = Math.abs(z) < .9 ? [y, -x, 0] : [0, z, -y];
    const sideLength = Math.hypot(...side);
    const [u, v, w] = side.map(value => value / sideLength);
    const other = [y * w - z * v, z * u - x * w, x * v - y * u];
    const offsets = Array.from({ length: 6 }, (_, i) => {
      const angle = i * Math.PI / 3;
      return [u, v, w].map((value, k) => .23 * (value * Math.cos(angle) + other[k] * Math.sin(angle)));
    });
    offsets.forEach((offset, i) => {
      const next = offsets[(i + 1) % offsets.length];
      addFace(
        from.map((value, k) => value + offset[k]),
        to.map((value, k) => value + offset[k]),
        to.map((value, k) => value + next[k]),
        from.map((value, k) => value + next[k]),
        [0, 0, 0], channels
      );
    });
  }
  return new Float32Array(geometry);
}
