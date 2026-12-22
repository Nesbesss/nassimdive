# Nassimdive

Nassimdive lets Claude Code, Codex, Cursor, T3 Code and other MCP assistants use the apps on your Mac or Windows PC, fast. Ask your AI to fill in a form, click through an app or check what changed, and watch it work.

![The Nassimdive overlay: a black island around the notch says "Filling in Street address" next to a red Stop button, and the fields being filled light up](assets/overlay.png)

*The overlay, drawn by its own code over the benchmark page.*

## Why it is fast

- **It reads controls, not pictures.** Buttons, fields and text come straight from the system's accessibility data, so most jobs need no screenshot.
- **It does many steps in one call.** Your AI sends the whole form at once instead of waiting for a reply after every click.
- **It tracks moving things by itself.** `reflex` finds a colour and clicks it on your computer, without asking the AI each time.

## How fast

Measured on one Mac (M1 Pro, macOS 27.0) on the test pages in [`tests/bench`](tests/bench). All times are medians, and the samples are small.

### Against Freefall

[Freefall](https://github.com/walidboulanouar/freefall) v0.3.0, in Chrome for Testing. It has two modes: Drive uses the real mouse, and Background, its default, leaves your mouse alone.

**With an AI model in charge.** Claude Sonnet 5.6, low effort, got the same plain-language request for a 20-action job through each tool:

| | Nassimdive | Freefall, Drive | Freefall, Background |
| --- | --- | --- | --- |
| Finished correctly | 3 of 3 runs | 3 of 3 runs | 0 of 1 run |
| Whole job, from request to answer | **6.3 s** | 92.8 s | stopped at 120 s |
| Form and approvals only | **4.1 s** | 35.9 s (2 runs) | 118 s |
| Tool calls | 1 to 2 | 61 to 108 | 89 |
| Model cost per run | about $0.02 | $0.41 to $1.10 | $0.56 |

**The tools alone, without an AI model.** Freefall was given the exact positions for free, which an AI would have to find in a screenshot:

| Job | Nassimdive | Freefall, Drive | Freefall, Background |
| --- | --- | --- | --- |
| Fill and save a form, 15 actions | 1.26 s | **0.11 s** | 3.10 s |
| Hit 4 moving targets | 0.66 s, no misses | **0.49 s**, 3 misses | no hits |
| Hit 30 targets | **1.61 s**, no misses | 2.96 s, 25 misses | no hits |

Freefall is quicker at raw input because it does not check each field. Nassimdive is quicker with an AI because it reads controls by name, so the AI needs far fewer turns. Nassimdive ran with its skill, and Freefall does not ship one. Freefall's voice control and built-in AI were not tested, and the script that drives Freefall is not in this repo.

### Against cua-driver

[cua-driver](https://github.com/trycua/cua), in regular Google Chrome, with an earlier and slower build of Nassimdive. Do not compare these times with the ones above. For the tools alone, Nassimdive's are medians of 5 runs, all without a miss.

| Job | Nassimdive | cua-driver, browser tools | cua-driver, batched desktop tools |
| --- | --- | --- | --- |
| Fill and save a form, 15 actions | **1.06 s** | 1.94 s | 7.37 s (5.03 s with its waits turned off) |
| Hit 4 moving targets | **0.54 s** | 1.00 s | 12.0 s, with misses |
| Hit 30 targets | **1.43 s** | 4.7 s | 44.6 s |

With an AI model in charge (Claude Sonnet 5.6, low effort, the same plain-language request for a 20-action job):

| | Nassimdive with its skill | Nassimdive | cua-driver |
| --- | --- | --- | --- |
| Finished correctly | 3 of 3 runs | 3 of 3 runs | 0 of 2 runs |
| Median time, from request to answer | **9.0 s** | 12.4 s | stopped at the 240 s limit |
| Tool calls | 3 | 3 to 5 | 18 to 40 |

Both cua-driver runs did the form and the approvals, and got stuck on the moving target. These are small samples, and cua-driver ran without a skill of its own.

### What you give up

Nassimdive uses your real pointer and brings the app to the front, so you can't use the computer while it works. cua-driver and Freefall work in the background by default. If you need that, use one of them.

## Install

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
git clone https://github.com/Nesbesss/nassimdive.git
cd nassimdive
node install.mjs --dry-run   # shows what would change
node install.mjs
```

The installer builds the helper on your computer, connects Claude Code, Codex, Antigravity and Cursor if it finds them, and adds the [agent skill](SKILL.md) to all of them except Cursor. T3 Code uses the servers of the Claude Code, Codex or Antigravity provider you picked. It backs up every settings file it changes.

Restart your AI app and try: **"Use Nassimdive to open Calculator and work out 12 × 3."**

### Mac

- macOS 14 or later. If you have no Swift compiler, run `xcode-select --install` first.
- The app that runs your AI (your terminal, T3 Code, Claude or Cursor) needs **Accessibility** and **Screen & System Audio Recording** in System Settings → Privacy & Security. `scripts/nassimdive-mac --check` shows what is missing.

### Windows

- Windows 10 or 11, x64. Run the same commands in PowerShell.
- The Windows code comes from SlopDive. The rename to Nassimdive has not been tried on a Windows PC yet.

<details>
<summary>Choose apps, uninstall, or connect another MCP app</summary>

```sh
node install.mjs --clients claude,codex
node install.mjs --clients all
node install.mjs --uninstall
```

Uninstalling removes the installed files and restores your earlier settings.

For another MCP app, add this to its settings. Replace `HOME` with your home folder.

```json
{
  "mcpServers": {
    "nassimdive": { "command": "node", "args": ["HOME/.nassimdive/runtime/scripts/mcp.mjs"] }
  }
}
```

</details>

## You stay in charge

- While the AI has control, the edge of your screen glows and an island around the notch says what it is doing. It never shows the text being typed.
- **Press Esc or click Stop** to take over. Input ends at once.
- Recognised passwords, card numbers and security codes are hidden from the AI's text results. Screenshots can still show private things.
- Stay nearby, and check before it sends, pays or deletes something.

Set `NASSIMDIVE_SHOW_OVERLAY_IN_RECORDINGS=1` before you start your AI app if you want the overlay to show up in recordings.

## For agents

[SKILL.md](SKILL.md) teaches an AI agent to use Nassimdive well: when to use it, how to put a job into one call, how to read replies, and what to do when something fails. A test checks that every example in it is valid.

## What works on a Mac

Tested by hand with Google Chrome, TextEdit and Calculator, on one Mac with Stage Manager on.

- **Works:** named clicks, forms, dropdowns, checkboxes, typing, shortcuts, file dialogs, screenshots, finding things by colour, moving targets, Esc and Stop.
- **Written but not yet tried in real apps:** background `activate`, finding text in images, dragging, scrolling, Safari, Edge, Electron apps, Intel Macs and several displays.
- **Not available:** the live video stream, the local vision model, and the low-level actions `picker`, `menu`, `mark`, `peek`, `observe`, `controls`, `use`, `open`, `look` and `sequence`. They are refused before anything happens.

## Development

```sh
npm run build:mac
npm run test:mac
npm test            # on Windows
```

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## Credits

Nassimdive is based on [SlopDive](https://github.com/consistentlyimpressive-cloud/slopdive) by consistentlyimpressive-cloud, which made the macro engine and the Windows version. The Mac version, the new overlay, the benchmarks and the agent skill were added here. [MIT license](LICENSE).
