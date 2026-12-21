import * as THREE from 'three';

const cube = new THREE.BoxGeometry();
const oval = new THREE.SphereGeometry(0.5, 9, 6);
const spike = new THREE.ConeGeometry(0.5, 1, 9);
const disk = new THREE.CylinderGeometry(0.5, 0.5, 1, 32);
const materials = new Map();
const sides = [-1, 1];
const ink = 0x211c32, cream = 0xffedc9, white = 0xfffaf4, gold = 0xffbe22;
const pink = 0xff899d, brown = 0x733d2c, red = 0xeb3046, ice = 0x9fffff;

function group(parent, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.position.set(x, y, z);
  parent?.add(node);
  return node;
}

function part(geometry, parent, color, x, y, z, w, h, d) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({
    color, roughness: color === gold ? .3 : color === ink ? .38 : .76,
    metalness: color === gold ? .63 : 0,
  }));
  const mesh = new THREE.Mesh(geometry, materials.get(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}

const ball = part.bind(null, oval);
const box = part.bind(null, cube);
const cone = part.bind(null, spike);

const dot = part.bind(null, new THREE.SphereGeometry(.5, 5, 3));
const jewel = part.bind(null, new THREE.OctahedronGeometry(.5));
const bead = part.bind(null, new THREE.SphereGeometry(.5, 7, 4));
const dome = part.bind(null, new THREE.SphereGeometry(.5, 14, 10));
const post = part.bind(null, new THREE.CylinderGeometry(.44, .5, 1, 9));
const band = part.bind(null, new THREE.CylinderGeometry(.5, .5, 1, 12));
const bevel = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3);
const vertex = new THREE.Vector3(), core = new THREE.Vector3();
for (let i = 0; i < bevel.attributes.position.count; i++) {
  vertex.fromBufferAttribute(bevel.attributes.position, i);
  core.copy(vertex).multiplyScalar(3).clampScalar(-.34, .34);
  vertex.multiplyScalar(3).sub(core).normalize();
  bevel.attributes.normal.setXYZ(i, ...vertex);
  vertex.multiplyScalar(.16).add(core);
  bevel.attributes.position.setXYZ(i, ...vertex);
}
const soft = part.bind(null, bevel);
const smile = part.bind(null, new THREE.TorusGeometry(.5, .085, 5, 10, 2.22).rotateZ(-2.68));
const stripe = part.bind(null, new THREE.TorusGeometry(.5, .055, 5, 10, 2.55).rotateZ(.296));

// Neutral pose dimensions in rig space, measured once per species.
const bounds = new Map();
const species = [
  ['Bunny', 0.72, white], ['Calf', 1.12, white], ['Hen', 0.75, 0xffdd99], ['Duck', 0.81, 0xbc8150], ['Unicorn', 1.95, white],
  ['Squirrel', 0.74, 0xe17632], ['Fox', 0.96, 0xfa6328], ['Deer', 1.81, 0xce7439], ['Owl', 0.88, 0x975338], ['Bear', 1.72, 0x884623],
  ['Zebra', 1.65, white], ['Giraffe', 2.4, 0xffbf43], ['Rhino', 1.66, 0x8895b5], ['Elephant', 2.34, 0x849ad0], ['Lion', 1.7, 0xffb62d],
  ['Monkey', 0.96, 0x99512a], ['Parrot', 0.85, red], ['Sloth', 1.04, 0xb38b69], ['Tiger', 1.42, 0xff8421], ['Gorilla', 1.85, 0x443c59],
  ['Penguin', 0.9, 0x202947], ['Seal', 0.76, 0xc7dcec], ['Bison', 1.74, 0x814126], ['Mammoth', 2.4, 0x994f32], ['Ice Dragon', 2.36, 0x38bbfa],
];

export function makeAnimal(zone, rarity) {
  const [name, height, fur] = species[zone * 5 + rarity];
  const root = group();
  root.name = name;
  const rig = group(root);
  const bird = ['Hen', 'Duck', 'Owl', 'Parrot', 'Penguin'].includes(name);
  const dragon = name === 'Ice Dragon';
  const seal = name === 'Seal';
  const tall = name === 'Giraffe';
  const elephant = name === 'Elephant' || name === 'Mammoth';
  const ape = ['Monkey', 'Sloth', 'Gorilla'].includes(name);
  const heavy = elephant || ['Rhino', 'Bison', 'Gorilla', 'Bear'].includes(name);
  const hoof = ['Calf','Giraffe','Zebra','Unicorn','Deer','Bison'].includes(name);
  const small = ['Bunny','Squirrel','Monkey','Sloth'].includes(name);
  const hip = seal ? 0.35 : bird ? 0.55 : tall ? 1.18 : small ? .57 : heavy ? .77 : .69;
  const width = heavy ? 1.24 : 0.92;
  const depth = bird ? 0.95 : small ? 1.23 : 1.55;
  const body = group(rig, 0, hip, 0);
  const head = group(body, 0, tall ? 1.58 : bird ? 0.71 : seal ? 0.33 : 0.47, bird ? 0.28 : small ? .55 : 0.74);
  const tail = group(body, 0, 0.1, -depth * 0.43);
  const legs = [], wings = [];
  const face = name === 'Duck' ? 0x07866b : name === 'Bison' ? 0x482736 : fur;
  const accent = rarity === 4 ? gold : cream;
  dome(body, fur, 0, 0.04, 0, width, seal ? 0.7 : bird ? 1.13 : width, depth);
  dome(head, face, 0, 0, 0, 1, .92, .94);
  head.scale.setScalar(small || bird ? 1.19 : heavy ? 1.11 : 1.13);
  const eyes = [];
  if (bird || ape || dragon || name === 'Bunny') ball(body, dragon ? ice : cream, 0, 0, 0.27, 0.75, 0.91, 0.51);
  if (tall || name === 'Deer' || name === 'Unicorn' || name === 'Zebra') {
    ball(body, fur, 0, head.position.y / 2, 0.55, 0.52, head.position.y + 0.48, 0.55).rotation.x = tall ? 0.24 : 0.46;
  }
  for (const s of sides) {
    if (!seal) {
      for (const end of bird ? [0] : sides) {
        const arm = ape && end === 1;
        const joint = group(rig, s * width * (arm ? 0.44 : 0.27), hip, end * depth * .29);
        const size = bird ? 0.11 : arm || heavy ? 0.36 : 0.22;
        post(joint, bird ? gold : fur, 0, -hip * .45, 0, size, hip * .9, size);
        if (!bird) bead(joint, fur, 0, -.06, 0, size * 1.24, hip * .81, size * 1.31);
        const paw = bird ? 0xff9322 : dragon ? ice : hoof ? ink : small || name === 'Fox' ? cream : fur;
        (hoof ? post : ball)(joint, paw, 0, -.85 * hip, .05, size + .09, .3 * hip, size + .19);
        if (heavy || dragon || name === 'Tiger' || name === 'Lion') {
          for (const toe of [-1,0,1]) dot(joint, dragon ? white : cream, toe * size * .31,
            -hip + .068, size * .5 + .085, .087, .092, .13);
        }
        legs.push([joint, s * (end || 1)]);
      }
    }
    if (bird || dragon || seal) {
      const wing = group(body, s * 0.37, seal ? -0.16 : 0.26, seal ? 0.24 : 0);
      const span = dragon ? 1.26 : 0.64;
      ball(wing, dragon ? 0x527bfc : name === 'Parrot' ? 0x197bff : fur, s * span / 2, 0, -0.06, span, 0.18, 0.74);
      if (dragon || name === 'Parrot') {
        for (let j = 0; j < 3; j++) {
          cone(wing, dragon ? ice : gold, s * span * (0.36 + j * 0.22), 0, -0.39, span * 0.38, 0.79 - j * 0.13, 0.14).rotation.x = -Math.PI / 2;
        }
      }
      wings.push([wing, s]);
      if (bird || dragon) wing.rotation.z = s * (dragon ? .48 : -1.27);
    }
    if (name === 'Owl' || name === 'Penguin' || ape || name === 'Parrot') {
      ball(head, cream, s * 0.19, 0.06, 0.31, 0.43, 0.47, 0.23);
    }
    if (name === 'Sloth') ball(head, brown, s * 0.23, 0.04, 0.4, 0.35, 0.16, 0.08).rotation.z = -s * 0.42;
    const eye = name === 'Owl' ? .256 : .186;
    const lid = group(head, s * .206, .067, .427);
    eyes.push(lid);
    lid.rotation.y = s * .26;
    ball(lid, name === 'Owl' ? gold : white, 0, 0, 0, eye, eye * 1.15, .096);
    ball(lid, ink, -s * .008, .003, .024, eye * .84, eye, .104);
    dot(lid, white, -.026, .038, .071, .045, .045, .027);
    if (bird || small || seal || name === 'Unicorn') bead(head, pink, s * .313, -.066, .362, .126, .057, .042).rotation.y = s * .61;
    if (heavy || name === 'Tiger' || name === 'Lion') bead(head, brown, s * .22, .194, .383, .176, .045, .066).rotation.z = s * .21;

    if (elephant) {
      ball(head, fur, s * 0.5, 0, -0.08, 0.68, 0.94, 0.29);
      ball(head, name === 'Mammoth' ? brown : pink, s * 0.55, 0, 0.025, 0.42, 0.69, 0.12);
      const tusk = name === 'Mammoth' ? 0.86 : 0.48;
      cone(head, cream, s * 0.25, -0.28, 0.36 + tusk / 2, 0.19, tusk, 0.19).rotation.x = 1.46;
      if (name === 'Mammoth') cone(head, cream, s * 0.25, -0.12, 1.13, 0.14, 0.39, 0.14).rotation.x = 0.45;
    } else if (name === 'Bunny') {
      ball(head, white, s * 0.21, 0.61, 0, 0.23, 0.86, 0.24).rotation.z = -s * 0.19;
      ball(head, pink, s * 0.21, 0.63, 0.07, 0.13, 0.65, 0.13).rotation.z = -s * 0.19;
    } else if (['Fox', 'Owl', 'Squirrel', 'Zebra', 'Deer', 'Unicorn'].includes(name)) {
      cone(head, fur, s * 0.32, 0.39, 0, 0.34, 0.49, 0.27).rotation.z = -s * 0.32;
      cone(head, name === 'Fox' ? ink : pink, s * 0.32, 0.39, 0.076, 0.19, 0.31, 0.16).rotation.z = -s * 0.32;
    } else if (!bird && !seal && !dragon) {
      ball(head, face, s * 0.4, ape ? 0.02 : 0.29, 0, 0.32, 0.33, 0.2);
      ball(head, accent, s * 0.41, ape ? 0.02 : 0.29, 0.075, 0.19, 0.18, 0.095);
    }
    if (name === 'Deer' || tall) {
      post(head, brown, s * 0.205, 0.54, -0.08, 0.075, 0.48, 0.085).rotation.z = -s * 0.27;
      if (tall) ball(head, brown, s * 0.26, 0.77, -0.08, 0.16, 0.16, 0.16);
      else post(head, brown, s * 0.34, 0.61, -0.08, 0.08, 0.39, 0.08).rotation.z = -s * 0.91;
    }
    if (dragon || name === 'Bison' || name === 'Calf') {
      cone(head, dragon ? ice : cream, s * 0.33, 0.4, -0.04, 0.21, dragon ? 0.83 : 0.49, 0.23).rotation.z = -s * 0.59;
    }
    if (name === 'Tiger' || name === 'Zebra') {
      for (let j = -1; j <= 1; j++) {
        if (s === 1) stripe(body, ink, 0, .04, j * .32, j ? .825 : .923, j ? .825 : .923, .89);
      }
      for (let j = 0; j < 2; j++) cone(head, ink, s * .397, -.012 - j * .093, .211, .121, .22, .102).rotation.x = 1.42;
    }
    if (tall || name === 'Calf') {
      for (let j = -1; j <= 1; j++) bead(body, tall ? brown : ink, s * (j ? .383 : .421), .05 + j * .1, j * .32, .112, j ? .3 : .4, .31);
      if (tall) for (let j = -1; j <= 1; j++) bead(body, brown, s * .224, .93 + j * .32, .57 + j * .08, .107, .24, .23);
    }
    if (name === 'Deer') {
      for (let j = -1; j <= 1; j++) bead(body, cream, s * .374, .276, j * .21, .086, .104, .118);
    }
    if (name === 'Fox' || name === 'Tiger' || name === 'Lion') {
      for (let j = 0; j < 2; j++) cone(head, cream, s * .329, -.14 - .084*j, .171, .254, .33, .245).rotation.z = -s * 2.12;
    }
  }

  if (name === 'Bunny') {
    for (const s of sides) soft(head, white, s * .036, -.24, .54, .068,.094,.046);
  }
  if (name === 'Calf') {
    band(body, red, 0,.246,.56,.83,.118,.77).rotation.x = -.55;
    bead(body, gold, 0,.027,.92,.158,.175,.14);
    bead(head, ink, -.264,.231,.26,.331,.261,.16).rotation.y = -.68;
  }
  if (name === 'Unicorn') {
    for (let j=0;j<3;j++) {
      ball(tail, [pink,0xb075ff,ice][j], .079*(j-1), -.13, -.24-j*.084,.145,.29,.87).rotation.x = -.57;
      band(head, j%2 ? pink : gold,0,.5+j*.099,.177+j*.023,.196-j*.036,.045,.196-j*.036).rotation.x=.23;
    }
  }
  if (dragon) {
    for (let j=0;j<5;j++) jewel(body, ice,0,.485-j*.046,-.205*j,.21,.57-j*.04,.34).rotation.x=-.51;
    for (const s of sides) {
      cone(head, 0x4877ef,s*.421,.17,-.069,.274,.57,.245).rotation.z=-s*1.04;
      cone(head, white,s*.159,-.272,.502,.071,.153,.074).rotation.x=Math.PI;
    }
    jewel(tail, ice,0,0,-1,.269,.356,.54);
  }
  if (name === 'Tiger' || name === 'Zebra') {
    for (let j = -1; j <= 1; j++) cone(head, ink, j * .126, .326, .296, .098, .29, .107).rotation.x = 2.37;
  }
  if (bird) {
    if (name === 'Duck') ball(head, 0xff9723, 0, -0.1, 0.5, 0.55, 0.17, 0.56);
    else cone(head, gold, 0, -0.09, 0.51, 0.28, 0.38, 0.25).rotation.x = 1.79;
    if (name === 'Hen' || name === 'Parrot') {
      for (let j = -1; j <= 1; j++) ball(head, name === 'Hen' ? red : gold, 0, 0.42, j * 0.16, 0.14, 0.39 - Math.abs(j) * 0.09, 0.24);
    }
    for (let j = -1; j <= 1; j++) {
      const plume = bead(tail, name === 'Parrot' ? [gold,red,0x1396ff][j+1] : face, j*.118,.133,-.257,.19,.16,.72);
      plume.rotation.set(name === 'Hen' ? .95 : .41, -j*.31,0);
    }
    ball(tail, name === 'Parrot' ? 0x1595fc : face, 0, 0.09, -0.18, 0.41, 0.22, 0.65).rotation.x = 0.49;
  } else if (elephant) {
    ball(head, fur, 0, -0.45, 0.49, 0.31, 1.09, 0.32).rotation.x = -0.2;
    ball(head, fur, 0, -0.86, 0.7, 0.29, 0.28, 0.47);
    for (const s of sides) bead(head, brown, s * .051, -.834, .913, .048, .058, .033);
    if (name === 'Mammoth') for (let j = -1; j <= 1; j++) cone(head, brown, j * 0.19, 0.34, 0.26, 0.33, 0.41, 0.35).rotation.x = 2.84;
  } else {
    ball(head, name === 'Calf' ? pink : dragon ? ice : cream, 0, -0.145, 0.39, 0.55, 0.34, 0.37);
    if (hoof || dragon) {
      for (const s of sides) bead(head, brown, s * .093, -.116, .559, .056, .07, .031);
    } else {
      ball(head, name === 'Bunny' ? pink : ink, 0, -.092, .552, .183, .115, .108);
    }
    smile(head, ink, 0, -.153, .56, .152, .126, .14);
    if (seal) for (const s of sides) for (let j = -1; j <= 1; j++) {
      post(head, brown, s * .246, -.161 + .051*j, .508, .012, .28, .012).rotation.z = s * (1.57 + j * .16);
    }
  }

  if (name === 'Squirrel' || name === 'Fox') {
    const up = name === 'Squirrel';
    ball(tail, fur, 0, up ? 0.38 : 0.12, -0.35, 0.52, 0.56, 1.21).rotation.x = up ? 1.22 : 0.32;
    ball(tail, cream, 0, up ? 0.84 : 0.27, up ? -0.29 : -0.81, 0.37, 0.38, 0.43);
  } else if (seal) {
    for (const s of sides) ball(tail, fur, s * 0.21, -0.26, -0.18, 0.36, 0.16, 0.62).rotation.y = -s * 0.55;
  } else if (name === 'Bunny') {
    ball(tail, white, 0, 0, -0.08, 0.39, 0.39, 0.39);
  } else if (dragon) {
    cone(tail, fur, 0, 0, -0.47, 0.48, 1.21, 0.48).rotation.x = -Math.PI / 2;
  } else if (!bird && name !== 'Gorilla') {
    post(tail, fur, 0, -0.21, -0.16, 0.1, 0.65, 0.1).rotation.x = 0.48;
    ball(tail, name === 'Unicorn' ? pink : ink, 0, -0.49, -0.31, 0.17, 0.23, 0.18);
    if (name === 'Monkey') ball(tail, brown, 0, -0.26, -0.48, 0.14, 0.65, 0.17).rotation.x = -0.48;
  }
  if (name === 'Lion' || name === 'Bison') {
    for (let j = 0; j < 10; j++) {
      const a = j * Math.PI / 5;
      dot(head, name === 'Lion' ? (j % 2 ? 0xe46a20 : 0xc74b1b) : brown,
        .54 * Math.sin(a), .51 * Math.cos(a), -.087, .44, .49, .48).rotation.z = -a;
    }
    ball(head, name === 'Lion' ? 0xbd4820 : 0x502335, 0, 0, -0.21, 1.46, 1.41, 0.76);
  }
  if (name === 'Gorilla') ball(body, 0x847997, 0, 0.31, 0.17, 1.65, 0.81, 0.84);
  if (name === 'Rhino' || name === 'Unicorn') {
    const horn = name === 'Unicorn';
    cone(head, horn ? gold : cream, 0, horn ? 0.62 : 0.1, horn ? 0.2 : 0.55, 0.23, 0.67, 0.26).rotation.x = 0.23;
  }
  if (name === 'Unicorn' || name === 'Zebra') {
    for (let j = 0; j < 3; j++) ball(head, name === 'Zebra' ? ink : [pink, 0xb075ff, ice][j], 0, 0.41 - j * 0.15, -0.09 - j * 0.17, 0.24, 0.37, 0.42);
  }
  if (rarity === 4 && name !== 'Unicorn') {
    band(head, gold, 0, .394, .133, .47, .089, .39);
    bead(head, dragon ? ice : red, 0, .403, .33, .098, .106, .064);
    for (let j = -1; j <= 1; j++) cone(head, gold, j * 0.14, 0.46, 0.16, 0.2, j ? 0.29 : 0.43, 0.19);
  }

  if (!bounds.has(name)) bounds.set(name, new THREE.Box3().setFromObject(rig, true));
  const { min, max } = bounds.get(name);
  const scale = height / (max.y - min.y);
  rig.scale.setScalar(scale);
  rig.position.set(0, -min.y * scale, -(max.z + min.z) * scale / 2);
  const base = rig.position.y;
  root.userData.height = height;
  root.userData.radius = scale * (max.z - min.z + width) / 4;
  if (rarity === 4) root.userData.legendary = true;
  let time = Math.random() * 6.28, phase = 0;
  root.userData.update = (dt, speed) => {
    time += dt;
    const blink = Math.min(1, .08 + 15 * Math.abs(time % 3.9 - .2));
    for (const eye of eyes) eye.scale.y = blink;
    head.rotation.z = .075 * Math.sin(time * 1.74);
    phase += dt * speed * 5 / height;
    const move = Math.min(1, Math.abs(speed) * 2);
    const step = move * Math.sin(phase);
    for (const [joint, sign] of legs) joint.rotation.x = sign * step * 0.51;
    body.position.y = hip + 0.024 * (Math.sin(time * 3) + (seal ? 1 : 0)) + 0.053 * Math.abs(step);
    head.rotation.x = 0.053 * Math.sin(time * 2) + step * 0.095;
    head.rotation.y = 0.19 * Math.sin(time * 1.38) * (1 - move * 0.72);
    tail.rotation.y = 0.43 * Math.sin(time * 3.6) + step * 0.38;
    for (const [wing, sign] of wings) {
      wing.rotation.z = sign * (dragon ? 0.39 + 0.38 * Math.sin(time * 4 + phase)
        : seal ? -0.11 + step * 0.14 : -1.27 + .085 * Math.sin(time * 3) + move * (1.21 + 0.68 * Math.sin(phase * 2)));
    }
    if (dragon) rig.position.y = base + scale * (0.13 + 0.09 * Math.sin(time * 4));
  };
  return root;
}

const wood = 0x995633, timber = 0xcf8650, leaf = 0x4ca843;
function still() {}

export function makeDeco(zone, i) {
  const root = group();
  const kind = zone * 3 + i;
  let radius = 0;
  if (kind === 0 || kind === 1 || kind === 11) {
    const jungle = kind === 11;
    for (let j = -1; j <= 1; j++) {
      const x = j * (jungle ? 0.4 : 0.22), z = j ? -0.07 : 0.09;
      const y = (jungle ? 0.85 : 0.44) - Math.abs(j) * 0.12;
      post(root, leaf, x, y / 2, z, 0.042, y, 0.042);
      ball(root, leaf, x + 0.06, y / 2, z, 0.1, 0.26, 0.08).rotation.z = -0.75;
      bead(root, 0x86d233, x - .061, y * .39, z, .095, .25, .088).rotation.z = .76;
      if (kind === 1) {
        ball(root, [pink, red, gold][j + 1], x, y, z, 0.19, 0.29, 0.19);
        for (const s of sides) bead(root, [0xffacc2,0xff5a51,0xffda56][j+1], x+s*.047,y,z+.04,.104,.245,.11).rotation.z = -s*.39;
      }
      else {
        const bloom = group(root, x, y, z);
        bloom.rotation.x = -0.65;
        bloom.scale.setScalar(jungle ? 1.95 : 1);
        for (let k = 0; k < 5; k++) {
          const a = k * Math.PI * 0.4;
          bead(bloom, jungle ? 0xff297e : white, Math.sin(a) * 0.09, Math.cos(a) * 0.09, 0, 0.13, 0.19, 0.08).rotation.z = -a;
        }
        ball(bloom, gold, 0, 0, 0.04, 0.14, 0.14, 0.12);
      }
    }
  } else if (kind === 2) {
    for (let j = -1; j <= 1; j++) ball(root, j ? leaf : 0x79cb42, j * 0.44, 0.32, 0, 0.99, j ? 0.71 : 1.03, 0.91);
    for (let j = 0; j < 9; j++) {
      const x = Math.sin(j * 2.4) * .62;
      bead(root, j % 2 ? red : pink, x, .46 + .134*Math.cos(j*2.4), .366, .136, .14, .14);
    }
  } else if (kind === 3 || kind === 13) {
    radius = 0.36;
    post(root, wood, 0, 1, 0, 0.54, 2, 0.54);
    for (let j = 0; j < 3; j++) {
      const w = 3.5 - j * 0.71;
      cone(root, [0x155c4b, 0x208558, 0x39ab62][j], 0, 2.5 + j, 0, w, 3, w);
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + j;
        const x = Math.cos(a) * w * .293, z = Math.sin(a) * w * .293;
        cone(root, [0x187458, 0x259858, 0x48ba66][j], x, 1.79 + j, z, w * .355, 1.67, w * .355);
        if (kind === 13) cone(root, white, x, 2.01 + j, z, w * .324, 1.42, w * .324);
      }
      if (kind === 13) cone(root, white, 0, 2.88 + j, 0, w * 0.83, 2.42, w * 0.83);
    }
  } else if (kind === 4 || kind === 6) {
    radius = 0.48;
    const oak = kind === 4;
    post(root, wood, 0, 1.6, 0, 0.67, 3.2, 0.67);
    for (let j = -1; j <= 1; j++) {
      const x = j * (oak ? 1.07 : 1.64);
      if (j) post(root, wood, x / 2, 2.55, 0, 0.36, oak ? 1.84 : 2.28, 0.39).rotation.z = -j * (oak ? 0.66 : 0.85);
      for (const s of sides) {
        (oak ? soft : ball)(root, oak ? 0x69b933 : 0x96ae29, x+s*.39, 3.53-Math.abs(j)*.43, s*(oak?.87:1.14), oak?1.82:2.22, oak?1.79:.75, 1.79);
        if (oak) bead(root, red, x+s*.45, 3.06-Math.abs(j)*.36, 1.72, .31,.33,.31);
      }
      (oak ? soft : ball)(root, oak ? (j ? leaf : 0x77c23b) : (j ? 0x819a28 : 0xacbd32),
        x, 3.66 - Math.abs(j) * 0.4, 0, oak ? 2.92 : 3.91, oak ? 2.69 : 0.97, oak ? 3 : 3.74);
    }
  } else if (kind === 5) {
    ball(root, cream, 0, 0.23, 0, 0.31, 0.46, 0.31);
    band(root, cream, 0, .37, 0, .66, .089, .66);
    for (let j=0;j<6;j++) bead(root, white, .32*Math.sin(j*1.047), .561, .32*Math.cos(j*1.047), .125,.086,.134);
    bead(root, cream, -.406,.142,.211,.17,.29,.17);
    ball(root, 0xf36a35, -.406,.266,.211,.39,.22,.39);
    ball(root, red, 0, 0.44, 0, 0.82, 0.44, 0.82);
    for (const s of sides) ball(root, white, s * 0.18, 0.58, 0.21, 0.14, 0.09, 0.14);
  } else if (kind === 7) {
    radius = 0.76;
    soft(root, 0x805a52, -.44,.176,-.08,.97,.64,1.34).rotation.z = .22;
    soft(root, 0x9e8174, 0, 0.39, 0, 1.71, 1.28, 1.38);
    soft(root, 0xc39e80, 0.53, 0.21, 0.29, 0.97, 0.71, 0.95);
  } else if (kind === 8) {
    for (const s of sides) for (let j=0;j<3;j++) {
      const stalk = group(root,s*.12,0,.09*j);
      stalk.rotation.z = -s * (.26+j*.23);
      post(stalk, timber,0,.384,0,.022,.77,.022);
      ball(stalk,0xffde83,0,.77,0,.09,.24,.092);
    }
    for (let j = -3; j <= 3; j++) cone(root, j % 2 ? gold : 0xe6ae53, j * 0.08, 0.27, j % 2 * 0.09, 0.12, 0.72, 0.13).rotation.z = -j * 0.24;
  } else if (kind === 9 || kind === 10) {
    const palm = kind === 9;
    if (palm) {
      radius = 0.32;
      post(root, timber, 0, 2, 0, 0.44, 4, 0.44);
      for (let j=1;j<9;j++) band(root,wood,0,j*.42,0,.466-j*.006,.055,.466-j*.006);
      for (const s of sides) ball(root, brown, s * 0.23, 3.74, 0.22, 0.47, 0.54, 0.47);
    }
    for (let j = 0; j < 9; j++) {
      const frond = group(root, 0, palm ? 4 : 0, 0);
      frond.rotation.y = j * Math.PI * 2 / 9;
      frond.rotation.x = (palm ? -0.13 : -0.48) + (j % 2 ? 0.24 : -0.25);
      bead(frond, 0x92ce47, 0,.106,palm?1:.54,.066,.045,palm?1.94:1.08);
      ball(frond, j % 2 ? 0x128453 : 0x65c53d, 0, 0, palm ? 1 : 0.57, palm ? 1.04 : 0.42, 0.24, palm ? 2.51 : 1.39);
    }
  } else if (kind === 12) {
    radius = 0.51;
    for (let j=0;j<5;j++) jewel(root, j%2 ? white : 0x8cecff, Math.sin(j*1.26)*.54,.21,Math.cos(j*1.26)*.54,.49,.86,.48);
    for (let j = -1; j <= 1; j++) cone(root, j ? 0x58c8ff : ice, j * 0.42, j ? 0.59 : 1.19, 0, 0.83, j ? 1.49 : 2.4, 0.91).rotation.z = -j * 0.41;
  } else {
    radius = 0.79;
    for (let j=-2;j<=2;j++) cone(root, ice, j*.277,.963,.663,.163,.38+.12*Math.cos(j*4),.14).rotation.z = Math.PI;
    soft(root, 0x72cdfc, 0, 0.56, 0, 1.52, 1.12, 1.34);
    soft(root, 0xe6ffff, 0, 1.12, 0, 1.57, 0.19, 1.4);
  }
  root.userData.radius = radius;
  let time = kind;
  root.userData.update = radius ? still : dt => {
    time += dt;
    root.rotation.z = .047 * Math.sin(time * 2.3);
  };
  return root;
}

// Shell, foot, crack, accent. The camera can start on either side of a catch.
const eggColors = [
  [0xfff4d5, 0xc9d1dc, 0x57536b, 0x7b879f],
  [0x72e449, 0x247a49, 0x1b6439, 0xdafa59],
  [0x328cff, 0x1836a1, 0xa8faff, 0x8deaff],
  [0x8423db, 0x371274, 0xff81fa, 0xff54de],
  [0xffb620, 0xa64715, 0xfff597, 0xe32242],
];
const eggCache = new Map();
const orbit = part.bind(null, new THREE.TorusGeometry(.5, .016, 5, 32));

// Revolve a profile around the crack pivot. Both halves share the same eight teeth.
function shell(parent, color, profile) {
  const geometry = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 16);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    if (!profile[i % profile.length][2]) continue;
    const tooth = Math.floor(i / profile.length) % 2 ? .064 : -.064;
    points.setY(i, points.getY(i) + tooth / parent.scale.y);
  }
  return part(geometry, parent, color, 0, 0, 0, 1, 1, 1);
}

export function makeEgg(rarity) {
  if (!eggCache.has(rarity)) {
    const [body, base, seam, accent] = eggColors[rarity];
    const upper = group(), lower = group();
    upper.scale.y = [1, .84, .78, .81, .78][rarity];
    const lit = rarity >= 3 ? new THREE.MeshStandardMaterial({ vertexColors: true, emissive: seam, emissiveIntensity: .85 }) : null;
    const trim = rarity >= 3 ? gold : accent;
    shell(lower, base, [[0,-.59],[.19,-.59],[.31,-.535],[.414,-.42],[.46,-.31]]);
    shell(lower, body, [[.46,-.31],[.49,-.19],[.5,-.016,1]]);
    shell(upper, body, [[.5,.016,1],[.48,.19],[.438,.33],[.37,.47],[.28,.58],[.17,.66],[.08,.69],[0,.70]]);
    for (const [half, sign] of [[lower,-1],[upper,1]]) {
      const rim = [[.5,.016*sign,1],[.493,0,1],[.461,0,1]];
      if (sign > 0) rim.reverse();
      const edge = shell(half, seam, rim);
      if (lit) edge.name = 'glow';
      // A recessed lining keeps the shell hollow when the lid flips over.
      const lining = [[.461,0,1],[.422,.256*sign],[.31,.42*sign],[0,.52*sign]];
      shell(half, base, sign < 0 ? lining : lining.reverse());
    }
    if (rarity >= 2) {
      shell(lower, rarity === 2 ? white : gold, [[.448,-.354],[.47,-.315],[.475,-.276],[.467,-.27]]);
    }
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, up = group(upper), low = group(lower);
      up.rotation.y = a;
      low.rotation.y = a + Math.PI / 8;
      if (rarity === 0) {
        const y = i % 2 ? .38 : .22;
        bead(up, accent, 0, y, i % 2 ? .411 : .47, .152, .18, .055).rotation.x = -.4;
        dot(up, base, .105, y + .097, i % 2 ? .336 : .418, .075, .082, .05).rotation.x = -.45;
        bead(low, i % 2 ? base : accent, 0, -.185, .48, .104, .112, .04);
      } else if (rarity === 1) {
        const petal = group(up, 0, .455, .388);
        petal.rotation.x = -.57;
        jewel(petal, i % 2 ? accent : leaf, 0, 0, 0, .245, .47, .118);
        jewel(low, accent, 0, -.29, .46, .24, .354, .1).rotation.x = .35;
        dot(up, white, 0, .172, .482, .073, .073, .044);
      } else {
        const mount = group(up, 0, i % 2 ? .375 : .295, i % 2 ? .423 : .458);
        mount.rotation.x = -.405;
        if (rarity === 3 && i % 2) {
          for (const angle of [0, Math.PI / 2]) jewel(mount, ice, 0, 0, .012, .064, .176, .06).rotation.z = angle;
        } else {
          jewel(mount, rarity === 2 ? white : gold, 0, 0, 0, .262, .345, .105);
          const gem = jewel(mount, accent, 0, 0, .045, .185, .25, .107);
          if (rarity === 3) gem.name = 'glow';
        }
        jewel(low, trim, 0, -.27, .466, .20, .29, .097).rotation.x = .3;
        jewel(low, rarity === 4 ? accent : white, 0, -.254, .503, .088, .134, .053).rotation.x = .3;
      }
    }
    if (rarity === 1) {
      for (const s of sides) {
        const sprout = bead(upper, s > 0 ? leaf : accent, s*.116, .737, 0, .375, .132, .194);
        sprout.rotation.z = s * (s > 0 ? .69 : .36);
      }
    } else if (rarity === 2) {
      for (let i = 0; i < 6; i++) {
        const tip = group(upper);
        tip.rotation.y = i * Math.PI / 3;
        jewel(tip, ice, 0, .641, .177, .166, .314, .16).rotation.x = .44;
      }
      jewel(upper, accent, 0, .723, 0, .285, .422, .285);
    } else if (rarity === 3) {
      orbit(upper, gold, 0, .578, 0, 1.098, 1.098, 1.098).rotation.set(Math.PI / 2, .28, 0);
      jewel(upper, ice, .528, .73, 0, .112, .185, .112).name = 'glow';
      jewel(upper, accent, 0, .735, 0, .237, .318, .237).name = 'glow';
    } else if (rarity === 4) {
      band(upper, gold, 0, .62, 0, .566, .142, .566);
      band(upper, base, 0, .639, 0, .576, .051, .576);
      for (let i = 0; i < 8; i++) {
        const crown = group(upper);
        crown.rotation.y = i * Math.PI / 4;
        jewel(crown, gold, 0, .734, .228, .292, .372, .152).rotation.x = .18;
        jewel(crown, accent, 0, .734, .303, .089, .136, .054);
        dot(crown, cream, 0, .904, .258, .068, .068, .068).name = 'glow';
      }
    }
    const template = group();
    template.add(bakeParts(upper, undefined, lit), bakeParts(lower, undefined, lit));
    eggCache.set(rarity, template);
  }
  const g = eggCache.get(rarity).clone();
  const [top, bot] = g.children;
  top.position.y = bot.position.y = .59;
  return { g, top, bot };
}

// Tunic, pedestal, trim, face.
const dummyColors = [
  [0xf4ab33, wood, 0xffda65, 0xffcd73],
  [0xb87348, 0x753b2a, 0xf3bd7e, 0xe29b62],
  [0xb45929, 0x7d301e, 0xef9844, 0xf4bb74],
  [0x667995, 0x364058, 0xc0d6ee, 0xf2c58a],
  [0xc52338, 0x821d37, gold, 0xffd789],
  [0x58328c, 0x302544, 0xb853ff, 0xffcb9b],
  [0x29235b, 0x171535, gold, 0xffdb9f],
];

export function makeDummy(tier = 0) {
  const [coat, base, trim, face] = dummyColors[tier];
  const stand = group(), figure = group();
  const armor = tier >= 3;
  const gem = tier === 6 ? ice : tier === 5 ? 0xff75ff : red;
  const lit = tier >= 5 ? new THREE.MeshStandardMaterial({ vertexColors: true, emissive: gem, emissiveIntensity: .75 }) : null;

  // The stand stays planted when the torso rocks back.
  box(stand, base, 0, .185, 0, tier === 3 ? .714 : .95, .29, .62);
  box(stand, armor ? trim : timber, 0, .36, 0, 1, .085, .68);
  box(stand, base, 0, .444, 0, .413, .092, .408);
  box(stand, tier < 3 ? wood : base, 0, .655, 0, .212, .36, .212);
  band(stand, trim, 0, .504, 0, .342, .058, .342);
  box(stand, base, 0, .768, 0, .334, .097, .334);
  box(stand, trim, 0, .711, 0, .284, .043, .284);
  for (const s of sides) {
    box(stand, tier === 4 ? gold : base, s*.389, .065, 0, .266, .13, .765);
    for (const z of sides) {
      band(stand, armor ? trim : timber, s*.394, .416, z*.236, .119, .042, .119);
    }
    if (tier < 3) {
      box(stand, brown, s*.398, .21, .315, .121, .265, .046);
      band(stand, 0xb4b3b3, s*.398, .245, .346, .077, .04, .077).rotation.x = Math.PI / 2;
    } else if (tier === 3) {
      box(stand, coat, s*.348, .243, 0, .138, .303, .658).rotation.z = -s*.681;
      band(stand, trim, s*.397, .07, .385, .084, .037, .084).rotation.x = Math.PI/2;
    } else {
      box(stand, coat, s*.388, .219, 0, .134, .18, .695);
      box(stand, trim, s*.388, .284, .35, .138, .047, .042);
    }
  }
  if (tier === 0) {
    box(stand, timber, 0, .183, .31, .674, .036, .024);
  } else if (tier === 1) {
    for (const s of sides) box(stand, timber, 0, .189, .33+s*.008, .697, .064, .052).rotation.z = s*.336;
  } else if (tier === 2) {
    for (let i=-2; i<=2; i++) box(stand, coat, i*.13, .181, .314, .119, .248, .038);
  } else if (tier === 6) {
    const badge = group(stand, 0, .19, .342);
    badge.rotation.set(-Math.PI/2, Math.PI/2, 0, 'YXZ');
    star(badge, 0, 0, .186, ice);
    for (const s of sides) {
      box(stand, 0x6956df, s*.233, .182, .316, .202, .058, .036);
      jewel(stand, gold, s*.4, .408, .157, .125, .228, .148);
    }
  } else {
    box(stand, coat, 0, .195, .31, .623, .236, .042);
    box(stand, trim, 0, .202, .346, .24, .24, .058).rotation.z = Math.PI/4;
    jewel(stand, gem, 0, .202, .386, .222, .222, .119).name = lit ? 'glow' : '';
    if (tier === 4) {
      box(stand, gold, 0, .084, .353, .382, .06, .068);
      for (const s of sides) {
        jewel(stand, gold, s*.164, .201, .351, .102, .303, .079).rotation.z = -s*.519;
        box(stand, gold, s*.385, .199, 0, .071, .212, .712);
      }
    }
  }

  box(figure, base, 0, -.307, 0, .564, .156, .37);
  box(figure, trim, 0, -.252, 0, .622, .105, .411);
  soft(figure, coat, 0, .04, 0, .741, .604, .436);
  box(figure, base, 0, .188, 0, 1.246, .173, .205);
  box(figure, tier < 3 ? red : trim, 0, .364, 0, .544, .094, .461);
  soft(figure, face, 0, .573, .018, .5, .424, .438);
  for (const s of sides) {
    for (const angle of sides) {
      box(figure, ink, s*.103, .592, .239, .036, .134, .024).rotation.z = angle*.765;
    }
    box(figure, ink, s*.124, .49, .238, .092, .021, .018).rotation.z = s*.36;
    box(figure, coat, s*.469, .179, 0, .252, .243, .281);
    box(figure, tier === 0 ? brown : trim, s*.56, .179, 0, .051, .262, .304);
    if (armor) {
      box(figure, base, s*.272, .606, -.032, .086, .433, .443);
      box(figure, trim, s*.271, .631, .205, .064, .356, .066);
      box(figure, coat, s*.455, .303, 0, .342, .136, .377).rotation.z = -s*.176;
      box(figure, trim, s*.464, .236, 0, .358, .055, .403).rotation.z = -s*.176;
      band(figure, trim, s*.476, .371, 0, .108, .056, .108);
      band(figure, trim, s*.509, .295, .197, .068, .036, .068).rotation.x = Math.PI/2;
    }
  }
  box(figure, ink, 0, .475, .239, .182, .02, .02);
  for (let i=-2; i<=2; i++) box(figure, ink, i*.053, .479, .242, .014, .063, .02).rotation.z = .19;

  if (tier === 0) {
    for (let i=-2; i<=2; i++) {
      box(figure, i%2 ? trim : coat, i*.052, .838, 0, .057, .254, .121).rotation.z = -i*.261;
      for (const s of sides) {
        box(figure, i%2 ? coat : trim, s*.598, .18 + i*.054, .067, .144, .045, .157).rotation.z = s*i*.26;
      }
    }
    band(figure, brown, 0, .798, 0, .245, .073, .223);
    for (let i = 0; i < 12; i++) {
      const tuft = group(figure, 0, .816, 0);
      tuft.rotation.y = i*Math.PI/6;
      box(tuft, i%2 ? trim : coat, 0, -.053, .185, .149, .065, .286).rotation.x = .463;
    }
  } else if (tier === 1) {
    for (const s of sides) {
      box(figure, coat, s*.258, .763, 0, .167, .23, .297).rotation.z = s*.633;
      box(figure, trim, s*.503, .178, 0, .038, .262, .298);
      for (let i=0;i<4;i++) box(figure, brown, s*.198, .526+i*.055, .236, .052, .014, .022).rotation.z = .37;
    }
    box(figure, red, .107, .731, .228, .172, .114, .043).rotation.z = -.18;
    for (const s of sides) box(figure, cream, .11+s*.05, .678-s*.009, .253, .014, .039, .01);
  } else if (tier === 2) {
    for (const s of sides) {
      box(figure, trim, s*.619, .18, 0, .065, .181, .211);
      box(figure, coat, s*.223, .57, 0, .062, .388, .451);
      box(figure, leaf, s*.372, .312, .022, .21, .084, .343).rotation.z = -s*.28;
      box(figure, base, s*.471, .179, .137, .099, .098, .035).rotation.z = Math.PI/4;
      box(figure, timber, s*.471, .179, .157, .051, .051, .03).rotation.z = Math.PI/4;
    }
    box(figure, base, 0, .795, 0, .626, .09, .57);
    box(figure, coat, 0, .864, 0, .449, .068, .388);
    for (const s of sides) jewel(figure, s>0 ? leaf : 0x96df3b, s*.09, .938, 0, .142, .314, .109).rotation.z = -s*.928;
  } else {
    box(figure, base, 0, .602, -.194, .535, .387, .084);
    box(figure, coat, 0, .78, -.016, .597, .146, .489);
    box(figure, trim, 0, .728, .027, .646, .074, .507);
    if (tier === 3) {
      box(figure, base, 0, .792, .231, .487, .108, .062);
      for (let i=-2;i<=2;i++) box(figure, trim, i*.097, .801, .269, .046, .139, .037);
      box(figure, red, 0, .941, .008, .133, .21, .314).rotation.x = .41;
      box(figure, 0xac1939, 0, .952, -.22, .138, .169, .301).rotation.x = -.585;
    } else if (tier === 4) {
      for (const s of sides) {
        box(figure, coat, s*.427, .05, -.172, .223, .667, .163).rotation.z = s*.21;
        box(figure, cream, s*.489, -.257, -.169, .25, .113, .177).rotation.z = s*.21;
        box(figure, cream, s*.432, .369, 0, .286, .094, .334).rotation.z = -s*.176;
      }
      for (let i=-2; i<=2; i++) {
        jewel(figure, gold, i*.133, .87, .167, .202, i ? .258 : .364, .196).rotation.z = -i*.233;
      }
      jewel(figure, red, 0, .834, .268, .139, .192, .084);
    } else if (tier === 5) {
      for (let i=-2; i<=2; i++) {
        const h = .551 - Math.abs(i)*.089;
        jewel(figure, i%2 ? 0x872dff : 0xda6aff, i*.129, .804, -.044, .212, h, .255).rotation.z = -i*.353;
      }
      for (const s of sides) {
        for (let i=0;i<2;i++) {
          const c = i ? 0x8c44ff : 0xf17eff;
          jewel(figure, c, s*(.424+i*.114), .399, 0, .183, .346-i*.125, .219).rotation.z = -s*.437;
          jewel(stand, c, s*(.366+i*.098), .385, .241, .147, .336-i*.105, .179).rotation.z = -s*.225;
        }
      }
      jewel(figure, gem, 0, .77, .292, .13, .176, .099).name = 'glow';
    } else {
      orbit(figure, gold, 0, .657, -.239, .927, .927, .927);
      for (let i=0;i<7;i++) {
        const angle = (i-3)*.492;
        jewel(figure, gem, Math.sin(angle)*.463, .657+Math.cos(angle)*.463, -.239, .081, .149, .093).name = 'glow';
      }
      for (const s of sides) {
        for (let i=0;i<3;i++) {
          box(figure, i%2 ? 0x5859df : 0x8987ff, s*(.482+i*.045), .394-i*.09, -.056, .101, .365-i*.055, .15).rotation.z = -s*.62;
        }
        box(figure, 0x5347b4, s*.451, -.015, -.105, .181, .458, .128);
        jewel(figure, gem, s*.46, .092, .163, .106, .191, .082).name = 'glow';
      }
      const crest = group(figure, 0, .845, .282);
      crest.rotation.set(-Math.PI/2, Math.PI/2, 0, 'YXZ');
      star(crest, 0, 0, .191, cream);
    }
  }

  const target = group(figure, 0, 0, .245);
  for (const [i, color] of [base, trim, red, white, red, white, red].entries()) {
    const diameter = [.81, .772, .718, .576, .436, .294, .157][i];
    part(disk, target, color, 0, 0, i ? .04+i*.014 : 0, diameter, i ? .026 : .103, diameter).rotation.x = Math.PI/2;
  }
  const metal = color => color === gold || (tier === 3 && color === trim);
  const root = bakeParts(stand, metal, lit), body = bakeParts(figure, metal, lit);
  body.position.y = 1.2;
  root.add(body);
  let elapsed = .45;
  root.userData.radius = .6;
  root.userData.height = new THREE.Box3().setFromObject(root, true).max.y;
  root.userData.hit = () => { elapsed = 0; };
  root.userData.update = dt => {
    elapsed = Math.min(.45, elapsed + dt);
    body.rotation.x = -.32 * Math.sin(elapsed * 36) * (1 - elapsed / .45) ** 2;
  };
  return root;
}

export function makeFence(length) {
  const root = group();
  const count = Math.max(1, Math.ceil(length / 2.4));
  for (let j = 0; j <= count; j++) {
    const x = length * j / count;
    box(root, wood, x, .524, 0, .17, 1.048, .18);
    box(root, timber, x, 1.034, 0, .211, .062, .221);
    if (length >= 1.6) {
      post(root, wood, x, 1.089, 0, .21, .065, .22);
      for (const y of [.38,.86]) box(root, ink, x,y,.092,.048,.048,.018);
    }
  }
  for (const y of [0.38, 0.86]) box(root, timber, length / 2, y, .034, length, 0.14, 0.1);
  root.userData.update = still;
  return root;
}

export function makePlayer() {
  const root = group();
  const spine = group(root, 0, 1.16);
  const head = group(spine, 0, 0.25);
  const tan = 0xe8bf80, skin = 0xbf7349, khaki = 0xd7ac59;
  const vest = group(spine);
  soft(vest, tan, 0, -0.18, 0, 0.4, 0.51, 0.29);
  soft(vest, brown, 0, -0.42, 0, 0.45, 0.09, 0.33);
  box(vest, gold, 0, -0.42, 0.17, 0.1, 0.07, 0.02);
  const hair = 0x432539, leather = 0x834531;
  dome(head, skin, 0, 0, 0, .493,.48,.47);
  ball(head, hair, 0,.021,-.084,.504,.47,.387);
  for (let j=-2;j<=2;j++) bead(head,hair,j*.074,.107,.181-.012*j*j,.123,.155,.099).rotation.z = -.52;
  bead(head,0xce794b,0,-.045,.228,.064,.055,.057);
  smile(head,ink,0,-.078,.217,.105,.085,.094);
  band(vest,red,0,.065,0,.395,.101,.366);
  bead(vest,0xff5931,-.062,.021,.185,.153,.128,.091);
  cone(vest,red,-.026,-.046,.183,.116,.188,.069).rotation.z = -2.66;
  box(vest,leather,0,-.182,.183,.064,.55,.033).rotation.z = -.85;
  box(vest,gold,.112,-.078,.202,.079,.069,.017).rotation.z = -.85;
  bead(head,gold,0,.19,.241,.081,.081,.021);
  part(disk, head, khaki, 0, 0.14, 0, 0.65, 0.045, 0.63);
  ball(head, khaki, 0, 0.17, 0, 0.49, 0.34, 0.48);
  part(disk, head, brown, 0, 0.19, 0, 0.49, 0.053, 0.48);
  for (const s of sides) {
    const hip = group(root, s * 0.13, 0.73, s * 0.075);
    soft(hip, 0x344957, 0, -0.27, 0, 0.2, 0.59, 0.23);
    soft(hip, brown, 0, -0.61, 0.04, 0.22, 0.24, 0.32);
    soft(hip, ink, 0,-.704,.043,.226,.052,.335);
    soft(hip, leather, 0,-.492,0,.235,.078,.272);
    for (let j=0;j<2;j++) box(hip,tan,0,-.542-j*.044,.199,.138,.016,.015);
    soft(vest, 0x167560, s * 0.14, -0.15, 0, 0.18, 0.47, 0.34);
    bead(head, white, s*.091,-.006,.211,.079,.094,.037);
    bead(head, ink, s*.089,-.004,.222,.06,.081,.036);
    dot(head,white,s*.089-.009,.012,.239,.018,.018,.012);
    bead(head,hair,s*.091,.058,.217,.085,.02,.023).rotation.z = s*.12;
    soft(vest, 0x115747, s*.144,-.252,.181,.13,.108,.044);
    dot(vest,gold,s*.144,-.239,.205,.032,.032,.016);
    bead(head,hair,s*.207,.066,.087,.075,.167,.11);
    bead(head,0xdf805e,s*.137,-.062,.18,.057,.025,.018);
    ball(head, skin, s * 0.223, -0.02, 0, 0.081, 0.108, 0.08);
  }
  for (let j = 0; j < 3; j++) {
    const feather = bead(head, j === 1 ? gold : red, -.231-j*.035, .256+j*.026, .044, .076, .226, .046);
    feather.rotation.z = .48+j*.12;
  }
  const quiver = group(spine, 0, -0.13, -0.24);
  quiver.rotation.z = 0.52;
  part(disk, quiver, brown, 0, 0, 0, 0.19, 0.54, 0.19);
  band(quiver, leather,0,-.24,0,.204,.056,.204);
  band(quiver,gold,0,.182,0,.2,.021,.2);
  jewel(quiver,gold,0,0,-.098,.108,.174,.031);
  part(disk, quiver, khaki, 0, 0.25, 0, 0.21, 0.06, 0.21);
  for (const i of [-1, 0, 1]) {
    const shaft = group(quiver, i * 0.055, 0.26);
    shaft.rotation.z = -i * 0.14;
    box(shaft, timber, 0, 0.11, 0, 0.02, 0.23, 0.02);
    for (const s of sides) jewel(shaft, i ? red : gold, s*.014,.194,0,.033,.127,.032).rotation.z = -s*.25;
  }

  const up = new THREE.Vector3(0, 1, 0);
  const axis = new THREE.Vector3();
  function span(mesh, start, end) {
    mesh.position.lerpVectors(start, end, 0.5);
    mesh.scale.y = axis.subVectors(end, start).length();
    mesh.quaternion.setFromUnitVectors(up, axis.normalize());
  }
  function arm(s) {
    const shoulder = group(spine, s * 0.24);
    const elbow = group(shoulder);
    const sleeve = band(shoulder, tan, 0, 0, 0, 0.16, 1, 0.16);
    const forearm = band(elbow, skin, 0, 0, 0, 0.116, 1, 0.116);
    bead(shoulder,tan,0,0,0,.169,.172,.176);
    bead(elbow,skin,0,0,0,.133,.131,.133);
    band(forearm,leather,0,.22,0,1.16,.412,1.16);
    band(forearm,gold,0,.36,0,1.2,.054,1.2);
    const fist = ball(elbow, skin, 0, 0, 0, 0.146, 0.15, 0.15);
    const origin = new THREE.Vector3(), reach = new THREE.Vector3();
    return hand => {
      reach.subVectors(hand, shoulder.position);
      // Bend two equal segments outward in the plane perpendicular to the reach.
      axis.copy(reach).normalize();
      const bend = elbow.position.set(s, -1, -0.65);
      bend.addScaledVector(axis, -bend.dot(axis)).setLength(Math.sqrt(Math.max(0, 0.33 ** 2 - reach.lengthSq() / 4)));
      bend.addScaledVector(reach, 0.5);
      fist.position.subVectors(reach, bend);
      span(sleeve, origin, bend);
      span(forearm, origin, fist.position);
    };
  }
  const left = arm(1), right = arm(-1);
  const bow = group(spine);
  const strings = [];
  for (const s of sides) {
    strings.push([box(bow, cream, 0, 0, 0, 0.009, 1, 0.009), new THREE.Vector3(0, s * 0.55, -0.205)]);
  }
  const arrow = group(bow);
  root.userData.bowMount = bow;
  root.userData.arrowMount = arrow;
  root.userData.muzzle = group(arrow, 0, 0, 0.75);
  root.userData.height = 1.75;
  root.userData.setBowColor = still;

  const grip = bow.position, nock = arrow.position;
  const palm = new THREE.Vector3(), hand = new THREE.Vector3();
  const shoulderReach = new THREE.Vector3(-0.36, 0.32, -0.13);
  const slung = new THREE.Vector3(-0.25, 0.13, -0.37);
  const swing = new THREE.Vector3(-0.51, 0.25, 0.13);
  const transfer = new THREE.Vector3(-0.035, -0.09, 0.43);
  const ready = new THREE.Vector3(0.06, -0.21, 0.51);
  const aimed = new THREE.Vector3(-0.16, 0.114, 0.58);
  const smooth = THREE.MathUtils.smoothstep;
  let state, elapsed, time = 0;
  root.userData.update = dt => {
    elapsed += dt;
    time += dt;
    const equip = state === 'hidden' ? 0 : state === 'equip' ? elapsed / 0.9 : 1;
    const release = state === 'release' ? elapsed / 0.3 : 1;
    const aim = state === 'draw' ? smooth(elapsed, 0, 0.4) : 1 - smooth(release, 0.28, 1);
    const pull = state === 'draw' ? smooth(elapsed, 0.1, 0.5) : 1 - smooth(release, 0, 0.16);
    const recoil = Math.sin(Math.PI * smooth(release, 0, 0.75));
    spine.position.y = 1.16 + 0.008 * Math.sin(time * 2.8);
    spine.position.z = -0.052 * aim - 0.025 * recoil;
    vest.rotation.x = -0.14 * aim - 0.07 * recoil;
    head.rotation.y = 0.12 * aim;
    const take = smooth(equip, 0.23, 0.46);
    const pass = smooth(equip, 0.46, 0.7);
    const extend = smooth(equip, 0.7, 1);
    grip.lerpVectors(slung, swing, take).lerp(transfer, pass).lerp(ready, extend).lerp(aimed, aim);
    bow.rotation.z = 0.62 * (1 - take) - 1.25 * Math.sin(Math.PI * pass) - 0.18 * (extend - aim);
    bow.rotation.x = 0.18 * (extend - aim) + 0.09 * recoil;
    nock.set(0, 0.088, -0.205 - 0.19 * pull);
    for (const [string, tip] of strings) span(string, tip, nock);
    arrow.visible = equip >= 0.98 && release >= 0.96;
    left(palm.set(0.32, -0.61, 0.08).lerp(grip, smooth(equip, 0.46, 0.7)));
    hand.set(-0.32, -0.61, 0.08).lerp(shoulderReach, smooth(equip, 0, 0.14)).lerp(grip, smooth(equip, 0.14, 0.23));
    palm.copy(nock).applyQuaternion(bow.quaternion).add(grip);
    palm.x -= 0.14 * recoil;
    palm.z -= (0.19 * (1 - pull) + 0.18 * recoil) * (1 - smooth(release, 0.35, 1));
    right(hand.lerp(palm, extend));
  };
  root.userData.play = name => {
    state = name;
    elapsed = 0;
    root.userData.update(0);
  };
  root.userData.play('hidden');
  return root;
}

// Limb, grip, trim, shaft, feather, point. Limb profiles give Z at equal Y intervals.
const archery = [
  [0x855030, 0xd8af79, 0x55301f, 0x97603b, 0x999497, 0x746d70, [0, .012, -.023, -.032, -.094, -.15]],
  [0xc47a39, 0x592d20, 0xf2b760, 0xf1c486, red, 0x687380, [0, -.009, -.03, -.064, -.115, -.19]],
  [0x502a23, 0x428049, cream, 0x442721, 0x55ae47, 0x909e9d, [0, .024, .015, -.042, -.126, -.17]],
  [0x8e3326, ink, 0xdce6ee, 0x22212b, 0xff741b, 0xc2d3e2, [0, .027, .015, -.054, -.153, -.19, -.14]],
  [0xda9247, 0x824322, 0x372322, 0xe5b574, white, 0x7e8793, [0, -.006, -.025, -.059, -.108, -.18, -.22]],
  [0x385883, 0x899cb4, 0xc1e2fa, 0x203967, 0x2787ff, 0xe1eeff, [0, .045, .045, -.018, -.105, -.18, -.16]],
  [0xb5dc82, 0x366849, 0xffde80, 0xffc854, 0x4fd378, 0x59ff9a, [0, .04, .018, -.076, -.166, -.185, -.135]],
  [0x241829, 0x490e23, 0xc31532, 0x20182c, red, 0xff6514, [0, .05, .018, -.068, -.115, -.21, -.175]],
  [0x182a65, 0x293e89, gold, gold, white, 0xffed91, [0, .012, .052, .02, -.07, -.174, -.2]],
  [0xffb419, 0x8d4712, 0xffeb84, gold, 0xffda51, 0xed1240, [0, .055, .025, -.05, -.13, -.22, -.18]],
  [white, 0x7750cb, white, white, 0xff77ed, ice, [0, .02, .024, .007, -.022, -.06, -.107, -.17]],
  [0x141326, 0x26223e, 0x00ffff, 0x151326, 0xff18cd, 0x00ffff, [0, .042, .042, -.035, -.035, -.138, -.138, -.19]],
];

const rod = part.bind(null, new THREE.CylinderGeometry(.5, .5, 1, 6));
const gearCache = new Map();
const solidGear = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .65 });
const metalGear = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .29, metalness: .57 });
const litGear = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

// Bake fixed parts once, keeping separate batches only for lighting and animation.
function bakeParts(parts, isMetal = color => color === gold, lit = litGear) {
  const batches = new Map();
  parts.updateMatrixWorld();
  parts.traverse(mesh => {
    if (!mesh.isMesh) return;
    const color = mesh.material.color.getHex();
    const name = mesh.name || (isMetal(color) ? 'metal' : '');
    if (!batches.has(name)) batches.set(name, { positions: [], colors: [] });
    const { positions, colors } = batches.get(name);
    const { index, attributes } = mesh.geometry;
    const point = new THREE.Vector3();
    for (let i = 0; i < (index || attributes.position).count; i++) {
      point.fromBufferAttribute(attributes.position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
      positions.push(point.x, point.y, point.z);
      mesh.material.color.toArray(colors, colors.length);
    }
  });
  const template = group();
  for (const [name, { positions, colors }] of batches) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, name === 'metal' ? metalGear : name ? lit : solidGear);
    if (name !== 'metal') mesh.name = name;
    template.add(mesh);
  }
  return template;
}

function equipment(tier, arrow) {
  const key = tier * 2 + Number(arrow);
  if (!gearCache.has(key)) {
    const parts = group();
    if (arrow) buildArrow(parts, tier);
    else buildBow(parts, tier);
    const isMetal = color => color === gold || (tier >= 3 && (color === archery[tier][2] || color === archery[tier][5])) ||
      (arrow && color === archery[tier][5]) || (tier === 9 && color === archery[tier][0]);
    gearCache.set(key, bakeParts(parts, isMetal));
  }
  const root = gearCache.get(key).clone();
  const lights = root.children.filter(mesh => mesh.name);
  if (tier === 7 || tier === 8 || tier >= 10) {
    for (const mesh of lights) {
      if (tier !== 10 || mesh.name !== 'glow') mesh.material = mesh.material.clone();
    }
    root.userData.tick = t => {
      for (let i = 0; i < lights.length; i++) {
        const mesh = lights[i], color = mesh.material.color;
        if (tier === 10) {
          if (mesh.name !== 'glow') color.setHSL((t * .09 + Number(mesh.name) / 7) % 1, 1, .58);
        } else if (tier === 11) {
          const flicker = Math.sin(Math.floor(t * 18) * (73 + i * 24));
          color.setScalar(flicker > .82 ? .32 : 1);
          mesh.position.x = flicker > .82 ? .016 * (i ? -1 : 1) : 0;
          mesh.position.y = flicker > .82 ? .012 : 0;
        } else {
          color.setScalar(tier === 7 ? .78 + .32 * Math.sin(t * 5) : .91 + .12 * Math.sin(t * 2));
        }
      }
    };
    root.userData.tick(0);
  }
  return root;
}

function star(parent, y, z, size, color) {
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * .4;
    const ray = cone(parent, color, 0, y + Math.sin(a) * size * .38, z + Math.cos(a) * size * .38,
      size * .78, size * 1.24, size * .78);
    ray.rotation.x = Math.PI / 2 - a;
    ray.name = 'glow';
  }
}

function bowHeight(tier) {
  return tier === 4 ? .65 : tier === 0 ? .46 : .52;
}

export function makeBow(tier, { string = true } = {}) {
  const root = equipment(tier, false);
  const tipY = bowHeight(tier), tipZ = archery[tier][6].at(-1);
  Object.assign(root.userData, { tipY, tipZ });
  if (string) box(root, cream, 0, 0, tipZ, .005, tipY * 2, .005);
  return root;
}

function buildBow(root, tier) {
  const [wood, grip, trim, , feather, point, profile] = archery[tier];
  const count = profile.length - 1, step = bowHeight(tier) / count;
  const width = [.032, .04, .045, .049, .034, .052, .032, .062, .047, .056, .044, .055][tier];
  rod(root, grip, 0, 0, 0, .064, .18, .064);
  for (let j = -3; j <= 3; j++) {
    const wrap = rod(root, j % 2 ? grip : tier < 3 ? wood : trim, 0, j * .021, 0, .078, .016, .078);
    wrap.rotation.x = .21;
    wrap.rotation.y = j * .23;
  }
  for (const s of sides) {
    const arm = group(root);
    if (s < 0) arm.rotation.z = Math.PI;
    const curve = new THREE.CatmullRomCurve3(profile.map((z, i) => new THREE.Vector3(0, i * step, z)));
    for (let i = 0; i < count; i++) {
      const dz = profile[i + 1] - profile[i], length = Math.hypot(step, dz);
      const beam = group(arm, 0, (i + .5) * step, profile[i] + dz / 2);
      beam.rotation.x = Math.atan2(dz, step);
      const depth = width * (1 - .48 * i / count);
      if (tier === 11) {
        box(beam, wood, 0, 0, 0, depth, length + .016, depth);
      } else {
        // Sample a shared ring at each join so tapered sections meet without gaps.
        const points = [], indices = [];
        for (let j = 0; j <= 3; j++) {
          const t = (i + j / 3) / count;
          const center = curve.getPoint(t), tangent = curve.getTangent(t);
          center.z *= THREE.MathUtils.smoothstep(center.y, .038, .123);
          const radius = width * (.76 - .44 * t) * (.56 + .44 * THREE.MathUtils.smoothstep(center.y, .07, .123));
          for (let k = 0; k < 6; k++) {
            const a = k * Math.PI / 3, offset = Math.cos(a) * radius;
            points.push(Math.sin(a) * radius * .87, center.y - tangent.z * offset, center.z + tangent.y * offset);
            const p = j * 6 + k, q = j * 6 + (k + 1) % 6;
            if (j) indices.push(p-6, q-6, p, p, q-6, q);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        geo.setIndex(indices);
        const segment = part(geo, arm, tier === 5 && i < 2 ? grip : wood, 0,0,0,1,1,1);
        if (tier === 10) segment.name = String(i);
      }
      if (tier === 0 && i % 2) jewel(beam, trim, .008, 0, .012, .042, .05, .047);
      if (i > 0 && [3, 5, 6, 7, 9].includes(tier)) {
        const stripe = box(beam, tier === 7 ? point : tier === 3 ? 0xf28b47 : trim,
          0, 0, depth * .24, depth * 1.09, length + .006, depth * .19);
        if (tier === 7) stripe.name = 'glow';
      }
      if (i > 0 && (tier === 6 || tier === 9)) {
        jewel(beam, trim, 0, .012, depth * .68, .024, .082, .031).rotation.x = i % 2 ? .62 : -.62;
      }
      if (tier === 7 && i > 0) {
        cone(beam, cream, 0, 0, .045, .043, .093 - i * .006, .043).rotation.x = .99;
      }
      if (tier === 11 && i % 2) {
        box(beam, trim, 0, 0, 0, .056, .039, .062).name = 'cyan';
        box(beam, feather, .028, .028, .042, .03, .031, .032).name = 'pink';
      }
      if (i === count - 1 && tier >= 2 && tier <= 5) {
        rod(beam, trim, 0, length * .34, 0, .034, length * .37, .035);
      }
    }
    const tip = group(arm, 0, step * count, profile[count]);
    rod(tip, trim, 0, 0, 0, .043, .028, .047);
    rod(arm, tier === 0 ? grip : trim, 0, .084, profile[1] * .41, .084, .03, .101);
    if (tier >= 6 && tier <= 10) {
      for (const j of [2, 4]) {
        const socket = group(arm, 0, step*j, profile[j]+width*.78);
        socket.rotation.x = Math.atan2(profile[j+1]-profile[j-1], 2*step);
        jewel(socket, tier === 8 ? gold : trim, 0,0,0,.065,.119,.071);
        jewel(socket, tier === 10 ? 0xfa36ff : point, 0,0,.009,.077,.083,.052).name = 'glow';
      }
    }
    if (tier === 2 || tier === 7) {
      cone(tip, cream, 0, .03, .017, .034, .093, .034).rotation.x = .52;
      cone(tip, cream, 0, .012, .029, .024, .063, .024).rotation.x = 1.26;
    }
    if (tier === 6) jewel(tip, wood, 0, .028, .027, .032, .154, .057).rotation.x = .76;
    if (tier === 8) star(tip, 0, 0, .044, trim);
    if (tier === 9) {
      jewel(tip, trim, 0, 0, 0, .052, .105, .074);
      jewel(tip, point, 0, 0, 0, .067, .074, .055);
      jewel(arm, trim, 0, .158, .074, .037, .17, .043).rotation.x = .54;
    }
    if (tier === 10) ball(tip, white, 0, 0, 0, .066, .066, .066).name = 'glow';
  }
  if (tier === 5) {
    box(root, ink, .04, .122, .04, .105, .012, .014);
    jewel(root, red, .089, .134, .04, .018, .03, .018);
  }
  if (tier === 6 || tier === 9) {
    jewel(root, trim, 0, 0, .037, .074, .147, .089);
    jewel(root, point, 0, 0, .051, .083, .096, .081).name = 'glow';
  }
  if (tier === 8) star(root, 0, .052, .085, trim);
}

export function makeArrow(tier) {
  return equipment(tier, true);
}

const shaftTube = part.bind(null, new THREE.CylinderGeometry(.5,.5,1,6,1,true));
const plume = new THREE.Shape();
plume.moveTo(0, 0);
plume.lineTo(.046, -.022);
plume.lineTo(.049, .008);

plume.lineTo(.029, .034);
plume.lineTo(0, .052);
const vaneShape = new THREE.ExtrudeGeometry(plume, { depth: .008, bevelEnabled: false });
vaneShape.translate(0, 0, -.004).rotateZ(Math.PI/2).rotateY(Math.PI/2);

function buildArrow(root, tier) {
  const [, , trim, shaft, feather, point] = archery[tier];
  const end = tier === 4 ? .82 : .8;
  const bands = tier === 10 ? 7 : 1;
  for (let i = 0; i < bands; i++) {
    const stick = shaftTube(root, shaft, 0, 0, .018 + (end - .018) * (i + .5) / bands, .029, (end - .018) / bands, .029);
    stick.rotation.x = Math.PI / 2;
    if (bands > 1) stick.name = String(i);
  }
  for (const z of [.021, .199, .769]) rod(root, trim, 0,0,z,.038,.022,.038).rotation.x = Math.PI / 2;
  for (const s of sides) box(root, trim, s * .013, 0, .012, .009,.028,.024);
  for (let i = 0; i < (tier === 0 ? 1 : 3); i++) {
    const vane = group(root);
    vane.rotation.z = i * Math.PI * 2 / 3;
    for (let j = 0; j < 3; j++) {
      const fin = part(vaneShape, vane, j === 2 ? trim : feather, 0,.01,.042+j*.049,1,1-j*.085,1);
      if (tier === 11) fin.name = 'pink';
    }
  }
  if (tier === 0) {
    for (const z of [.23, .46, .69]) jewel(root, trim, .006, .004, z, .029, .031, .047);
    jewel(root, point, 0, 0, .834, .053, .094, .098).rotation.z = .23;
  } else if (tier === 8) {
    star(root, 0, .831, .051, point);
  } else if (tier === 11) {
    box(root, point, 0, 0, .837, .069, .069, .078).name = 'cyan';
    for (const s of sides) box(root, feather, .021 * s, .024 * s, .741 + s * .021, .029, .031, .039).name = 'pink';
  } else if (tier === 6 || tier === 9 || tier === 10) {
    const gem = jewel(root, tier === 10 ? white : point, 0, 0, .83, tier === 6 ? .044 : .08, .102, .108);
    if (tier === 6) gem.name = 'glow';
    if (tier === 10) gem.name = '2';
  } else {
    const size = tier === 4 ? .065 : .086;
    const head = cone(root, point, 0, 0, end + .035, size, .094, size);
    head.rotation.x = Math.PI / 2;
    if (tier === 7) head.name = 'glow';
    if ([2, 3, 7].includes(tier)) {
      for (const s of sides) {
        const blade = jewel(root, point, 0, s * .024, .815, .017, .034, .097);
        blade.rotation.x = s * .65;
        if (tier === 7) blade.name = 'glow';
      }
    }
  }
}

if (globalThis.__MODELS_SELFTEST === true) {
  const player = makePlayer();
  const { bowMount, arrowMount, muzzle } = player.userData;
  if (arrowMount.parent !== bowMount || muzzle.parent !== arrowMount || muzzle.position.z !== .75) {
    throw new Error('Invalid player equipment mounts');
  }
  for (const name of ['hidden', 'equip', 'ready', 'draw', 'release']) {
    player.userData.play(name);
    for (let i = 0; i < 80; i++) player.userData.update(0.016);
    if (!Number.isFinite(player.userData.muzzle.getWorldPosition(new THREE.Vector3()).length())) throw new Error(name);
  }
  function checkBudget(model, limit) {
    let triangles = 0;
    model.traverse(({ geometry }) => {
      if (geometry) triangles += (geometry.index || geometry.attributes.position).count / 3;
    });
    if (triangles > limit) throw new Error(`Triangle budget exceeded: ${triangles} > ${limit}`);
  }
  for (const rarity of eggColors.keys()) {
    const { g, top, bot } = makeEgg(rarity);
    const bounds = new THREE.Box3().setFromObject(g, true);
    if (top === bot || top.parent !== g || bot.parent !== g || !top.position.equals(bot.position) ||
        Math.abs(bounds.min.y) > .001 || Math.abs(bounds.max.y - 1.3) > .05 || bounds.max.x - bounds.min.x > 1.2) {
      throw new Error(`Egg alignment for rarity ${rarity}`);
    }
    checkBudget(g, 2500);
  }
  const models = [makeFence(5)];
  for (const tier of dummyColors.keys()) {
    const dummy = makeDummy(tier);
    const bounds = new THREE.Box3().setFromObject(dummy, true);
    if (Math.abs(bounds.min.y) > .001 || bounds.max.y !== dummy.userData.height || bounds.max.x > .7 || bounds.min.x < -.7) {
      throw new Error(`Dummy bounds for tier ${tier}`);
    }
    dummy.userData.hit();
    checkBudget(dummy, 3500);
    models.push(dummy);
  }
  for (let zone = 0; zone < 5; zone++) {
    for (let rarity = 0; rarity < 5; rarity++) {
      const animal = makeAnimal(zone, rarity);
      const { radius, height } = animal.userData;
      if (![radius, height].every(n => Number.isFinite(n) && n > 0)) throw new Error(animal.name);
      models.push(animal);
    }
    for (let i = 0; i < 3; i++) models.push(makeDeco(zone, i));
  }
  for (const model of models) {
    model.userData.update(0.016, 1.5);
    model.userData.update(0.016, 0);
  }
  for (let tier = 0; tier < archery.length; tier++) {
    const bow = makeBow(tier), arrow = makeArrow(tier);
    const string = bow.children.at(-1);
    if (string.position.z !== bow.userData.tipZ || string.scale.y !== 2 * bow.userData.tipY) {
      throw new Error(`String alignment for tier ${tier}`);
    }
    bow.userData.tick?.(1);
    arrow.userData.tick?.(1);
    checkBudget(bow, 1500);
    checkBudget(arrow, 400);
  }
}
