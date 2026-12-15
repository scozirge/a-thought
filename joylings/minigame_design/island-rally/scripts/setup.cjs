const fs = require('node:fs');
const path = require('node:path');
const settings = path.resolve(__dirname, '../unity-game/ProjectSettings');
const base = path.resolve(__dirname, '../../together-home/unity-game/ProjectSettings');
if (!fs.existsSync(path.join(settings, 'ProjectSettings.asset'))) {
  fs.cpSync(base, settings, {recursive:true});
  const file = path.join(settings, 'ProjectSettings.asset');
  const text = fs.readFileSync(file, 'utf8')
    .replace(/productGUID: .*/, 'productGUID: 7adeeba2318246da939026836777fa1c')
    .replace(/productName: .*/, 'productName: Island Rally')
    .replace(/webGLTemplate: .*/, 'webGLTemplate: PROJECT:Islands');
  fs.writeFileSync(file, text);
}
// 沿用課堂的 Photon SDK，僅修改這個遊戲的複本。
const photon = path.resolve(settings, '../Assets/Photon');
if (!fs.existsSync(photon)) {
  fs.cpSync(path.resolve(__dirname, '../../puzzle-party/unity-game/Assets/Photon'),photon,{recursive:true});
}
const config = path.join(photon, 'Fusion/Resources/NetworkProjectConfig.fusion');
const fusion = JSON.parse(fs.readFileSync(config, 'utf8').replace(/^\uFEFF/, ''));
fusion.Simulation.PlayerCount = 8;
fusion.AllowClientServerModesInWebGL = true;
// 失效連線應比遊戲保留的 45 秒座位提早釋出，滿房時原玩家才有空位接回。
fusion.Network.ConnectionTimeout = 12;
fs.writeFileSync(config, JSON.stringify(fusion,null,2)+'\n');
const scene = 'Assets/Island/Play.unity';
const meta = path.join(settings, '..', scene + '.meta');
if (fs.existsSync(meta)) {
  const file = path.join(settings, 'EditorBuildSettings.asset');
  const guid = fs.readFileSync(meta, 'utf8').match(/^guid: (\w+)$/m)[1];
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/  m_Scenes:[\s\S]*?(?=  m_configObjects:)/,
    '  m_Scenes:\n  - enabled: 1\n    path: '+scene+'\n    guid: '+guid+'\n'));
}
