import * as THREE from 'three';

const cube = new THREE.BoxGeometry();
const oval = new THREE.SphereGeometry(0.5, 10, 8);
const spike = new THREE.ConeGeometry(0.5, 1, 7);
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
  if (!materials.has(color)) materials.set(color, new THREE.MeshLambertMaterial({ color, flatShading: true }));
  const mesh = new THREE.Mesh(geometry, materials.get(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}

const ball = part.bind(null, oval);
const box = part.bind(null, cube);
const cone = part.bind(null, spike);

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
  const hip = seal ? 0.35 : bird ? 0.55 : tall ? 1.18 : 0.76;
  const width = heavy ? 1.24 : 0.92;
  const depth = bird ? 0.95 : 1.55;
  const body = group(rig, 0, hip, 0);
  const head = group(body, 0, tall ? 1.58 : bird ? 0.71 : seal ? 0.33 : 0.47, bird ? 0.28 : 0.74);
  const tail = group(body, 0, 0.1, -depth * 0.43);
  const legs = [], wings = [];
  const face = name === 'Duck' ? 0x07866b : name === 'Bison' ? 0x482736 : fur;
  const accent = rarity === 4 ? gold : cream;
  ball(body, fur, 0, 0.04, 0, width, seal ? 0.7 : bird ? 1.13 : width, depth);
  ball(head, face, 0, 0, 0, 0.94, 0.87, 0.9);
  if (bird || ape || dragon || name === 'Bunny') ball(body, dragon ? ice : cream, 0, 0, 0.27, 0.75, 0.91, 0.51);
  if (tall || name === 'Deer' || name === 'Unicorn' || name === 'Zebra') {
    ball(body, fur, 0, head.position.y / 2, 0.55, 0.52, head.position.y + 0.48, 0.55).rotation.x = tall ? 0.24 : 0.46;
  }
  for (const s of sides) {
    if (!seal) {
      for (const end of bird ? [0] : sides) {
        const arm = ape && end === 1;
        const joint = group(rig, s * width * (arm ? 0.44 : 0.27), hip, end * 0.46);
        const size = bird ? 0.11 : arm || heavy ? 0.36 : 0.22;
        box(joint, bird ? gold : fur, 0, -hip / 2, 0, size, hip * 0.88, size);
        box(joint, bird ? 0xff9322 : dragon ? ice : name === 'Bunny' ? pink : ink,
          0, -hip + 0.08, 0.05, size + 0.07, 0.16, size + 0.17);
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
      if (bird) wing.rotation.z = -s * 1.27;
    }
    if (name === 'Owl' || name === 'Penguin' || ape || name === 'Parrot') {
      ball(head, cream, s * 0.19, 0.06, 0.31, 0.43, 0.47, 0.23);
    }
    if (name === 'Sloth') ball(head, brown, s * 0.23, 0.04, 0.4, 0.35, 0.16, 0.08).rotation.z = -s * 0.42;
    const eye = name === 'Owl' ? 0.25 : 0.146;
    ball(head, ink, s * 0.205, 0.075, 0.42, eye, eye * 1.12, 0.115);
    ball(head, white, s * 0.205 - 0.022, 0.104, 0.472, 0.043, 0.043, 0.031);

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
      box(head, brown, s * 0.205, 0.54, -0.08, 0.075, 0.48, 0.085).rotation.z = -s * 0.27;
      if (tall) ball(head, brown, s * 0.26, 0.77, -0.08, 0.16, 0.16, 0.16);
      else box(head, brown, s * 0.34, 0.61, -0.08, 0.08, 0.39, 0.08).rotation.z = -s * 0.91;
    }
    if (dragon || name === 'Bison' || name === 'Calf') {
      cone(head, dragon ? ice : cream, s * 0.33, 0.4, -0.04, 0.21, dragon ? 0.83 : 0.49, 0.23).rotation.z = -s * 0.59;
    }
    if (name === 'Tiger' || name === 'Zebra') {
      for (let j = -1; j <= 1; j++) {
        box(body, ink, s * (0.415 - Math.abs(j) * 0.052), 0.09, j * 0.32, 0.105, 0.55, 0.1).rotation.x = j * 0.25;
      }
      box(head, ink, s * 0.4, 0.04, 0.17, 0.1, 0.085, 0.31);
    }
    if (tall || name === 'Calf') {
      for (let j = -1; j <= 1; j++) ball(body, tall ? brown : ink, s * 0.38, j * 0.1, j * 0.32, 0.18, 0.36, 0.32);
      if (tall) ball(body, brown, s * 0.2, 0.88, 0.56, 0.17, 0.28, 0.26);
    }
  }

  if (bird) {
    if (name === 'Duck') ball(head, 0xff9723, 0, -0.1, 0.5, 0.55, 0.17, 0.56);
    else cone(head, gold, 0, -0.09, 0.51, 0.28, 0.38, 0.25).rotation.x = 1.79;
    if (name === 'Hen' || name === 'Parrot') {
      for (let j = -1; j <= 1; j++) ball(head, name === 'Hen' ? red : gold, 0, 0.42, j * 0.16, 0.14, 0.39 - Math.abs(j) * 0.09, 0.24);
    }
    ball(tail, name === 'Parrot' ? 0x1595fc : face, 0, 0.09, -0.18, 0.41, 0.22, 0.65).rotation.x = 0.49;
  } else if (elephant) {
    ball(head, fur, 0, -0.45, 0.49, 0.31, 1.09, 0.32).rotation.x = -0.2;
    ball(head, fur, 0, -0.86, 0.7, 0.29, 0.28, 0.47);
    if (name === 'Mammoth') for (let j = -1; j <= 1; j++) cone(head, brown, j * 0.19, 0.34, 0.26, 0.33, 0.41, 0.35).rotation.x = 2.84;
  } else {
    ball(head, name === 'Calf' ? pink : dragon ? ice : cream, 0, -0.145, 0.39, 0.55, 0.34, 0.37);
    ball(head, name === 'Bunny' ? pink : ink, 0, -0.09, 0.55, 0.19, 0.12, 0.1);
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
    box(tail, fur, 0, -0.21, -0.16, 0.1, 0.65, 0.1).rotation.x = 0.48;
    ball(tail, name === 'Unicorn' ? pink : ink, 0, -0.49, -0.31, 0.17, 0.23, 0.18);
    if (name === 'Monkey') ball(tail, brown, 0, -0.26, -0.48, 0.14, 0.65, 0.17).rotation.x = -0.48;
  }
  if (name === 'Lion' || name === 'Bison') {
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
    phase += dt * speed * 5 / height;
    const move = Math.min(1, Math.abs(speed) * 2);
    const step = move * Math.sin(phase);
    for (const [joint, sign] of legs) joint.rotation.x = sign * step * 0.51;
    body.position.y = hip + 0.014 * (Math.sin(time * 3) + (seal ? 1 : 0)) + 0.053 * Math.abs(step);
    head.rotation.x = 0.053 * Math.sin(time * 2) + step * 0.095;
    head.rotation.y = 0.19 * Math.sin(time * 1.38) * (1 - move * 0.72);
    tail.rotation.y = 0.24 * Math.sin(time * 3.6) + step * 0.38;
    for (const [wing, sign] of wings) {
      wing.rotation.z = sign * (dragon ? 0.39 + 0.38 * Math.sin(time * 4 + phase)
        : seal ? -0.11 + step * 0.14 : -1.27 + move * (1.21 + 0.68 * Math.sin(phase * 2)));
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
      box(root, leaf, x, y / 2, z, 0.042, y, 0.042);
      ball(root, leaf, x + 0.06, y / 2, z, 0.1, 0.26, 0.08).rotation.z = -0.75;
      if (kind === 1) ball(root, [pink, red, gold][j + 1], x, y, z, 0.19, 0.29, 0.19);
      else {
        const bloom = group(root, x, y, z);
        bloom.rotation.x = -0.65;
        bloom.scale.setScalar(jungle ? 1.95 : 1);
        for (let k = 0; k < 5; k++) {
          const a = k * Math.PI * 0.4;
          ball(bloom, jungle ? 0xff297e : white, Math.sin(a) * 0.09, Math.cos(a) * 0.09, 0, 0.13, 0.19, 0.08).rotation.z = -a;
        }
        ball(bloom, gold, 0, 0, 0.04, 0.14, 0.14, 0.12);
      }
    }
  } else if (kind === 2) {
    for (let j = -1; j <= 1; j++) ball(root, j ? leaf : 0x79cb42, j * 0.44, 0.32, 0, 0.99, j ? 0.71 : 1.03, 0.91);
  } else if (kind === 3 || kind === 13) {
    radius = 0.36;
    box(root, wood, 0, 1, 0, 0.54, 2, 0.54);
    for (let j = 0; j < 3; j++) {
      const w = 3.5 - j * 0.71;
      cone(root, [0x155c4b, 0x208558, 0x39ab62][j], 0, 2.5 + j, 0, w, 3, w);
      if (kind === 13) cone(root, white, 0, 2.88 + j, 0, w * 0.83, 2.42, w * 0.83);
    }
  } else if (kind === 4 || kind === 6) {
    radius = 0.48;
    const oak = kind === 4;
    box(root, wood, 0, 1.6, 0, 0.67, 3.2, 0.67);
    for (let j = -1; j <= 1; j++) {
      const x = j * (oak ? 1.07 : 1.64);
      if (j) box(root, wood, x / 2, 2.55, 0, 0.36, oak ? 1.84 : 2.28, 0.39).rotation.z = -j * (oak ? 0.66 : 0.85);
      ball(root, oak ? (j ? leaf : 0x77c23b) : (j ? 0x819a28 : 0xacbd32),
        x, 3.66 - Math.abs(j) * 0.4, 0, oak ? 2.92 : 3.91, oak ? 2.69 : 0.97, oak ? 3 : 3.74);
    }
  } else if (kind === 5) {
    ball(root, cream, 0, 0.23, 0, 0.31, 0.46, 0.31);
    ball(root, red, 0, 0.44, 0, 0.82, 0.44, 0.82);
    for (const s of sides) ball(root, white, s * 0.18, 0.58, 0.21, 0.14, 0.09, 0.14);
  } else if (kind === 7) {
    radius = 0.76;
    ball(root, 0x9e8174, 0, 0.39, 0, 1.71, 1.28, 1.38);
    ball(root, 0xc39e80, 0.53, 0.21, 0.29, 0.97, 0.71, 0.95);
  } else if (kind === 8) {
    for (let j = -3; j <= 3; j++) cone(root, j % 2 ? gold : 0xe6ae53, j * 0.08, 0.27, j % 2 * 0.09, 0.12, 0.72, 0.13).rotation.z = -j * 0.24;
  } else if (kind === 9 || kind === 10) {
    const palm = kind === 9;
    if (palm) {
      radius = 0.32;
      box(root, timber, 0, 2, 0, 0.44, 4, 0.44);
      for (const s of sides) ball(root, brown, s * 0.23, 3.74, 0.22, 0.47, 0.54, 0.47);
    }
    for (let j = 0; j < 9; j++) {
      const frond = group(root, 0, palm ? 4 : 0, 0);
      frond.rotation.y = j * Math.PI * 2 / 9;
      frond.rotation.x = (palm ? -0.13 : -0.48) + (j % 2 ? 0.24 : -0.25);
      ball(frond, j % 2 ? 0x128453 : 0x65c53d, 0, 0, palm ? 1 : 0.57, palm ? 1.04 : 0.42, 0.24, palm ? 2.51 : 1.39);
    }
  } else if (kind === 12) {
    radius = 0.51;
    for (let j = -1; j <= 1; j++) cone(root, j ? 0x58c8ff : ice, j * 0.42, j ? 0.59 : 1.19, 0, 0.83, j ? 1.49 : 2.4, 0.91).rotation.z = -j * 0.41;
  } else {
    radius = 0.79;
    box(root, 0x72cdfc, 0, 0.56, 0, 1.52, 1.12, 1.34);
    box(root, 0xe6ffff, 0, 1.12, 0, 1.57, 0.19, 1.4);
  }
  root.userData.radius = radius;
  root.userData.update = still;
  return root;
}

export function makeDummy() {
  const root = group();
  const target = group(root, 0, 1.21, 0);
  for (const s of sides) {
    box(root, wood, s * 0.28, 0.59, -0.12, 0.12, 1.2, 0.15).rotation.z = s * 0.22;
    box(root, timber, s * 0.4, 0.055, 0, 0.18, 0.11, 0.76);
  }
  box(root, timber, 0, 0.49, -0.12, 0.78, 0.11, 0.11);
  for (const [j, color] of [wood, white, red, white, red, white, red].entries()) {
    const diameter = j ? 1.12 - (j - 1) * 0.19 : 1.2;
    part(disk, target, color, 0, 0, j * 0.009, diameter, 0.16, diameter).rotation.x = Math.PI / 2;
  }
  let elapsed = 0.45;
  root.userData.radius = 0.6;
  root.userData.height = 1.81;
  root.userData.hit = () => { elapsed = 0; };
  root.userData.update = dt => {
    elapsed = Math.min(0.45, elapsed + dt);
    target.rotation.x = -0.32 * Math.sin(elapsed * 36) * (1 - elapsed / 0.45) ** 2;
  };
  return root;
}

export function makeFence(length) {
  const root = group();
  const count = Math.max(1, Math.ceil(length / 2.4));
  for (let j = 0; j <= count; j++) box(root, wood, length * j / count, 0.55, 0, 0.15, 1.1, 0.17);
  for (const y of [0.38, 0.86]) box(root, timber, length / 2, y, 0, length, 0.14, 0.1);
  root.userData.update = still;
  return root;
}

export function makePlayer() {
  const root = group();
  const spine = group(root, 0, 1.16);
  const head = group(spine, 0, 0.25);
  const tan = 0xe8bf80, skin = 0xbf7349, khaki = 0xd7ac59;
  const vest = group(spine);
  box(vest, tan, 0, -0.18, 0, 0.4, 0.51, 0.29);
  box(vest, brown, 0, -0.42, 0, 0.45, 0.09, 0.33);
  box(vest, gold, 0, -0.42, 0.17, 0.1, 0.07, 0.02);
  ball(head, skin, 0, 0, 0, 0.47, 0.46, 0.45);
  part(disk, head, khaki, 0, 0.14, 0, 0.65, 0.045, 0.63);
  ball(head, khaki, 0, 0.17, 0, 0.49, 0.34, 0.48);
  part(disk, head, brown, 0, 0.19, 0, 0.49, 0.053, 0.48);
  for (const s of sides) {
    const hip = group(root, s * 0.13, 0.73, s * 0.075);
    box(hip, 0x485732, 0, -0.27, 0, 0.2, 0.59, 0.23);
    box(hip, brown, 0, -0.61, 0.04, 0.22, 0.24, 0.32);
    box(vest, 0x368044, s * 0.14, -0.15, 0, 0.18, 0.47, 0.34);
    ball(head, ink, s * 0.09, 0, 0.206, 0.046, 0.068, 0.032);
    ball(head, skin, s * 0.223, -0.02, 0, 0.081, 0.108, 0.08);
  }
  const quiver = group(spine, 0, -0.13, -0.24);
  quiver.rotation.z = 0.52;
  part(disk, quiver, brown, 0, 0, 0, 0.19, 0.54, 0.19);
  part(disk, quiver, khaki, 0, 0.25, 0, 0.21, 0.06, 0.21);
  for (const i of [-1, 0, 1]) {
    const shaft = group(quiver, i * 0.055, 0.26);
    shaft.rotation.z = -i * 0.14;
    box(shaft, timber, 0, 0.11, 0, 0.02, 0.23, 0.02);
    box(shaft, red, 0, 0.2, 0, 0.05, 0.09, 0.033);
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
    const sleeve = box(shoulder, tan, 0, 0, 0, 0.16, 1, 0.16);
    const forearm = box(elbow, skin, 0, 0, 0, 0.116, 1, 0.116);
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
  box(bow, brown, 0, 0, 0, 0.052, 0.2, 0.056);
  const limbs = [];
  const strings = [];
  for (const s of sides) {
    limbs.push(box(bow, wood, 0, s * 0.215, -0.03, 0.046, 0.27, 0.05));
    limbs.at(-1).rotation.x = -s * 0.23;
    limbs.push(box(bow, wood, 0, s * 0.445, -0.13, 0.034, 0.261, 0.04));
    limbs.at(-1).rotation.x = -s * 0.61;
    strings.push([box(bow, cream, 0, 0, 0, 0.009, 1, 0.009), new THREE.Vector3(0, s * 0.55, -0.205)]);
  }
  const finish = limbs[0].material.clone();
  for (const limb of limbs) limb.material = finish;
  const arrow = group(bow);
  box(arrow, timber, 0, 0, 0.33, 0.018, 0.018, 0.66);
  box(arrow, red, 0, 0, 0.06, 0.022, 0.057, 0.1);
  cone(arrow, ink, 0, 0, 0.7, 0.065, 0.1, 0.065).rotation.x = Math.PI / 2;
  root.userData.muzzle = group(arrow, 0, 0, 0.75);
  root.userData.height = 1.75;
  root.userData.setBowColor = hex => finish.color.set(hex);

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

if (globalThis.__MODELS_SELFTEST === true) {
  const player = makePlayer();
  for (const name of ['hidden', 'equip', 'ready', 'draw', 'release']) {
    player.userData.play(name);
    for (let i = 0; i < 80; i++) player.userData.update(0.016);
    if (!Number.isFinite(player.userData.muzzle.getWorldPosition(new THREE.Vector3()).length())) throw new Error(name);
  }
  const dummy = makeDummy();
  dummy.userData.hit();
  const models = [dummy, makeFence(5)];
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
const jewel = part.bind(null, new THREE.OctahedronGeometry(.5));
const rod = part.bind(null, new THREE.CylinderGeometry(.5, .5, 1, 6));
const gearCache = new Map();
const solidGear = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const litGear = new THREE.MeshBasicMaterial({ vertexColors: true });

// Bake fixed parts once, keeping separate batches only for lighting and animation.
function equipment(tier, arrow) {
  const key = tier * 2 + Number(arrow);
  if (!gearCache.has(key)) {
    const parts = group(), batches = new Map();
    if (arrow) buildArrow(parts, tier);
    else buildBow(parts, tier);
    parts.updateMatrixWorld();
    parts.traverse(mesh => {
      if (!mesh.isMesh) return;
      const name = mesh.name;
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
      const mesh = new THREE.Mesh(geometry, name ? litGear : solidGear);
      mesh.name = name;
      template.add(mesh);
    }
    gearCache.set(key, template);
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
  rod(root, grip, 0, 0, 0, .059, .17, .059);
  if (tier === 0 || tier === 2) {
    for (let j = -4; j <= 4; j++) rod(root, j % 2 ? grip : wood, 0, j * .017, 0, .066, .013, .066).rotation.x = .07;
  }
  for (const s of sides) {
    const arm = group(root);
    if (s < 0) arm.rotation.z = Math.PI;
    for (let i = 0; i < count; i++) {
      const dz = profile[i + 1] - profile[i], length = Math.hypot(step, dz);
      const beam = group(arm, 0, (i + .5) * step, profile[i] + dz / 2);
      beam.rotation.x = Math.atan2(dz, step);
      const depth = width * (1 - .48 * i / count);
      const limb = tier === 0 || tier === 4 ? rod : box;
      const segment = limb(beam, tier === 5 && i < 2 ? grip : wood, 0, 0, 0,
        depth * .82, length + .015, depth);
      if (tier === 10) segment.name = String(i);
      if (tier === 0 && i % 2) jewel(beam, trim, .008, 0, .012, .042, .05, .047);
      if (tier === 3 || tier === 5 || tier === 6 || tier === 7 || tier === 9) {
        const stripe = box(beam, tier === 7 ? point : tier === 3 ? 0xf28b47 : trim,
          0, 0, depth * .12, depth * .89, length + .006, depth * .22);
        if (tier === 7) stripe.name = 'glow';
      }
      if (tier === 6 || tier === 9) {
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
    rod(arm, tier === 0 ? grip : trim, 0, .084, profile[1] * .8, .065, .024, .067);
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

function buildArrow(root, tier) {
  const [, , trim, shaft, feather, point] = archery[tier];
  const end = tier === 4 ? .82 : .8;
  const bands = tier === 10 ? 7 : 1;
  for (let i = 0; i < bands; i++) {
    const stick = rod(root, shaft, 0, 0, end * (i + .5) / bands, .024, end / bands, .024);
    stick.rotation.x = Math.PI / 2;
    if (bands > 1) stick.name = String(i);
  }
  rod(root, trim, 0, 0, .016, .03, .023, .03).rotation.x = Math.PI / 2;
  for (let i = 0; i < (tier === 0 ? 1 : 3); i++) {
    const vane = group(root);
    vane.rotation.z = i * Math.PI * 2 / 3;
    const fin = jewel(vane, feather, 0, .021, .082, .012, .053, .13);
    fin.rotation.x = .22;
    if (tier === 11) fin.name = 'pink';
  }
  if (tier === 0) {
    for (const z of [.23, .46, .69]) jewel(root, trim, .006, .004, z, .029, .031, .047);
    jewel(root, point, 0, 0, .834, .038, .079, .098).rotation.z = .23;
  } else if (tier === 8) {
    star(root, 0, .831, .051, point);
  } else if (tier === 11) {
    box(root, point, 0, 0, .837, .069, .069, .078).name = 'cyan';
    for (const s of sides) box(root, feather, .021 * s, .024 * s, .741 + s * .021, .029, .031, .039).name = 'pink';
  } else if (tier === 6 || tier === 9 || tier === 10) {
    const gem = jewel(root, tier === 10 ? white : point, 0, 0, .83, tier === 6 ? .027 : .065, .076, .108);
    if (tier === 6) gem.name = 'glow';
    if (tier === 10) gem.name = '2';
  } else {
    const size = tier === 4 ? .033 : .055;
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
  for (let tier = 0; tier < archery.length; tier++) {
    const bow = makeBow(tier), arrow = makeArrow(tier);
    const string = bow.children.at(-1);
    if (string.position.z !== bow.userData.tipZ || string.scale.y !== 2 * bow.userData.tipY) {
      throw new Error(`String alignment for tier ${tier}`);
    }
    for (const model of [bow, arrow]) {
      model.userData.tick?.(1);
      let triangles = 0;
      model.traverse(({ geometry }) => {
        if (geometry) triangles += (geometry.index || geometry.attributes.position).count / 3;
      });
      if (triangles > (model === bow ? 1500 : 400)) throw new Error(`Triangle budget for tier ${tier}`);
    }
  }
}
