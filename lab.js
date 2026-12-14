// A small, on-demand WebGL scene. Coordinates are in desk space, with Y up.
export function buildBench(shortcuts) {
  const canvas = document.createElement('canvas');
  canvas.width = 1620;
  canvas.height = 760;
  canvas.setAttribute('aria-hidden', 'true'); // The shortcuts are the keyboard controls.
  const gl = canvas.getContext('webgl', { antialias: true });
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
    attribute float tool;
    uniform vec2 angle;
    uniform float selected;
    varying vec3 tint;
    varying float id;
    void main() {
      vec3 p = position - vec3(0., 1.5, 0.);
      bool highlight = selected == tool && tool > 0.;
      if (highlight) p.y += .16;
      vec2 c = cos(angle), s = sin(angle);
      p.xz = mat2(c.x, -s.x, s.x, c.x) * p.xz;
      p.yz = mat2(c.y, s.y, -s.y, c.y) * p.yz;
      gl_Position = vec4(p / vec3(9., 4.22, -20.), 1.);
      tint = color * (highlight ? 1.18 : 1.);
      id = tool;
    }`);
  shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    uniform bool picking;
    varying vec3 tint;
    varying float id;
    void main() {
      gl_FragColor = picking ? vec4(id / 4., 0., 0., 1.) : vec4(tint, 1.);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);

  const vertices = [];
  let id = 0;
  // Each tool is drawn around its own origin, facing slightly toward the center.
  function point(x, y, z) {
    const angle = [0, .23, 0, -.23][id];
    const origin = [0, -5.15, 0, 5.15][id];
    return [origin + x * Math.cos(angle) + z * Math.sin(angle), y, z * Math.cos(angle) - x * Math.sin(angle)];
  }
  function face(a, b, c, d, color, light = 1) {
    const rgb = [16, 8, 0].map(shift => ((color >> shift) & 255) * light / 255);
    for (const v of [a, b, c, a, c, d]) vertices.push(...v, ...rgb, id);
  }
  function box(x, y, z, w, h, depth, color) {
    const corner = n => point(x + (n & 1 ? w : -w) / 2,
      y + (n & 2 ? h : -h) / 2, z + (n & 4 ? depth : -depth) / 2);
    const [a,b,c,d,e,f,g,k] = Array.from({ length: 8 }, (_, i) => corner(i));
    face(e,f,k,g,color);
    face(a,b,d,c,color,.7);
    face(a,c,g,e,color,.78);
    face(b,d,k,f,color,.65);
    face(a,b,f,e,color,.46);
    face(c,d,k,g,color,1.28);
  }
  function lens(radius, z, depth, color) {
    function ring(i, t) {
      const angle = i * Math.PI / 12;
      return point(radius * Math.cos(angle), 1.87 + radius * Math.sin(angle), t);
    }
    for (let i = 0; i < 24; i++) {
      const a = ring(i, z), b = ring(i + 1, z), center = point(0, 1.87, z);
      face(a,b,center,center,color);
      face(a,b,ring(i+1,z-depth),ring(i,z-depth),color,.8 + .42 * Math.sin(i * Math.PI / 12));
    }
  }
  const ink = 0x191925, trim = 0x3d3a4b, mint = 0x57ffd2, orange = 0xff833d;

  // Walnut bench with contrasting mats and recessed feet.
  box(0,-.38,0,16,.62,5.6,0x66362e);
  for (let i=0; i<8; i++) box(0,-.065,i*.7-2.45,16,.12,.68,i%2 ? 0x894739 : 0x924d3c);
  for (const x of [-7,7]) box(x,-1,1.8,1,.7,.9,0x34222a);
  for (const x of [-5.15,0,5.15]) {
    box(x,.025,0,4.88,.08,4.92,0x292130);
    box(x,.08,0,4,.04,3.4,0x16141e);
  }

  // Camera body, viewfinder, aperture rings and glass highlights.
  id = 1;
  box(0,.32,-.34,2.7,.43,1.65,trim);
  box(0,1.84,-.44,3.92,2.26,1.46,0x246960);
  box(0,2.88,-.44,3.95,.46,1.49,0x54ab96);
  box(-1.5,1.71,.23,.88,2.1,.75,0x1c4347);
  for (let n=0; n<7; n++) box(-1.52,1.04+n*.21,.62,.7,.065,.04,0x295757);
  box(0,3.25,-.5,1.5,.54,1.24,trim);
  box(0,3.28,.14,1,.31,.15,0xb6fff3);
  box(-1.42,3.24,-.4,.58,.24,.66,orange);
  box(1.48,2.35,.33,.31,.2,.08,mint);
  lens(1.19,.75,.55,ink);
  lens(1.08,.88,.14,0x55988c);
  lens(1.02,1.48,.61,0x302e40);
  lens(.92,1.54,.07,mint);
  lens(.86,1.59,.06,ink);
  lens(.7,1.63,.05,0x28526b);
  lens(.53,1.66,.04,0x152b45);
  lens(.36,1.68,.03,0x090f24);
  box(-.28,2.12,1.71,.27,.19,.04,0xabe9ff);
  box(.34,1.55,1.71,.12,.11,.04,mint);

  // Receipt scanner and a strip of thermal paper.
  id = 2;
  box(0,.28,0,3.7,.36,3.14,ink);
  box(0,.94,0,3.94,1.18,3.34,0x8154bb);
  box(0,1.64,-.41,3.94,.42,2.53,0xaa7ae1);
  box(0,1.85,-.38,3.2,.08,.66,ink);
  box(0,3.06,-.36,2.6,2.36,.08,0xffefdf);
  box(0,4.23,-.68,2.6,.09,.7,0xf9e4fd);
  box(0,3.95,-.30,1.35,.12,.05,0x695376);
  for (let i=0; i<5; i++) {
    box(-.48,3.6-i*.22,-.31,i%2 ? .8 : 1.2,.072,.04,trim);
    box(.77,3.6-i*.22,-.31,.48,.072,.04,trim);
  }
  for (let i=0; i<18; i++) box(-.92+i*.11,2.28,-.31,i%3 ? .04 : .09,.3,.04,ink);
  box(0,1,1.69,3.1,.42,.09,0x402658);
  box(0,1,1.75,2.77,.12,.05,0xe6abff);
  box(-1.28,1.62,1.21,.62,.2,.49,mint);
  box(-.53,1.62,1.21,.62,.2,.49,0xe8b7ff);

  // CRT terminal, glowing prompt and a mechanical keyboard.
  id = 3;
  box(0,.33,-.83,3.35,.47,2.18,trim);
  box(0,2.13,-1,3.5,2.96,1.78,0x885447);
  box(0,2.13,-.03,3.86,3.26,.78,0xce7849);
  box(0,2.23,.38,3.42,2.46,.18,0x472835);
  box(0,2.23,.5,3.17,2.23,.15,0x1c1420);
  for (let i=-2; i<=2; i++) box(-.45-Math.abs(i)*.17,2.23+i*.17,.59,.19,.19,.06,orange);
  box(.21,1.9,.59,.73,.16,.06,orange);
  box(1.42,.76,.39,.26,.11,.09,mint);
  box(0,.22,1.61,3.75,.25,1.22,trim);
  for (let i=0; i<12; i++) {
    for (let j=0; j<4; j++) {
      box(-1.65+i*.3,.39,1.18+j*.28,.26,.16,.23,i===0 || j===3 ? 0xed8252 : 0xffcc9d);
    }
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  for (const [key, size, offset] of [['position',3,0], ['color',3,3], ['tool',1,6]]) {
    const location = gl.getAttribLocation(program, key);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 28, offset * 4);
  }
  const angle = gl.getUniformLocation(program, 'angle');
  const selected = gl.getUniformLocation(program, 'selected');
  const picking = gl.getUniformLocation(program, 'picking');
  let current = 0;
  function draw(x = 0, y = 0, active = current, pick = false) {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(angle, x * .22, .39 + y * .14);
    gl.uniform1f(selected, active);
    gl.uniform1i(picking, Number(pick));
    gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 7);
  }

  // Use a flat color pass for hit testing, independent of viewport and angle.
  const pixel = new Uint8Array(4);
  function select(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    draw(x-.5, y-.5, 0, true);
    gl.readPixels(Math.floor(x*canvas.width), canvas.height-1-Math.floor(y*canvas.height),
      1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    const tool = Math.round(pixel[0] / 64);
    draw(x-.5, y-.5, tool || current);
    canvas.style.cursor = tool ? 'pointer' : 'default';
    shortcuts.forEach((button, index) => button.classList.toggle('active', tool === index+1));
    return shortcuts[tool-1];
  }
  canvas.onpointermove = select;
  canvas.onclick = event => select(event)?.click();
  canvas.onpointerleave = () => {
    shortcuts.forEach(button => button.classList.remove('active'));
    draw();
  };
  draw();
  return {
    canvas,
    highlight(index) {
      current = index + 1;
      draw();
    }
  };
}
