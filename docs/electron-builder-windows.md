# Guide : Générer un installateur Windows (.exe) avec electron-builder

Ce guide s'applique au **projet Electron d'origine** (sur GitHub : `trodrigue1988-create/Compta-Pro`) — pas à la version web React présente dans ce dépôt.

---

## 1. Prérequis

- Node.js ≥ 18 installé sur votre machine Windows (ou Linux/macOS avec Wine pour cross-compile)
- Le projet Electron cloné localement
- Un terminal (PowerShell ou CMD sous Windows)

---

## 2. Installer electron-builder

Dans le dossier racine du projet Electron :

```bash
npm install --save-dev electron-builder
```

---

## 3. Configurer `package.json`

Ajoutez les sections `main`, `scripts` et `build` dans votre `package.json` :

```json
{
  "name": "compta-pro",
  "version": "1.0.0",
  "description": "Application de comptabilité multi-organismes",
  "main": "main.js",
  "scripts": {
    "start": "electron .",
    "build:win": "electron-builder --win --x64",
    "build:win32": "electron-builder --win --ia32",
    "build:all": "electron-builder --win --x64 --ia32"
  },
  "build": {
    "appId": "com.comptapro.app",
    "productName": "Compta Pro",
    "copyright": "Copyright © 2025",
    "directories": {
      "output": "dist"
    },
    "files": [
      "**/*",
      "!node_modules/.cache",
      "!dist",
      "!*.md"
    ],
    "win": {
      "target": [
        {
          "target": "nsis",
          "arch": ["x64", "ia32"]
        }
      ],
      "icon": "assets/icon.ico"
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true,
      "createDesktopShortcut": true,
      "createStartMenuShortcut": true,
      "shortcutName": "Compta Pro",
      "installerIcon": "assets/icon.ico",
      "uninstallerIcon": "assets/icon.ico",
      "license": "LICENSE.txt"
    }
  },
  "devDependencies": {
    "electron": "^31.0.0",
    "electron-builder": "^25.0.0"
  }
}
```

---

## 4. Icône Windows

- Créez (ou convertissez) votre icône au format `.ico` (256×256 recommandé)
- Placez-la dans `assets/icon.ico`
- Outils gratuits : [convertio.co](https://convertio.co/png-ico/) ou [icoconvert.com](https://icoconvert.com/)

---

## 5. Générer l'installateur

```bash
# Installer les dépendances
npm install

# Construire le .exe installable Windows 64-bit
npm run build:win
```

Le fichier `dist/Compta Pro Setup 1.0.0.exe` sera généré.

---

## 6. Structure de sortie (`dist/`)

```
dist/
  Compta Pro Setup 1.0.0.exe   ← installateur NSIS (à distribuer)
  win-unpacked/                 ← version portable non-packagée
```

---

## 7. Options NSIS utiles

| Option | Description |
|--------|-------------|
| `oneClick: false` | L'utilisateur choisit le dossier d'installation |
| `allowToChangeInstallationDirectory: true` | Permet de changer le chemin |
| `createDesktopShortcut: true` | Raccourci bureau créé automatiquement |
| `perMachine: true` | Installation pour tous les utilisateurs (nécessite droits admin) |

---

## 8. Signature du code (optionnel mais recommandé)

Pour éviter l'alerte Windows Defender « application inconnue » :

```json
"win": {
  "certificateFile": "chemin/vers/certificat.pfx",
  "certificatePassword": "${env.CERT_PASSWORD}"
}
```

Un certificat EV code-signing coûte ~100–300 $/an chez DigiCert, Sectigo, etc.

---

## 9. Cross-compilation depuis Linux/macOS

```bash
# Installer Wine (Linux)
sudo apt-get install wine64

# Puis builder normalement
npm run build:win
```

electron-builder télécharge automatiquement les outils Windows nécessaires.
