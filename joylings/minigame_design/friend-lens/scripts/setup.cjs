const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../unity-game');
const base = path.resolve(__dirname, '../../together-home/unity-game');
const sdk = path.resolve(__dirname, '../../puzzle-party/unity-game/Assets/Photon');

for (const [source, dest] of [[sdk, 'Assets/Photon'], [path.join(base, 'Packages'), 'Packages'], [path.join(base, 'ProjectSettings'), 'ProjectSettings']]) {
  const target = path.join(root, dest);
  if (!fs.existsSync(target)) fs.cpSync(source, target, { recursive: true });
}
const settings = path.join(root, 'ProjectSettings/ProjectSettings.asset');
let yaml = fs.readFileSync(settings, 'utf8');
yaml = yaml.replace(/productGUID: .*/, 'productGUID: a192ceae0d4145ea8b0ea071e736f933')
  .replace(/(  productName:) .*/, '$1 Friend Lens').replace(/(  webGLTemplate:) .*/, '$1 PROJECT:FriendLens');
fs.writeFileSync(settings, yaml);
const scene = 'Assets/FriendLens/Scenes/Table.unity';
const metadata = path.join(root, scene + '.meta');
if (fs.existsSync(metadata)) {
  const guid = fs.readFileSync(metadata, 'utf8').match(/^guid: (\w+)$/m)[1];
  const buildSettings = path.join(root, 'ProjectSettings/EditorBuildSettings.asset');
  const contents = fs.readFileSync(buildSettings, 'utf8').replace(/  m_Scenes:[\s\S]*?(?=  m_configObjects:)/,
    '  m_Scenes:\n  - enabled: 1\n    path: ' + scene + '\n    guid: ' + guid + '\n');
  fs.writeFileSync(buildSettings, contents);
}
const configPath = path.join(root, 'Assets/Photon/Fusion/Resources/NetworkProjectConfig.fusion');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, ''));
config.Simulation.PlayerCount = 24;
config.Network.ConnectionTimeout = 120;
config.AllowClientServerModesInWebGL = true;
fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n');
console.log('Unity 6 / Photon Fusion project ready.');
