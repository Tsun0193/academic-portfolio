const art = document.querySelector('.art');
const image = art.querySelector('img');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = document.createElement('canvas');
canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
image.after(canvas);
image.draggable = false;
canvas.hidden = true;

// Same fsaverage5 point cloud and palette as the static illustration.
async function renderer() {
  const gl = canvas.getContext('webgl', { powerPreference: 'low-power', antialias: true });
  if (!gl) return null;

  const response = await fetch(new URL('cortex.bin', import.meta.url));
  if (!response.ok) return null;
  const data = await response.arrayBuffer();
  if (!data.byteLength || data.byteLength % 8) return null;
  const program = gl.createProgram();
  function shader(type, source) {
    const part = gl.createShader(type);
    gl.shaderSource(part, source);
    gl.compileShader(part);
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part));
    gl.attachShader(program, part);
    gl.deleteShader(part);
  }
  // Three signed coordinates in hundredths of a pixel, then tone and radius.
  shader(gl.VERTEX_SHADER, `
    attribute vec3 position;
    attribute vec2 style;
    uniform vec3 motion;
    uniform float scale;
    varying vec3 color;
    void main() {
      vec3 p = position * 0.01;
      float a = motion.x, b = motion.y;
      p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
      p.yz = mat2(cos(b), -sin(b), sin(b), cos(b)) * p.yz;
      gl_Position = vec4(p.x / 247., (p.y + motion.z) / 193., -p.z / 300., 1.);
      gl_PointSize = scale * (1.12 + style.y * 0.013);
      float t = style.x / 51.;
      vec3 c = mix(vec3(28,29,108), vec3(48,46,172), min(t,1.));
      c = mix(c,vec3(76,80,228),clamp(t-1.,0.,1.));
      c = mix(c,vec3(121,142,252),clamp(t-2.,0.,1.));
      c = mix(c,vec3(192,191,255),clamp(t-3.,0.,1.));
      color = mix(c,vec3(228,231,255),max(t-4.,0.)) / 255.;
    }`);
  shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec3 color;
    void main() {
      float r = length(gl_PointCoord - 0.5);
      if (r > 0.5) discard;
      float alpha = 1. - smoothstep(0.28, 0.5, r);
      gl_FragColor = vec4(color * alpha, alpha);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  function attribute(name, size, type, offset) {
    const id = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(id);
    gl.vertexAttribPointer(id, size, type, false, 8, offset);
  }
  attribute('position', 3, gl.SHORT, 0);
  attribute('style', 2, gl.UNSIGNED_BYTE, 6);
  const motion = gl.getUniformLocation(program, 'motion');
  const scale = gl.getUniformLocation(program, 'scale');
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return (yaw, pitch, lift) => {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(scale, canvas.width / 494);
    gl.uniform3f(motion, yaw, pitch, lift);
    gl.drawArrays(gl.POINTS, 0, data.byteLength / 8);
  };
}

let draw, loading = false, visible = false;
let frame, last = 0, clock = 0, yaw = 0, pitch = 0, lift = 0;
let pointer = null;
function animate(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  frame = requestAnimationFrame(animate);
  if (dt < (pointer ? 0.014 : 0.032)) return;
  last = now;
  clock += dt;
  const ease = 1 - Math.exp(-dt * (pointer ? 9 : 4));
  yaw += ((pointer ? pointer.x * 0.24 : Math.sin(clock * 0.68) * 0.046) - yaw) * ease;
  pitch += ((pointer ? pointer.y * 0.18 : Math.sin(clock * 0.92) * 0.022) - pitch) * ease;
  lift += ((pointer ? 0 : Math.sin(clock * 0.92) * 4) - lift) * ease;
  if (draw) {
    draw(yaw, pitch, lift);
    canvas.hidden = false;
    image.style.opacity = '0';
  } else {
    image.style.transform = `perspective(850px) translateY(${-lift * 0.25}%) rotateY(${yaw}rad) rotateX(${-pitch}rad)`;
  }
}

function refresh() {
  cancelAnimationFrame(frame);
  const paused = reduced.matches || !visible || document.hidden;
  if (paused || !draw) {
    canvas.hidden = true;
    image.style.opacity = '';
    image.style.transform = '';
    pointer = null;
    if (paused) return;
  }
  if (!loading) {
    loading = true;
    renderer().then(fn => { draw = fn; }).catch(() => { draw = null; });
  }
  frame = requestAnimationFrame(animate);
}

new ResizeObserver(([entry]) => {
  // Supersample the fine dots while bounding GPU memory on large displays.
  const scale = Math.min(3, Math.max(1.6, entry.contentRect.width / 155));
  canvas.width = Math.round(494 * scale);
  canvas.height = Math.round(386 * scale);
}).observe(art);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  refresh();
}).observe(art);
art.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch' || reduced.matches) return;
  const rect = art.getBoundingClientRect();
  pointer = {
    x: 2 * (event.clientX - rect.left) / rect.width - 1,
    y: 1 - 2 * (event.clientY - rect.top) / rect.height
  };
});
for (const event of ['pointerleave', 'pointercancel']) {
  art.addEventListener(event, () => { pointer = null; });
}
canvas.addEventListener('webglcontextlost', () => { draw = null; refresh(); });
document.addEventListener('visibilitychange', refresh);
reduced.addEventListener('change', refresh);
