// Loaded only after Enter the Lab. All geometry and materials are local.
import { workbench } from './workbench.js';

function renderer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
  if (!gl) throw new Error('WebGL unavailable');
  const program = gl.createProgram();
  function shader(type, source) {
    const part = gl.createShader(type);
    gl.shaderSource(part, source);
    gl.compileShader(part);
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(part));
    gl.attachShader(program, part);
    gl.deleteShader(part);
  }
  shader(gl.VERTEX_SHADER, `
    attribute vec3 position, color;
    attribute float tool, material;
    attribute vec2 uv;
    uniform vec3 target;
    uniform vec2 angle, projection;
    uniform float distanceToTarget, offsetY, selected, inspected;
    varying vec3 tint, world;
    varying float id, surface;
    varying vec2 coord;
    void main() {
      vec3 p = position - target;
      vec2 c = cos(angle), s = sin(angle);
      p.xz = mat2(c.x, s.x, -s.x, c.x) * p.xz;
      p.yz = mat2(c.y, s.y, -s.y, c.y) * p.yz;
      float depth = distanceToTarget - p.z;
      vec2 clip = p.xy * projection;
      gl_Position = vec4(clip.x, clip.y + offsetY * depth, 1.002 * depth - 0.2, depth);
      tint = color * (selected == tool && tool > 0. ? 1.14 : 1.);
      if (inspected > 0. && tool != inspected) tint *= tool == 0. ? .78 : .53;
      world = position;
      coord = uv;
      surface = material;
      id = tool;
    }`);
  shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform bool picking;
    varying vec3 tint, world;
    varying float id, surface;
    varying vec2 coord;
    float grain(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453);
    }
    void main() {
      if (picking) {
        gl_FragColor = vec4(id * 16. / 255., 0., 0., 1.);
        return;
      }
      vec3 rgb = tint;
      if (surface > 0.5 && surface < 1.5) {
        // Walnut grain, running along the length of the bench.
        float y = world.z + world.y + 0.04 * sin(world.x * 1.7 + world.z);
        rgb *= .95 + .09 * sin(53. * y) + .05 * sin(137. * y) + .08 * grain(floor(vec2(world.x, y*90.)));
      } else if (surface > 1.5 && surface < 2.5) {
        // Anti-static grid and a soft contact shadow under each instrument.
        vec2 cell = abs(fract(coord * 12.) - .5);
        vec2 p = 2. * coord - 1.;
        float edge = max(abs(p.x), abs(p.y));
        rgb += .043 * smoothstep(.46,.49,max(cell.x,cell.y));
        rgb *= .40 + .6 * smoothstep(.48, 1.08, length(p * vec2(.96,1.22)));
        rgb += .12 * smoothstep(.961,.97,edge) * (1.-smoothstep(.974,.985,edge));
      } else if (surface > 2.5 && surface < 3.5) {
        // Perforated metal panel, lit from below the top rail.
        vec2 cell = fract(world.xy * 2.65) - .5;
        float hole = 1. - smoothstep(.10,.16,length(cell));
        rgb *= 1. - .7 * hole;
        rgb += vec3(.38,.23,.14) * pow(coord.y, 6.);
        rgb *= .52 + .48 * sin(coord.x * 3.14159);
      } else if (surface > 3.5 && surface < 4.5) {
        vec2 p = coord - .5;
        rgb *= 1.34 - 1.5 * dot(p,p);
        rgb += .024 * sin(coord.y * 320.);
      } else if (surface > 4.5) {
        rgb *= .55 + .45 * smoothstep(5.,17.,length(world.xz));
        rgb = mix(rgb, vec3(.043,.048,.066), smoothstep(16.,44.,length(world.xz)));
      }
      vec2 screen = gl_FragCoord.xy;
      rgb += .016 * (grain(screen) - .5);
      gl_FragColor = vec4(rgb,1.);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(.043,.048,.066,1);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [key, size, offset] of [['position',3,0], ['color',3,3], ['tool',1,6], ['material',1,7], ['uv',2,8]]) {
    const location = gl.getAttribLocation(program, key);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 40, offset * 4);
  }
  const uniform = key => gl.getUniformLocation(program, key);
  const target = uniform('target'), angle = uniform('angle'), projection = uniform('projection');
  const inspected = uniform('inspected');
  const distance = uniform('distanceToTarget'), selected = uniform('selected');
  const offset = uniform('offsetY'), picking = uniform('picking');
  const pixel = new Uint8Array(4);
  let count;
  function draw(view, index, active, pick = false) {
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(projection, view.lens * canvas.height / canvas.width, view.lens);
    gl.uniform3f(target, view.x, view.y, view.z);
    gl.uniform2f(angle, view.yaw, view.pitch);
    gl.uniform1f(distance, view.distance);
    gl.uniform1f(offset, view.offset);
    gl.uniform1f(selected, index+1);
    gl.uniform1f(inspected, active+1);
    gl.uniform1i(picking, Number(pick));
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }
  return {
    draw,
    load(vertices) {
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      count = vertices.length / 10;
    },
    // The ID pass uses exactly the same perspective and depth as the visible scene.
    pick(view, event) {
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      if (x < 0 || x >= 1 || y < 0 || y >= 1) return -1;
      const px = Math.floor(x*canvas.width), py = canvas.height-1-Math.floor(y*canvas.height);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(px, py, 1, 1);
      draw(view, -1, -1, true);
      gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      gl.disable(gl.SCISSOR_TEST);
      return Math.round(pixel[0] / 16) - 1;
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export function buildBench(bench, buttons, preview, fallback) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true'); // All actions have equivalent buttons.
  const gpu = renderer(canvas);
  bench.append(canvas);
  const dock = bench.parentElement.querySelector('.lab-dock');
  let stacked, stations, view, transition, frame;
  let active = -1, hover = -1;
  const pointers = new Map();

  function preset(index) {
    const aspect = canvas.width / canvas.height;
    const offset = Math.min(.76, dock.offsetHeight / bench.clientHeight);
    // A longer lens keeps the four tiers readable on narrow screens.
    const lens = index >= 0 ? 2.6 : stacked ? 6 : 3.6;
    const fit = (width, height) => lens/2 * Math.max(width / aspect, height / (1 - offset));
    const station = stations[index];
    if (station) {
      return {
        x: station.x, y: station.y + station.center, z: station.z, yaw: station.angle,
        pitch: .32, offset, lens, distance: fit(5.55,5.4) + 1
      };
    }
    return {
      x: 0, y: stacked ? 4.45 : 2.85, z: 0, yaw: 0, pitch: stacked ? .45 : .51, offset, lens,
      distance: stacked ? fit(10.8,18.1) + 5 : fit(21.8,11.8) + 3
    };
  }

  // Draw only when the view changes. A manual gesture interrupts a focus move.
  function draw(now) {
    frame = 0;
    if (transition) {
      const { start, from, to } = transition;
      const t = clamp((now-start)/440, 0, 1);
      const amount = t*t*(3-2*t);
      for (const key in to) view[key] = from[key] + (to[key]-from[key])*amount;
      if (t < 1) schedule();
      else transition = null;
    }
    gpu.draw(view, hover >= 0 ? hover : active, active);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function highlight(index) {
    hover = index;
    canvas.style.cursor = index >= 0 ? 'pointer' : '';
    buttons.forEach((button, i) => button.classList.toggle('active', i === index));
  }
  function focus(index) {
    active = index;
    highlight(-1);
    transition = { start: performance.now(), from: { ...view }, to: preset(index) };
    schedule();
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = bench;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(3200000 / (w*h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    if (stacked !== (w/h < .84)) {
      stacked = w/h < .84;
      const model = workbench(stacked);
      stations = model.stations;
      gpu.load(model.vertices);
    }
    view = preset(active);
    transition = null;
    gpu.draw(view, active, active);
  }

  function adjust(yaw, pitch, scale) {
    transition = null;
    highlight(-1);
    view.yaw = clamp(view.yaw + yaw, -1.34, 1.34);
    view.pitch = clamp(view.pitch + pitch, .06, 1.4);
    view.distance = clamp(view.distance * scale, 4.5, preset(-1).distance * 1.4);
    schedule();
  }
  function move(action) {
    if (action === 'left' || action === 'right') adjust(action === 'left' ? -.2 : .2, 0, 1);
    if (action === 'up' || action === 'down') adjust(0, action === 'up' ? .12 : -.12, 1);
    if (action === 'in' || action === 'out') adjust(0, 0, action === 'in' ? .84 : 1/.84);
  }
  canvas.onwheel = event => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode ? 16 : 1);
    adjust(0, 0, Math.exp(clamp(delta * .0016, -.35, .35)));
  };

  const gap = (a,b) => Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY);
  let tap, lastHover = 0;
  canvas.onpointerdown = event => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, event);
    tap = pointers.size === 1 ? event : null;
    canvas.classList.add('dragging');
  };
  canvas.onpointermove = event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) {
      if (!pointers.size && event.pointerType === 'mouse' && !transition && event.timeStamp-lastHover > 45) {
        lastHover = event.timeStamp;
        highlight(gpu.pick(view, event));
        gpu.draw(view, hover >= 0 ? hover : active, active);
      }
      return;
    }
    if (tap && gap(tap,event) < 7) return;
    tap = null;
    if (pointers.size === 1) {
      adjust((previous.clientX-event.clientX)*.008, (event.clientY-previous.clientY)*.006, 1);
    } else if (pointers.size === 2) {
      const other = [...pointers.values()].find(p => p !== previous);
      adjust(0, 0, Math.max(10,gap(previous,other)) / Math.max(10,gap(event,other)));
    }
    pointers.set(event.pointerId,event);
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = event => {
    if (!pointers.delete(event.pointerId)) return;
    if (!pointers.size) canvas.classList.remove('dragging');
    if (tap && event.type === 'pointerup' && gap(tap,event) < 7) {
      const hit = gpu.pick(view,event);
      gpu.draw(view, active, active);
      preview(hit === active ? -1 : hit);
    }
    tap = null;
  };
  canvas.onpointerleave = () => { highlight(-1); schedule(); };

  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(bench);
  canvas.addEventListener('webglcontextlost', fallback, { once: true });
  return {
    focus, move,
    dispose() {
      canvas.removeEventListener('webglcontextlost', fallback);
      observer.disconnect();
      cancelAnimationFrame(frame);
      highlight(-1);
      gpu.dispose();
    }
  };
}
