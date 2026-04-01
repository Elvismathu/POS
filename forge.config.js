const fs  = require('fs');
const path = require('path');
const pkg  = require('./package.json');

module.exports = {
  packagerConfig: {
    name:           pkg.productName,
    executableName: pkg.name,
    icon:           'assets/images/icon',
    asar:           true,
    ignore: [
      /gulpfile\.js/, /\.git.*/, /TODO/, /notes\.txt/,
      /forge\.config\.js/, /tests/, /jest\.config\.js/, /screenshots/,
    ],
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        name:         pkg.name,
        setupExe:     'POS-Setup.exe',
        setupIcon:    'assets/images/icon.ico',
        shortcutName: pkg.productName,
        description:  pkg.description,
        authors:      pkg.author,
        noMsi:        true,
      },
    },
    { name: '@electron-forge/maker-zip' },
    { name: '@electron-forge/maker-deb', config: {} },
    { name: '@electron-forge/maker-rpm', config: {} },
    { name: '@electron-forge/maker-dmg', config: { format: 'ULFO' } },
  ],
  publishers: [
    {
      name: '@electron-forge/publisher-github',
      config: {
        repository: { owner: 'Elvismathu', name: 'pos', draft: true },
      },
    },
  ],
  hooks: {
    packageAfterPrune(config, buildPath) {
      if (process.platform === 'linux') {
        const { globSync } = require('glob');
        const dirs = globSync(path.join(buildPath, 'node_modules/**/node_gyp_bins'), { onlyDirectories: true });
        for (const dir of dirs) fs.rmdirSync(dir, { recursive: true, force: true });
      }
    },
  },
};
