# Contributing to Nassimdive

On Windows, use a Windows 10 or 11 x64 machine with 64-bit Node.js 22 or newer. No npm packages are required.

```powershell
npm run build
npm test
node install.mjs --dry-run
```

On a Mac, use macOS 14 or later with the Xcode command line tools.

```sh
npm run build:mac
npm run test:mac
node install.mjs --dry-run
```

On Windows, the build uses Windows PowerShell, the .NET Framework compiler and Windows' built-in OCR metadata. It creates both executables under `scripts/`. Keep binaries out of pull requests.

The macro tests use simulated controls. The installer tests create a temporary home folder and check the MCP handshake without taking desktop control. Use a disposable profile for live desktop tests, and check that nobody is using or recording the screen before you start one.

Keep each change focused. Include a regression test and tell reviewers which checks you ran. Use invented data in examples and crop screenshots to the app being tested. Never include client configs, recordings of personal desktops, local paths, tokens or build outputs.

For a security issue, follow [the private reporting instructions](SECURITY.md).
