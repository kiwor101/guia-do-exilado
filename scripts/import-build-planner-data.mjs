/**
 * Gera public/data/build-planner.json: nomes dos talentos da árvore e das gemas, usados para mostrar builds do Path of Building e
 * arquivos .build do Build Planner do PoE2 (que usam ids internos, ex.: "strength37" e "Metadata/Items/Gem/SkillGemExplosiveGrenade").
 *
 * Fonte: Path of Building Community (PoE2), MIT — src/TreeData/<versão>/tree.json (exportação oficial da árvore pela GGG) e
 * src/Data/Gems.lua. Não baixa nada: recebe o caminho de uma cópia local do repositório PathOfBuilding-PoE2.
 *
 * Também gera public/data/passive-tree.json: posição de cada talento e as ligações, para desenhar a árvore na aba Builds
 * (mesma conta do PoB, src/Classes/PassiveTree.lua: x = grupo.x + sen(ângulo)·raio, y = grupo.y − cos(ângulo)·raio).
 *
 * Uso: node scripts/import-build-planner-data.mjs <pasta do PathOfBuilding-PoE2> [versão da árvore, ex.: 0_5]
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
if (!root || !fs.existsSync(path.join(root, 'src', 'TreeData'))) {
  console.error('Uso: node scripts/import-build-planner-data.mjs <pasta do PathOfBuilding-PoE2> [versão da árvore]');
  process.exit(1);
}
const versions = fs
  .readdirSync(path.join(root, 'src', 'TreeData'))
  .filter((d) => /^\d+_\d+$/.test(d))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const version = process.argv[3] || versions.at(-1);
const tree = JSON.parse(fs.readFileSync(path.join(root, 'src', 'TreeData', version, 'tree.json'), 'utf8'));

// Talentos: stringId -> [número do PoB, nome, tipo, (atributos do notável/keystone)]
// tipo: k keystone · n notável · a notável de ascendência · s pequeno de ascendência · j encaixe de joia · t atributo · p pequeno
const passives = {};
for (const n of Object.values(tree.nodes)) {
  if (!n || typeof n !== 'object' || !n.stringId || n.isOnlyImage) continue;
  let type = 'p';
  if (n.isKeystone) type = 'k';
  else if (n.ascendancyName) type = n.isNotable ? 'a' : 's';
  else if (n.isNotable) type = 'n';
  else if (n.isJewelSocket) type = 'j';
  else if (n.isAttribute) type = 't';
  const entry = [n.skill, n.name, type];
  if ('kna'.includes(type) && Array.isArray(n.stats)) entry.push(n.stats.join('\n'));
  passives[n.stringId] = entry;
}

// Classes e ascendências na ordem do jogo ("Mercenary3" = 3ª ascendência do Mercenary).
const classes = {};
for (const c of tree.classes) classes[c.name] = c.ascendancies.map((a) => a.name);

// Gemas: id do jogo (BaseItemTypes) -> nome. O PoB guarda as duas grafias ("Gems/" na chave e "Gem/" em gameId).
const lua = fs.readFileSync(path.join(root, 'src', 'Data', 'Gems.lua'), 'utf8');
const gems = {};
const re = /\["(Metadata\/Items\/[^"]+)"\]\s*=\s*\{([\s\S]*?)\n\t\},/g;
for (let m; (m = re.exec(lua)); ) {
  const body = m[2];
  const name = /\n\t\tname = "([^"]+)"/.exec(body)?.[1];
  const gameId = /\n\t\tgameId = "([^"]+)"/.exec(body)?.[1];
  if (!name) continue;
  gems[m[1]] = name;
  if (gameId) gems[gameId] = name;
}

const out = {
  _source: `Path of Building Community (PoE2), MIT: árvore ${version} (exportação oficial da GGG) e Data/Gems.lua.`,
  treeVersion: version,
  classes,
  gems,
  passives,
};
// ---------------------------------------------------------------- Árvore desenhada
const { orbitRadii, orbitAnglesByOrbit } = tree.constants;
const groups = Array.isArray(tree.groups) ? tree.groups : Object.values(tree.groups);
const groupById = (g) => (Array.isArray(tree.groups) ? tree.groups[g - 1] : tree.groups[String(g)]);
const ascList = Object.values(classes).flat();
const pos = new Map();
const nodes = [];
for (const [key, n] of Object.entries(tree.nodes)) {
  if (!n || typeof n !== 'object' || n.group == null || n.isOnlyImage) continue;
  const g = groupById(n.group);
  if (!g) continue;
  const a = orbitAnglesByOrbit[n.orbit]?.[n.orbitIndex] ?? 0;
  const r = orbitRadii[n.orbit] ?? 0;
  const x = Math.round(g.x + Math.sin(a) * r);
  const y = Math.round(g.y - Math.cos(a) * r);
  const skill = Number(key);
  pos.set(skill, { x, y, g: n.group, asc: n.ascendancyName ?? '' });
  let type = 'p';
  if (n.isKeystone) type = 'k';
  else if (n.isAscendancyStart) type = 'S';
  else if (n.classesStart) type = 'C';
  else if (n.isNotable) type = 'n';
  else if (n.isJewelSocket) type = 'j';
  else if (n.isAttribute) type = 't';
  // [número, x, y, tipo, stringId, índice da ascendência + 1 (0 = árvore principal)]
  nodes.push([skill, x, y, type, n.stringId ?? '', n.ascendancyName ? ascList.indexOf(n.ascendancyName) + 1 : 0]);
}
const edges = [];
const seenEdge = new Set();
for (const [key, n] of Object.entries(tree.nodes)) {
  const a = Number(key);
  if (!pos.has(a)) continue;
  for (const c of n.connections ?? []) {
    const b = c.id;
    if (!pos.has(b) || pos.get(a).asc !== pos.get(b).asc) continue;
    const id = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (seenEdge.has(id)) continue;
    seenEdge.add(id);
    // Ligação em arco: raio da órbita e o sentido (como o PoB desenha); 0 = reta.
    const r = c.orbit && orbitRadii[Math.abs(c.orbit)] ? orbitRadii[Math.abs(c.orbit)] : 0;
    edges.push(r ? [a, b, r, c.orbit > 0 ? 1 : 0] : [a, b]);
  }
}
fs.writeFileSync(path.resolve('public/data/passive-tree.json'), JSON.stringify({ treeVersion: version, ascendancies: ascList, nodes, edges }));
console.log(`passive-tree.json: ${nodes.length} talentos, ${edges.length} ligações`);

const file = path.resolve('public/data/build-planner.json');
fs.writeFileSync(file, JSON.stringify(out));
console.log(`build-planner.json: ${Object.keys(passives).length} talentos, ${Object.keys(gems).length} ids de gema, árvore ${version}`);
