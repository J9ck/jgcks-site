// Loaded only after Enter the Lab. All geometry and materials are local.
import { workbench } from './workbench.js';

function renderer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
  if (!gl) throw new Error('WebGL unavailable');
  const derivatives = gl.getExtension('OES_standard_derivatives');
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
    attribute float tool, material, travel;
    attribute vec2 uv;
    uniform vec3 target, origin;
    uniform vec2 angle, projection;
    uniform float distanceToTarget, selected, inspected, pulse, orientation;
    varying vec3 tint, world;
    varying float id, surface;
    varying vec2 coord;
    void main() {
      world = position;
      float light = 1.;
      if (tool == inspected && travel != 0. && pulse > 0.) {
        vec3 forward = vec3(sin(orientation), 0., cos(orientation));
        if (tool == 2.) {
          // Feed the receipt through the slot, hiding the portion in the case.
          world.y += travel * pulse;
          world.z -= max(0., origin.y + 1.89 - world.y) * .14;
        } else if (tool == 3.) {
          world.y -= max(0., position.y - origin.y - .85) * pulse * .9;
        } else if (tool == 4.) {
          world += vec3(forward.z, 0., -forward.x) * .77 * pulse;
          light += pulse;
        } else if (tool == 5.) {
          world.y += travel * pulse;
          light += pulse * .4;
        } else if (tool == 6. && travel > 0.) {
          light += pulse * .72;
        } else {
          world += forward * pulse * travel;
        }
      }
      vec3 p = world - target;
      vec2 c = cos(angle), s = sin(angle);
      p.xz = mat2(c.x, s.x, -s.x, c.x) * p.xz;
      p.yz = mat2(c.y, s.y, -s.y, c.y) * p.yz;
      float depth = distanceToTarget - p.z;
      vec2 clip = p.xy * projection;
      gl_Position = vec4(clip.x, clip.y, 1.002 * depth - 0.2, depth);
      tint = color * light * (selected == tool && tool > 0. ? 1.10 : 1.);
      if (inspected > 0. && tool != inspected) tint *= tool == 0. ? .78 : .53;
      coord = uv;
      surface = material;
      id = tool;
    }`);
  shader(gl.FRAGMENT_SHADER, `
    ${derivatives ? '#extension GL_OES_standard_derivatives : enable' : ''}
    precision highp float;
    uniform bool picking, blueprint;
    uniform vec3 accent;
    uniform float inspected;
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
      if (blueprint) {
        // A hidden-line view of the same mesh. Keep the strokes about one
        // physical pixel wide even at high zoom. Older GPUs use UV widths.
        vec2 edge = min(coord, 1. - coord);
        vec2 stepSize = ${derivatives ? 'clamp(fwidth(coord), vec2(.0001), vec2(.14))' : 'vec2(.019)'};
        vec2 line = 1. - smoothstep(vec2(0.), stepSize * 1.45, edge);
        vec3 ink = abs(id - inspected) < .5 && id > .5 ? accent : vec3(.36,.78,1.);
        float luma = dot(tint, vec3(.3,.6,.1));
        float strength = id == 0. ? .36 : .88;
        vec2 grid = abs(fract((surface == 3. ? world.xy : world.xz) * 1.8) - .5);
        float mesh = surface == 0. ? 0. : .16 * smoothstep(.456,.49,max(grid.x,grid.y));
        rgb = vec3(.018,.056,.109) + ink * strength *
          (.06 + luma * .40 + mesh + .70 * max(line.x,line.y));
        gl_FragColor = vec4(rgb,1.);
        return;
      }
      if (surface > 0.5 && surface < 1.5) {
        // Walnut grain, running along the length of the bench.
        float y = world.z + world.y + 0.04 * sin(world.x * 1.7 + world.z);
        rgb *= .95 + .07 * sin(53. * y) + .04 * sin(137. * y) + .08 * grain(floor(vec2(world.x, y*90.)));
      } else if (surface > 1.5 && surface < 2.5) {
        // Anti-static grid and a soft contact shadow under each instrument.
        vec2 cell = abs(fract(coord * 12.) - .5);
        vec2 p = 2. * coord - 1.;
        float edge = max(abs(p.x), abs(p.y));
        rgb += .035 * smoothstep(.46,.49,max(cell.x,cell.y));
        rgb *= .40 + .6 * smoothstep(.48, 1.08, length(p * vec2(.96,1.22)));
        rgb += (abs(id - inspected) < .5 ? accent * .65 : vec3(.12)) * smoothstep(.954,.966,edge) * (1.-smoothstep(.975,.99,edge));
      } else if (surface > 2.5 && surface < 3.5) {
        // Perforated metal panel, lit from below the top rail.
        vec2 cell = fract(world.xy * 2.65) - .5;
        float hole = 1. - smoothstep(.10,.16,length(cell));
        rgb *= 1. - .7 * hole;
        rgb += vec3(.61,.34,.16) * pow(coord.y, 7.);
        rgb *= .52 + .48 * sin(coord.x * 3.14159);
      } else if (surface > 3.5 && surface < 4.5) {
        vec2 p = coord - .5;
        rgb *= 1.34 - 1.5 * dot(p,p);
        rgb += .024 * sin(coord.y * 320.);
      } else if (surface > 4.5) {
        rgb *= .55 + .45 * smoothstep(5.,17.,length(world.xz));
        rgb = mix(rgb, vec3(.043,.048,.066), smoothstep(16.,44.,length(world.xz)));
      }
      // A warm overhead key and a cool edge reflection on the equipment.
      if (id > 0. && surface < .5) {
        ${derivatives ? `
          vec3 n = normalize(cross(dFdx(world), dFdy(world)));
          float key = max(0.,dot(n, normalize(vec3(-.6,.85,.6))));
          float rim = max(0.,dot(n,normalize(vec3(.76,.45,-.51))));
          rgb *= .84 + .32 * key;
          rgb += vec3(.16,.14,.11) * pow(key,6.) + vec3(.10,.16,.23) * pow(rim,3.);
        ` : ''}
        rgb += .05 * tint * tint;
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
  for (const [key, size, offset] of [['position',3,0], ['color',3,3], ['tool',1,6], ['material',1,7], ['uv',2,8], ['travel',1,10]]) {
    const location = gl.getAttribLocation(program, key);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 44, offset * 4);
  }
  const uniform = key => gl.getUniformLocation(program, key);
  const target = uniform('target'), angle = uniform('angle'), projection = uniform('projection');
  const inspected = uniform('inspected');
  const distance = uniform('distanceToTarget'), selected = uniform('selected');
  const picking = uniform('picking'), blueprint = uniform('blueprint');
  const origin = uniform('origin'), orientation = uniform('orientation');
  const accent = uniform('accent'), pulse = uniform('pulse');
  const pixel = new Uint8Array(4);
  let count;
  function draw(view, index, active, pick = false) {
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(projection, view.lens * canvas.height / canvas.width, view.lens);
    gl.uniform3f(target, view.x, view.y, view.z);
    gl.uniform2f(angle, view.yaw, view.pitch);
    gl.uniform1f(distance, view.distance);
    gl.uniform1i(blueprint, Number(!!view.blueprint));
    gl.uniform1f(pulse, view.pulse || 0);
    gl.uniform1f(selected, index+1);
    gl.uniform1f(inspected, active+1);
    gl.uniform1i(picking, Number(pick));
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }
  return {
    draw,
    select(station, color) {
      gl.uniform3f(origin, station.x, station.y, station.z);
      gl.uniform1f(orientation, station.angle);
      gl.uniform3fv(accent, color);
    },
    load(vertices) {
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      count = vertices.length / 11;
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
export function buildBench(bench, buttons, preview, fallback, motion) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true'); // All actions have equivalent buttons.
  const gpu = renderer(canvas);
  bench.append(canvas);
  const studio = bench.parentElement;
  let stacked, stations, view, transition, frame, actionStart;
  let active = -1, hover = -1, blueprint = false;
  const pointers = new Map();

  function preset(index) {
    const aspect = canvas.width / canvas.height;
    // A longer lens keeps the four tiers readable on narrow screens.
    const lens = index >= 0 ? 3.6 : stacked ? 6 : 3.6;
    const fit = (width, height) => lens/2 * Math.max(width / aspect, height);
    const station = stations[index];
    if (station) {
      return {
        x: station.x, y: station.y + station.center, z: station.z,
        yaw: station.angle + (index % 2 ? -.22 : .22),
        pitch: .32, lens, distance: fit(5.35,5.35) + 1
      };
    }
    return {
      x: 0, y: stacked ? 4.45 : 2.85, z: 0, yaw: 0, pitch: stacked ? .45 : .51, lens,
      distance: stacked ? fit(11.0,18.8) + 5 : fit(21.8,11.8) + 3
    };
  }

  // Draw on demand. Manual gestures interrupt a focus move, and an instrument
  // action lasts less than a second. Neither keeps a render loop alive.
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
    if (actionStart != null) {
      const t = clamp((now-actionStart)/900, 0, 1);
      const cycles = active === 6 ? 4 : active === 4 ? 2 : 1;
      view.pulse = Math.sin(t * cycles * Math.PI) ** 2;
      if (t < 1) schedule();
      else actionStart = null;
    }
    view.blueprint = blueprint;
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
  function select() {
    if (active < 0) return;
    const hex = getComputedStyle(buttons[active]).getPropertyValue('--accent').trim();
    const rgb = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255);
    gpu.select(stations[active], rgb);
  }
  function focus(index) {
    // The inspector can resize the viewport. Fit the previous view to it
    // before starting the camera move, rather than cancelling on resize.
    resize();
    active = index;
    select();
    highlight(-1);
    actionStart = null;
    view.pulse = 0;
    const to = preset(index);
    transition = motion.matches ? null : { start: performance.now(), from: { ...view }, to };
    if (!transition) Object.assign(view, to);
    schedule();
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = bench;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(2800000 / (w*h)));
    const width = Math.round(w * ratio), height = Math.round(h * ratio);
    const narrow = studio.clientWidth / studio.clientHeight < 1;
    if (stacked === narrow && canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    if (stacked !== narrow) {
      stacked = narrow;
      const model = workbench(stacked);
      stations = model.stations;
      gpu.load(model.vertices);
      select();
    }
    view = { ...preset(active), blueprint };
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
    blueprint(value) {
      blueprint = value;
      schedule();
    },
    activate() {
      if (active < 0 || motion.matches) return;
      actionStart = performance.now();
      schedule();
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', fallback);
      observer.disconnect();
      cancelAnimationFrame(frame);
      highlight(-1);
      gpu.dispose();
    }
  };
}
