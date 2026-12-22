#!/usr/bin/env node
import {
  copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  renameSync, rmSync, writeFileSync
} from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { homedir } from 'node:os'
import { parseArgs } from 'node:util'
import { spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { editConfig } from './installer/config.mjs'

const source = import.meta.dirname
const mac = process.platform === 'darwin'
const binaries = mac ? ['nassimdive-mac'] : ['Nassimdive.exe', 'NassimdiveVision.exe']
const home = homedir()
const base = join(home, '.nassimdive')
const runtime = join(base, 'runtime')
const manifest = join(base, 'installation.json')
const server = { command: 'node', args: [join(runtime, 'scripts', 'mcp.mjs')] }
const stamp = new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomUUID().slice(0, 8)
const backup = (file, id) => file + '.nassimdive-' + id + '.bak'
const archive = (name, id) => join(base, 'backups', name + '-' + id)
const clients = {
  claude: { dir: '.claude', config: '.claude.json' },
  codex: { dir: '.codex', config: '.codex/config.toml' },
  antigravity: { dir: '.gemini/antigravity', config: '.gemini/antigravity/mcp_config.json' },
  cursor: { dir: '.cursor', config: '.cursor/mcp.json' }
}
const usage = 'node install.mjs [--clients auto|all|claude,codex,antigravity,cursor] [--dry-run] [--uninstall]'
const read = file => existsSync(file) ? new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(file)) : ''
const display = file => '~/' + relative(home, file).replaceAll('\\', '/')

function select(value, uninstall, installed) {
  const names = Object.keys(clients)
  if (value === 'all') return names
  if (value === 'auto') return names.filter(name => uninstall ? !!installed[name] :
    existsSync(join(home, clients[name].dir)) || existsSync(join(home, clients[name].config)))
  const selected = [...new Set(value.split(',').map(name => name.trim().toLowerCase()))]
  if (selected.some(name => !names.includes(name))) throw Error(usage)
  return selected
}

function build() {
  const [shell, args] = mac ? ['/bin/sh', [join(source, 'scripts', 'build-mac.sh'), '--if-changed']] :
    [join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(source, 'scripts', 'build.ps1')]]
  const result = spawnSync(shell, args,
    { cwd: source, windowsHide: true, stdio: ['ignore', 'ignore', 'inherit'] })
  if (result.error) throw result.error
  if (result.status !== 0) throw Error('Build failed. Run npm run build' + (mac ? ':mac' : '') + ' for details.')
  for (const name of binaries) {
    const stat = lstatSync(join(source, 'scripts', name))
    if (!stat.isFile() || !stat.size) throw Error('Missing build output ' + name)
  }
}

// Never copy caches, development files, local models, or client configuration.
function stage(target, skill) {
  const groups = [['agents', '.yaml'], ['references', '.md']]
  const files = ['SKILL.md']
  if (!skill) {
    groups.push(['scripts', '.mjs'], ['routines', '.json'])
    files.push(...binaries.map(name => 'scripts/' + name), 'LICENSE')
  }
  for (const [folder, ext] of groups) {
    for (const file of readdirSync(join(source, folder))) {
      if (file.endsWith(ext) && !file.startsWith('.')) files.push(join(folder, file))
    }
  }
  for (const file of files) {
    mkdirSync(dirname(join(target, file)), { recursive: true })
    copyFileSync(join(source, file), join(target, file))
  }
}

// Only discard a directory if it still matches the files we installed.
function fingerprint(root) {
  const hash = createHash('sha256')
  function visit(path) {
    const stat = lstatSync(path)
    if (stat.isSymbolicLink()) throw Error('Refusing to replace a linked path at ' + display(path))
    hash.update(JSON.stringify([relative(root, path), stat.isDirectory() ? null : stat.size]))
    if (stat.isDirectory()) for (const name of readdirSync(path).sort()) visit(join(path, name))
    else hash.update(readFileSync(path))
  }
  visit(root)
  return hash.digest('hex')
}

function replace(file, data) {
  const temp = file + '.' + randomUUID() + '.tmp'
  try {
    writeFileSync(temp, data, { flag: 'wx', mode: 0o600 })
    renameSync(temp, file)
  } finally { rmSync(temp, { force: true }) }
}

function loadState() {
  if (!existsSync(manifest)) return { version: 1, clients: {} }
  const state = JSON.parse(read(manifest))
  if (state?.version !== 1 || !state.clients || typeof state.clients !== 'object' ||
      Object.keys(state.clients).some(name => !Object.hasOwn(clients, name))) throw Error('Invalid installation record.')
  for (const item of [state.runtime, ...Object.values(state.clients)]) {
    for (const id of [item?.original, item?.configBackup]) {
      if (id && !/^[0-9TZ-]+-[a-f0-9]{8}$/.test(id)) throw Error('Invalid backup reference.')
    }
  }
  return state
}

function planConfig(name, record, uninstall) {
  const file = join(home, clients[name].config)
  const exists = existsSync(file)
  if (exists && !lstatSync(file).isFile()) throw Error('Expected a regular file at ' + display(file))
  if (uninstall && (!exists || record.unchanged)) return
  const before = read(file)
  let previous
  if (uninstall) {
    previous = ''
    if (record.configBackup) {
      const original = backup(file, record.configBackup)
      if (!existsSync(original)) throw Error('Missing original backup ' + display(original))
      previous = read(original)
    }
  }
  let after
  try { after = editConfig(name, before, server, previous) }
  catch (error) { throw Error(display(file) + ' — ' + error.message) }
  if (!record.installed) {
    record.unchanged = before === after
    if (exists && !record.unchanged) record.configBackup = stamp
  }
  if (before === after) return
  return undo => {
    mkdirSync(dirname(file), { recursive: true })
    if (existsSync(file) !== exists || read(file) !== before) throw Error('Config changed during install. Retry.')
    if (exists) {
      writeFileSync(backup(file, stamp), before, { flag: 'wx', mode: 0o600 })
      console.log('Backup ' + display(backup(file, stamp)))
    }
    replace(file, after)
    undo.push(() => exists ? replace(file, before) : rmSync(file))
  }
}

function apply(state, names, uninstall, removeRuntime) {
  const edits = []
  const folders = []
  for (const name of names) {
    const record = state.clients[name] ??= {}
    edits.push(planConfig(name, record, uninstall))
    if (name !== 'cursor') folders.push([name, join(home, clients[name].dir, 'skills', 'nassimdive'), record])
    if (uninstall) delete state.clients[name]
    else record.installed = true
  }
  if (!uninstall || removeRuntime) folders.unshift(['runtime', runtime, state.runtime ??= {}])
  if (!uninstall) build()
  mkdirSync(base, { recursive: true })
  const temp = mkdtempSync(join(base, '.install-'))
  const undo = []
  let cleanup = true
  function move(from, to) {
    mkdirSync(dirname(to), { recursive: true })
    renameSync(from, to)
    undo.push(() => renameSync(to, from))
  }
  try {
    for (const [name, path, record] of folders) {
      const fresh = join(temp, name)
      if (!uninstall) stage(fresh, name !== 'runtime')
      if (existsSync(path)) {
        if (record.hash === fingerprint(path)) move(path, fresh + '-old')
        else {
          move(path, archive(name, stamp))
          console.log('Preserved existing files in ' + display(archive(name, stamp)))
          if (!record.hash) record.original = stamp
        }
      }
      if (!uninstall) {
        record.hash = fingerprint(fresh)
        move(fresh, path)
      } else if (record.original) move(archive(name, record.original), path)
    }
    for (const edit of edits) edit?.(undo)
    if (removeRuntime) rmSync(manifest)
    else replace(manifest, JSON.stringify(state, null, 2) + '\n')
  } catch (error) {
    for (const revert of undo.reverse()) {
      try { revert() } catch { cleanup = false }
    }
    if (!cleanup) console.error('Rollback incomplete. Keep the backups and ' + display(temp))
    throw error
  } finally {
    if (cleanup) rmSync(temp, { recursive: true, force: true })
  }
}

function main() {
  const { values } = parseArgs({ options: {
    clients: { type: 'string', default: 'auto' }, 'dry-run': { type: 'boolean' },
    uninstall: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }
  } })
  if (values.help) return console.log(usage)
  if (Number(process.versions.node.split('.')[0]) < 22) throw Error('Use Node.js 22 or newer.')
  const dry = values['dry-run'], uninstall = values.uninstall
  const state = loadState()
  const names = select(values.clients, uninstall, state.clients).filter(name => !uninstall || state.clients[name])
  const removeRuntime = uninstall && Object.keys(state.clients).every(name => names.includes(name))
  if (uninstall && (!state.runtime || (!names.length && (!removeRuntime || !['all', 'auto'].includes(values.clients))))) {
    console.log('No managed installation matches.')
    return
  }
  if (dry) console.log('Dry run — no builds, backups or file changes.')
  else {
    if (!mac && (process.platform !== 'win32' || process.arch !== 'x64')) throw Error('Use 64-bit Node.js on Windows x64, or macOS 14 or later.')
    apply(state, names, uninstall, removeRuntime)
  }
  if (!uninstall) console.log((dry ? 'Would build and install' : 'Built and installed') + ' ' + binaries.join(' and ') + ' in ~/.nassimdive/runtime')
  if (removeRuntime) console.log((dry ? 'Would remove' : 'Removed') + ' the managed runtime.')
  for (const name of names) {
    const client = clients[name]
    console.log((dry ? (uninstall ? 'Would remove' : 'Would install') : (uninstall ? 'Removed' : 'Installed')) +
      ' ' + name + ' — ~/' + client.config + (name === 'cursor' ? '' : ' + ~/' + client.dir + '/skills/nassimdive'))
  }
  if (!names.length && !uninstall) console.log('No supported clients detected. Use --clients or the JSON below.')
  if (names.length) console.log((dry ? 'After changes, restart' : 'Restart') + ' your clients. T3 Code picks up MCP servers from its configured providers.')
  if (!uninstall) console.log('Other MCP clients\n{\n  "mcpServers": {\n    "nassimdive": ' + JSON.stringify(server) + '\n  }\n}')
}

try { main() } catch (error) {
  console.error('Nassimdive: ' + error.message)
  process.exitCode = 1
}
