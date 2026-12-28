const WIKI = 'https://github.com/KSP-CKAN/CKAN/wiki';

export interface FaqTopic {
  /** How the choice is shown in Discord, at most 100 characters. */
  name: string;
  answer: string;
  /** Pages with more information. */
  links: Readonly<Record<string, string>>;
}

/** Short versions of the CKAN wiki. When the wiki changes, change the answer as well. Discord allows 25 topics. */
export const faqTopics: Readonly<Record<string, FaqTopic>> = {
  ksp: {
    name: 'I have a question about KSP or a KSP mod',
    answer: [
      'CKAN is only the program that installs mods. For help with the game, or with a mod that is installed but does not work as it should, you will get better answers in the KSP communities below.',
      '',
      'Is CKAN itself giving an error, or does a mod not install? Then ask on the CKAN Discord.'
    ].join('\n'),
    // CKAN itself links to the first two, the forum and its own server in its Help menu.
    links: {
      'KSP Discord': 'https://discord.gg/65hp7G7',
      'KSP 2 Discord': 'https://discord.gg/ZbMp7RjVhU',
      'KSP2 Redux Discord': 'https://discord.gg/8yq8d5VGQR',
      'KSP Retooled Discord': 'https://discord.gg/Buhuu8Y5VQ',
      'Kopernicus Discord': 'https://discord.gg/uA69S3zZqf',
      'Forum for modded KSP': 'https://forum.kerbalspaceprogram.com/forum/70-ksp1-technical-support-pc-modded-installs/',
      'CKAN Discord': 'https://discord.gg/Mb4nXQD'
    }
  },
  windows: {
    name: 'Installing CKAN on Windows',
    answer: [
      '1. Download `ckan-windows.exe` from the latest release, under "Assets".',
      '2. Save it somewhere you remember, but **not** in `GameData`.',
      '3. Run it.'
    ].join('\n'),
    links: { 'Latest release': 'https://github.com/KSP-CKAN/CKAN/releases/latest', 'Full guide': `${WIKI}/Installing-CKAN-on-Windows` }
  },
  linux: {
    name: 'Installing CKAN on Linux',
    answer: 'CKAN works on Linux with Mono. The steps differ per distribution, so follow the guide for yours.',
    links: { 'Guides per distribution': `${WIKI}/Installing-CKAN-on-Linux`, 'KSP with Proton': `${WIKI}/Troubleshooting#using-ckan-on-linux-with-proton-version-of-ksp` }
  },
  mac: {
    name: 'Installing CKAN on macOS',
    answer: [
      '1. Download `CKAN.dmg` from the latest release and open it.',
      '2. Drag `CKAN.app` to your desktop or another folder, and double-click it.',
      '3. Press **OK** if it asks for access to control the Terminal.',
      '',
      'CKAN opens in a terminal, that is normal. Its usual window does not work on macOS 10.15 or later.'
    ].join('\n'),
    links: {
      'Latest release': 'https://github.com/KSP-CKAN/CKAN/releases/latest',
      'Full guide': `${WIKI}/Installing-CKAN-on-macOS`,
      'Using CKAN in the terminal': `${WIKI}/User-guide#using-the-console-ui`
    }
  },
  steamdeck: {
    name: 'Installing CKAN on a Steam Deck',
    answer: 'It is possible with Lutris, in Desktop Mode. The guide was written by users, as nobody on the CKAN team has a Steam Deck.',
    links: { 'Full guide': `${WIKI}/Installing-CKAN-on-Steam-Deck` }
  },
  start: {
    name: 'CKAN does not start',
    answer: [
      '* **Windows:** install the latest updates of Windows and .NET.',
      '* **Linux and macOS:** install the latest version of Mono. `mono --version` shows which one you have.',
      '* **"Could not find KSP version":** there may be a `GameData` folder next to CKAN. Put CKAN in a folder of its own.',
      '* **Administrator:** CKAN refuses to run as administrator. Start it normally.'
    ].join('\n'),
    links: { Troubleshooting: `${WIKI}/Troubleshooting#ckan-wont-start` }
  },
  folder: {
    name: 'CKAN says my game folder is not valid',
    answer: [
      'CKAN needs a `GameData` folder and a `readme.txt` with the version of KSP. Usually that file is missing or was overwritten.',
      '',
      'On Steam, right-click KSP and choose **Properties > Installed Files > Verify integrity of game files**.',
      'On Linux with Proton, create an empty file named `KSP.x86_64` in the game folder.'
    ].join('\n'),
    links: { FAQ: `${WIKI}/FAQ#ckan-says-my-ksp-directory-isnt-valid-im-pretty-sure-it-is-help` }
  },
  missing: {
    name: 'I can\'t find a mod, or it is incompatible',
    answer: [
      'Select the **All** filter to see every mod. A `-` instead of a checkbox means that the mod is not marked as compatible with your game version.',
      '',
      'You can allow more game versions in the settings. For KSP 1.12.5, selecting 1.8 to 1.12 is usually safe. Do not select everything, as old mods can break your game.'
    ].join('\n'),
    links: { 'Choosing compatible game versions': `${WIKI}/User-guide#choosing-compatible-game-versions` }
  },
  outdated: {
    name: 'CKAN does not have the newest version of a mod',
    answer: 'Check the status of the mod with `/mod` first. An error there means that CKAN could not process the new version. If nothing is wrong there, let the team know on GitHub.',
    links: { FAQ: `${WIKI}/FAQ#i-want-the-newest-version-of-mod-x-but-ckan-only-provides-the-previous-one`, 'Report it': 'https://github.com/KSP-CKAN/NetKAN/issues/new/choose' }
  },
  downloads: {
    name: 'Downloads fail or are slow',
    answer: [
      'Mods are downloaded from other sites, such as SpaceDock and GitHub. Check whether that site works in your browser.',
      '',
      'Many downloads at once can be slowed down by the site. Cancel, wait a few minutes and try again: CKAN keeps what was already downloaded. For GitHub, adding your own token to CKAN also helps.'
    ].join('\n'),
    links: { Troubleshooting: `${WIKI}/Troubleshooting#i-get-errors-when-i-attempt-to-download-mods`, 'Adding a GitHub token': `${WIKI}/Adding-a-GitHub-API-authtoken` }
  },
  certificates: {
    name: 'Certificate or SSL errors',
    answer: [
      'Open the download site in your browser. If you see a warning there too, the site has to fix it, which usually takes a few days at most.',
      '',
      'Otherwise the certificates of Mono are probably outdated, on Linux or macOS. The guide has the commands for your system.'
    ].join('\n'),
    links: { 'Full guide': `${WIKI}/SSL-certificate-errors` }
  },
  autodetected: {
    name: 'A mod is marked as "AD"',
    answer: 'AD means auto-detected: you installed the mod by hand, so CKAN does not update it. Select it for **Upgrade** to let CKAN manage it. If that gives an error, remove the mod by hand first.',
    links: { Troubleshooting: `${WIKI}/Troubleshooting#some-mods-are-marked-as-ad` }
  },
  reinstall: {
    name: 'Starting over with a clean installation',
    answer: [
      'This solves most problems:',
      '1. Save your mod list with **File > Export modpack...**',
      '2. Make a copy of the `CKAN`, `GameData` and `Ships` folders.',
      '3. Follow the guide to clean up the game folder.',
      '4. Install your mods again with **File > Install from .ckan...**'
    ].join('\n'),
    links: { 'Full guide': `${WIKI}/Clean-and-reinstall-process` }
  },
  modlist: {
    name: 'Sharing or saving my list of mods',
    answer: 'Choose **File > Export modpack...** in CKAN to save your installed mods in a `.ckan` file. Someone else can install them with **File > Install from .ckan**.',
    links: { 'Full guide': `${WIKI}/Sharing-a-modlist-(metapackages)` }
  },
  log: {
    name: 'Making a log file',
    answer: [
      'CKAN does not write a log by default. To turn it on:',
      '1. Download `log4net.xml` and save it in the folder where you run CKAN.',
      '2. Start CKAN again and repeat what went wrong.',
      '3. Share the file `CKAN.log` from that folder.'
    ].join('\n'),
    links: { 'log4net.xml': 'https://github.com/KSP-CKAN/CKAN/blob/master/GUI/log4net.xml', 'More about logging': `${WIKI}/User-guide#logging` }
  },
  addmod: {
    name: 'Adding a mod to CKAN',
    answer: [
      '* **On SpaceDock:** tick the CKAN checkbox when you upload your mod.',
      '* **Elsewhere:** open a request on GitHub.',
      '',
      'The team reviews every request, which can take a while. Is it not your own mod? Ask the author first.'
    ].join('\n'),
    links: { 'Request a mod': 'https://github.com/KSP-CKAN/NetKAN/issues/new/choose', 'Full guide': `${WIKI}/Adding-a-mod-to-the-CKAN` }
  }
};
