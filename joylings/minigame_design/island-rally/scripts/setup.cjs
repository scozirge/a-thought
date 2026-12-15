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
    .replace(/webGLTemplate: .*/, 'webGLTemplate: PROJECT:Islands')
    .replace(/  scriptingDefineSymbols:[\s\S]*?(?=  additionalCompilerArguments:)/, '  scriptingDefineSymbols: {}\n');
  fs.writeFileSync(file, text);
}
const scene = 'Assets/Island/Play.unity';
const meta = path.join(settings, '..', scene + '.meta');
if (fs.existsSync(meta)) {
  const file = path.join(settings, 'EditorBuildSettings.asset');
  const guid = fs.readFileSync(meta, 'utf8').match(/^guid: (\w+)$/m)[1];
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/  m_Scenes:[\s\S]*?(?=  m_configObjects:)/,
    '  m_Scenes:\n  - enabled: 1\n    path: '+scene+'\n    guid: '+guid+'\n'));
}
