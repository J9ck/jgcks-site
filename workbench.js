// Desk coordinates are in world units, Y up. Each tool has its own origin
// and viewing angle, shared by its geometry, picking ID and inspection camera.
export function workbench(stacked) {
  // Keep the original four projects together on the upper shelf. A phone
  // gets two columns so every object is still large enough to tap.
  const columns = stacked ? 2 : 4;
  const centers = [1.85, 2.05, 1.52, 1.83, 2, 1.67, 1.55, 1.62];
  const rows = centers.length / columns;
  const rise = 2.15, spacing = 5.45;
  const stations = centers.map((center, i) => {
    const row = Math.floor(i / columns);
    const col = i % columns - (columns - 1)/2;
    return {
      x: col * 4.94, y: (rows-1-row)*rise, z: (row-(rows-1)/2)*spacing,
      angle: -col * (stacked ? .23 : .135), center
    };
  });
  const vertices = [];
  // For movable parts, the last attribute is the travel along the local
  // axis. The vertex shader animates them without rebuilding the mesh.
  let id = 0, travel = 0;
  function point(x,y,z) {
    if (!id) return [x,y,z];
    const station = stations[id-1];
    const c = Math.cos(station.angle), s = Math.sin(station.angle);
    return [station.x + x*c + z*s, station.y+y, station.z + z*c - x*s];
  }
  function face(a,b,c,d,color,light=1,material=0) {
    const rgb = [16,8,0].map(shift => ((color >> shift) & 255) * light / 255);
    function vertex(p,u,v) { vertices.push(...p,...rgb,id,material,u,v,travel); }
    vertex(a,0,0); vertex(b,1,0); vertex(c,1,1);
    vertex(a,0,0); vertex(c,1,1); vertex(d,0,1);
  }
  function box(x, y, z, w, h, depth, color, surface=0) {
    const corner = n => point(x + (n & 1 ? w : -w) / 2,
      y + (n & 2 ? h : -h) / 2, z + (n & 4 ? depth : -depth) / 2);
    const [a,b,c,d,e,f,g,k] = Array.from({ length: 8 }, (_, i) => corner(i));
    face(e,f,k,g,color,1,surface === 1 || surface === 3 || surface === 4 ? surface : 0);
    face(a,b,d,c,color,.67);
    face(a,c,g,e,color,.76);
    face(b,d,k,f,color,.59);
    face(a,b,f,e,color,.4);
    face(c,d,k,g,color,1.16,surface === 3 || surface === 4 ? 0 : surface);
  }

  // Rounded housings with a narrow bevel that catches the overhead light.
  function housing(x,y,z,w,h,d,r,color) {
    const rim = Math.min(r/3, .045, d/3);
    const mid = point(x,y,z+d/2);
    function ring(i, inset, depth) {
      const quadrant = Math.floor(i/7) % 4;
      const angle = (quadrant + i%7/6)*Math.PI/2;
      const sx = quadrant === 0 || quadrant === 3 ? 1 : -1;
      const sy = quadrant < 2 ? 1 : -1;
      return point(x + sx*(w/2-r) + Math.cos(angle)*(r-inset),
        y + sy*(h/2-r) + Math.sin(angle)*(r-inset), z+depth);
    }
    for (let i=0; i<28; i++) {
      const light = Math.sin((Math.floor(i/7)+(i%7+.5)/7)*Math.PI/2);
      const a = ring(i,0,-d/2), b = ring(i+1,0,-d/2);
      const c = ring(i+1,0,d/2-rim), f = ring(i,0,d/2-rim);
      const e = ring(i,rim,d/2), g = ring(i+1,rim,d/2);
      face(a,b,c,f,color,.8+.44*light);
      face(f,c,g,e,color,1.08+.37*light);
      face(mid,e,g,mid,color);
      face(point(x,y,z-d/2),a,b,a,color,.57);
    }
  }
  function disc(x,y,z,r,d,color) {
    const edge = (i,t) => point(x + r*Math.cos(i*Math.PI/24), y + r*Math.sin(i*Math.PI/24), t);
    for (let i=0; i<48; i++) {
      const a = edge(i,z), b = edge(i+1,z), center = point(x,y,z);
      face(a,b,center,center,color);
      face(a,b,edge(i+1,z-d),edge(i,z-d),color,.85 + .5*Math.sin(i*Math.PI/24));
    }
  }
  const ink = 0x151620, trim = 0x393943, steel = 0x777b88, mint = 0x63e9c2;
  const orange = 0xff8950, violet = 0xbe9bff, gold = 0xffb352;
  const wood = 0x613926;
  const width = stacked ? 10.9 : 21;
  const depth = spacing * rows + 1;
  const back = -depth/2;
  const height = (rows - 1)*rise + 6;
  const edge = width/2;
  // Walnut slab, steel frame, perforated backsplash and a warm task light.
  box(0,-4.55,0,100,.1,100,0x191923,5);
  box(0,-.32,0,width,.64,depth,wood,1);
  box(0,-.16,depth/2,width,.026,.025,0xb4794b);
  box(0,-.72,0,width-.7,.21,depth-.5,trim);
  for (const side of [-1,1]) {
    for (const z of [back+.5,-back-.5]) box((edge-.6)*side,-2.6,z,.43,3.8,.48,trim);
    box((edge-.6)*side,-3.7,0,.32,.29,depth-.95,trim);
    box((edge-.32)*side,height/2,back,.24,height,.26,trim);
    box((edge-.32)*side,height/2,back+.14,.08,height-.2,.04,steel);
  }
  box(0,height/2,back-.12,width-.72,height,.22,0x30313a,3);
  box(0,height,back+.18,width-.32,.26,.86,trim);
  box(0,height-.16,back+.42,width-1.55,.095,.28,0xffdfa9);
  box(0,height-.24,back+.43,width-1.55,.05,.24,0xa76a43);
  box(0,-1.2,back+.54,width-1,.42,.3,trim);
  for (let row=1; row<rows; row++) {
    const front = (rows/2-row)*spacing;
    box(0,(row-.5)*rise,(back+front)/2,width-.18,rise,front-back,wood,1);
    box(0,row*rise-.22,front,width-.32,.12,.08,trim);
  }

  const rose = 0xff91ab, lime = 0xa9dd80, sky = 0x79c9ff, ice = 0xb0c2f9;
  const accents = [mint,violet,gold,orange,rose,lime,sky,ice];

  // Each cutting mat doubles as a larger tap target.
  for (let i=0; i<stations.length; i++) {
    id = i+1;
    box(0,.04,0,4.30,.08,4.85,0x252832,2);
    box(0,.092,2.25,1.35,.024,.058,accents[i]);
  }

  // ASL Vision · camera with knurled focus ring, shutter and coated glass.
  id = 1;
  box(0,.26,-.4,2.95,.36,1.58,ink);
  box(0,.52,-.4,2.45,.2,1.25,steel);
  housing(0,1.83,-.44,3.94,2.44,1.5,.21,0x296960);
  housing(0,2.92,-.44,3.96,.52,1.55,.12,0x64bca6);
  housing(-1.51,1.77,.25,.85,2.13,.74,.15,0x193c3c);
  for (let n=0; n<8; n++) box(-1.52,1.03+n*.21,.64,.62,.052,.04,0x305451);
  housing(0,3.28,-.51,1.45,.65,1.24,.16,trim);
  housing(0,3.32,.14,1,.34,.13,.08,0xa5e7dd);
  box(-1.41,3.26,-.4,.72,.16,.78,ink);
  box(-1.41,3.41,-.4,.53,.14,.59,orange);
  for (let i=0; i<5; i++) box(1.17+i*.12,3.24,-.4,.086,.13,.7,trim);
  disc(1.56,2.45,.38,.098,.08,mint);
  const lens = (r,z,d,col) => disc(.04,1.81,z,r,d,col);
  lens(1.18,.76,.54,ink);
  lens(1.09,.91,.16,0x79ab9e);
  travel = .28;
  lens(1.03,1.46,.58,0x252733);
  for (let i=0; i<6; i++) lens(1.049,1+i*.082,.03,trim);
  lens(.98,1.49,.045,mint);
  lens(.925,1.53,.05,ink);
  lens(.775,1.56,.036,0x3a657a);
  lens(.66,1.58,.026,0x193e55);
  lens(.53,1.60,.023,0x102a42);
  lens(.387,1.63,.036,0x070e20);
  disc(-.22,2.12,1.65,.136,.03,0xb0efff);
  disc(-.42,1.98,1.66,.06,.04,0x75c0ce);
  disc(.37,1.52,1.65,.071,.03,mint);
  travel = 0;

  // J & S Auditing · scanner, feed rollers and a strip of thermal paper.
  id = 2;
  box(0,.25,0,3.56,.34,3.12,ink);
  housing(0,.99,0,3.84,1.26,3.26,.23,0x7750ac);
  housing(0,1.63,-.38,3.84,.48,2.49,.11,0xb18ae1);
  box(0,1.88,-.42,3.18,.08,.68,ink);
  travel = -1.18;
  box(0,3.11,-.4,2.56,2.42,.064,0xffefdd);
  box(0,4.32,-.71,2.56,.075,.68,0xe2d2c2);
  box(0,4.16,-1,2.56,.28,.06,0xd7bfb0);
  box(0,3.97,-.358,1.43,.13,.027,0x584568);
  for (let i=0; i<5; i++) {
    const w = [.8,1.22,.98,.71,1.24][i];
    box(-1+w/2,3.62-i*.22,-.358,w,.061,.025,trim);
    box(.77,3.62-i*.22,-.358,.48,.061,.025,trim);
  }
  for (let i=0; i<18; i++) box(-.92+i*.11,2.28,-.358,i%3 ? .04 : .09,.3,.025,ink);
  travel = 0;
  housing(0,.99,1.65,3.1,.42,.09,.17,0x342142);
  housing(0,.99,1.71,2.77,.105,.05,.052,0xe6abff);
  for (let i=0; i<3; i++) box(-1.26+i*.61,1.66,1.2,.48,.15,.43,i===0 ? mint : violet);
  for (let i=0; i<8; i++) box(1+i*.092,1.635,1.2,.038,.09,.44,0x412558);

  function keyboard(y,z,keys,accent) {
    box(0,y,z,3.52,.07,1.21,ink);
    for (let i=0; i<12; i++) {
      for (let j=0; j<4; j++) {
        if (j === 3 && i>3 && i<9) continue;
        const space = j === 3 && i === 3;
        box(-1.57+i*.286+(space ? .715 : 0),y+.09,z-.42+j*.279,space ? 1.68 : .243,.104,.23,
          space || i===0 || (i===11 && j===2) ? accent : keys);
      }
    }
  }

  // SkillsRI · laptop with an illustrative chart, no student records.
  id = 3;
  housing(0,.22,.17,4.02,.21,3.26,.09,0x999da8);
  box(0,.33,-1.22,3.77,.17,.16,ink);
  housing(0,1.71,-1.28,4.02,2.75,.22,.14,0x838998);
  housing(0,1.72,-1.15,3.945,2.68,.065,.12,ink);
  disc(0,2.967,-1.09,.044,.033,steel);
  box(0,1.69,-1.10,3.68,2.29,.055,0x212230,4);
  box(0,2.65,-1.06,3.66,.31,.044,0x393847);
  for (let i=0; i<3; i++) disc(-1.64+i*.16,2.64,-1.03,.048,.014,[orange,gold,mint][i]);
  for (let i=0; i<6; i++) {
    const h = [.41,.64,.52,.85,1.0,1.39][i];
    travel = h;
    box(-1.46+i*.304,.85+h/2,-1.032,.21,h,.04,i===5 ? gold : 0xb27136);
  }
  travel = 0;
  box(-.69,.84,-1.046,1.97,.04,.045,steel);
  for (let i=0; i<3; i++) {
    disc(.62,2.05-i*.49,-1.036,.112,.05,[mint,violet,gold][i]);
    box(1.21,2.07-i*.49,-1.038,.82-i*.11,.072,.05,0xd5d4e3);
    box(1.08,1.92-i*.49,-1.038,.55,.043,.05,steel);
  }
  keyboard(.35,-.29,trim,0xca863f);
  box(0,.333,1.03,1.46,.03,.86,steel);
  box(0,.352,1.03,1.4,.018,.81,0x9ca2b1);
  box(0,.205,1.808,.66,.042,.026,ink);

  // Ziggy · CRT terminal with a prompt and mechanical keyboard.
  id = 4;
  box(0,.34,-.87,3.26,.5,2.04,trim);
  housing(0,2.08,-1,3.5,2.96,1.78,.28,0x864d41);
  housing(0,2.13,-.09,3.88,3.23,.84,.26,0xd67b49);
  housing(0,2.25,.34,3.48,2.51,.23,.18,0x492936);
  box(0,2.25,.463,3.17,2.23,.05,0x281623,4);
  for (let i=-2; i<=2; i++) box(-.45-Math.abs(i)*.17,2.23+i*.17,.519,.19,.19,.065,orange);
  travel = 1;
  box(.21,1.9,.519,.73,.16,.065,orange);
  travel = 0;
  disc(1.42,.766,.357,.086,.045,mint);
  for (let i=0; i<9; i++) box(-1.44+i*.105,.77,.34,.05,.147,.035,0x6d332d);
  housing(0,.189,1.48,3.76,.20,1.41,.09,trim);
  keyboard(.3,1.48,0xffce9d,0xe57846);

  // Romindr · phone on a charging stand, with a heart on the lock screen.
  id = 5;
  housing(0,.22,0,3.25,.26,1.95,.12,trim);
  box(0,.9,-.48,1.02,1.3,.5,steel);
  housing(0,2.13,0,2.14,3.89,.32,.32,rose);
  housing(0,2.13,.18,2.06,3.83,.09,.29,ink);
  housing(0,2.13,.23,1.91,3.68,.06,.235,0x52243d);
  housing(0,3.78,.275,.69,.16,.035,.08,ink);
  disc(.2,3.78,.304,.043,.023,0x394760);
  for (const side of [-1,1]) {
    travel = .22;
    disc(.287*side,2.56,.29,.325,.025,rose);
    travel = 0;
    box(side*1.086,2.95,.015,.036,.48,.075,rose);
  }
  const heart = (x,y) => point(x,y,.29);
  travel = .22;
  face(heart(-.528,2.342),heart(0,1.79),heart(.528,2.342),heart(0,2.58),rose);
  travel = 0;
  housing(0,1.34,.28,1.16,.096,.03,.046,0xffd1d9);
  housing(0,1.11,.28,.75,.067,.03,.032,rose);
  housing(0,.47,.28,.66,.055,.03,.025,0xffffff);

  // Cashin’ · desk calculator with a segmented display.
  id = 6;
  housing(0,.22,0,3.07,.25,1.77,.12,ink);
  housing(0,1.86,0,2.9,3.34,.96,.24,0x4b7454);
  housing(0,2.79,.5,2.53,.92,.1,.12,ink);
  box(0,2.79,.57,2.28,.68,.03,0x213524,4);
  function digit(x,y,z,number,color) {
    const lit = ['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abfgcd'][number];
    for (const [segment,dx,dy] of [['a',0,2],['b',1,1],['c',1,-1],['d',0,-2],['e',-1,-1],['f',-1,1],['g',0,0]]) {
      if (lit.includes(segment)) box(x+dx*.12,y+dy*.12,z,dx ? .046 : .214,dx ? .21 : .042,.023,color);
    }
  }
  travel = 1;
  [1,2,5,0].forEach((n,i) => digit(-.65+i*.47,2.79,.61,n,lime));
  disc(.04,2.56,.62,.034,.023,lime);
  travel = 0;
  for (let row=0; row<4; row++) {
    for (let col=0; col<4; col++) {
      const x = (col-1.5)*.64, y = 2-row*.45;
      travel = col === 3 && row === 3 ? -.084 : 0;
      housing(x,y,.55,.536,.35,.2,.08,col === 3 ? lime : row ? ink : 0x9caea6);
      const color = col===3 || !row ? ink : steel;
      box(x,y,.658,.15,.035,.02,color);
      if (col===3 && row===1) box(x,y,.658,.035,.16,.02,color);
      if (col===3 && row===3) box(x,y-.08,.658,.15,.035,.02,color);
    }
  }
  travel = 0;

  // WXIN · tabletop radio tuned to 90.7 FM.
  id = 7;
  for (const side of [-1,1]) {
    box(side*1.34,.19,0,.48,.22,1.27,ink);
    housing(side*1.46,2.88,-.16,.18,1.15,.32,.07,steel);
  }
  housing(0,3.41,-.16,3.1,.23,.42,.1,trim);
  housing(0,1.55,0,4,2.55,1.47,.25,0x39799c);
  housing(0,1.57,.74,3.81,2.32,.09,.19,0x18334b);
  const speaker = (r,z,color) => disc(-.77,1.57,z,r,.076,color);
  speaker(1.01,.857,sky);
  speaker(.955,.89,ink);
  travel = .14;
  speaker(.8,.91,trim);
  speaker(.62,.953,0x21202d);
  speaker(.39,.976,ink);
  speaker(.275,1.003,steel);
  travel = 0;
  housing(1.03,2.06,.815,1.42,.81,.084,.07,ink);
  [9,0,7].forEach((n,i)=>digit(.59+i*.42,2.06,.87,n,sky));
  disc(1.22,1.83,.88,.032,.02,sky);
  for (let i=0; i<2; i++) {
    const x=.68+i*.72;
    disc(x,1.12,.925,.298,.15,steel);
    disc(x,1.12,.972,.238,.07,trim);
    box(x,1.27,.976,.04,.135,.024,sky);
  }

  // Home lab · rack with removable drive bays and a network switch.
  id = 8;
  housing(0,1.65,0,3.59,3.05,2.55,.14,0x414555);
  housing(0,1.64,1.26,3.35,2.89,.13,.105,ink);
  for (let i=0; i<4; i++) {
    const y=.65+i*.55;
    travel = i === 2 ? .85 : 0;
    housing(0,y,1.36,3.1,.465,.13,.055,0x626d86);
    for (let j=0; j<14; j++) box(-1.28+j*.125,y,1.43,.05,.26,.04,ink);
    box(.97,y,1.43,.78,.24,.05,trim);
    disc(.8,y,1.47,.056,.025,i===2 ? gold : mint);
    disc(1.12,y,1.47,.056,.025,ice);
  }
  travel = 0;
  for (let j=0; j<8; j++) {
    box(-1.31+j*.297,2.76,1.36,.23,.19,.08,steel);
    box(-1.31+j*.297,2.76,1.41,.19,.12,.04,ink);
  }
  disc(1.24,2.76,1.405,.151,.086,ice);
  disc(1.24,2.76,1.435,.093,.054,trim);
  return { vertices: new Float32Array(vertices), stations };
}
