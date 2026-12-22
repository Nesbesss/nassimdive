// Keep unrelated settings intact. Only standard local stdio entries are managed.
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value) && !JSON.isRawJSON?.(value)
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const changed = () => { throw Error('The nassimdive launch command changed. Check it before uninstalling.') }

function parseJSON(text) {
  let config
  try {
    config = JSON.parse(text || '{}', (_, value, context) =>
      typeof value === 'number' && context?.source && JSON.rawJSON ? JSON.rawJSON(context.source) : value)
  } catch {
    throw Error('Expected valid JSON. Check the file for comments or trailing commas.')
  }
  if (!object(config) || ('mcpServers' in config && !object(config.mcpServers)) ||
      (config.mcpServers && 'nassimdive' in config.mcpServers && !object(config.mcpServers.nassimdive))) {
    throw Error('Unexpected MCP configuration shape.')
  }
  return config
}

function editJSON(text, server, previous) {
  const config = parseJSON(text)
  const entry = config.mcpServers?.nassimdive
  if (previous === undefined) {
    if (entry?.url || entry?.serverUrl || (entry?.type && entry.type !== 'stdio')) {
      throw Error('A remote server already uses the name nassimdive.')
    }
    config.mcpServers ??= {}
    const merged = { ...entry, ...server }
    if (equal(entry, merged)) return text
    config.mcpServers.nassimdive = merged
  } else {
    if (!entry) return text
    if (entry.command !== server.command || !equal(entry.args, server.args)) changed()
    const original = parseJSON(previous)
    const prior = original.mcpServers?.nassimdive
    for (const key of ['command', 'args']) {
      if (prior && key in prior) entry[key] = prior[key]
      else delete entry[key]
    }
    if (!prior && !Object.keys(entry).length) delete config.mcpServers.nassimdive
    if (!original.mcpServers && !Object.keys(config.mcpServers).length) delete config.mcpServers
  }
  return JSON.stringify(config, null, 2).replaceAll('\n', text.includes('\r\n') ? '\r\n' : '\n') + '\n'
}

// Index just the launch fields. Leave comments, custom settings, [..env],
// and every other table in place. Refuse ambiguous syntax before writing.
function codexTable(text) {
  const unsupported = () => { throw Error('Use a standard [mcp_servers.nassimdive] TOML table with command and args.') }
  const lines = text.split(/(?<=\n)/)
  // A multiline instruction can contain a literal example of the server
  // table. Skip its contents so the example never becomes an edit target.
  let delimiter
  const visible = lines.map(line => {
    const hidden = !!delimiter
    for (let i = 0; i < line.length; i++) {
      if (delimiter) {
        if (delimiter[0] === '"' && line[i] === '\\') i++
        else if (line.startsWith(delimiter, i)) {
          i += delimiter.length - 1
          delimiter = undefined
        }
      } else if (line[i] === '#') break
      else if (line[i] === '"' || line[i] === "'") {
        delimiter = line.startsWith(line[i].repeat(3), i) ? line[i].repeat(3) : line[i]
        i += delimiter.length - 1
      }
    }
    if (delimiter?.length === 1) unsupported()
    return hidden ? '' : line.trim()
  })
  if (delimiter) unsupported()
  const fields = {}
  let start = -1, end = lines.length
  let parent = false
  for (let i = 0; i < lines.length; i++) {
    const line = visible[i]
    if (!line || line.startsWith('#')) continue
    if (line.startsWith('[')) {
      if (start >= 0) { end = i; break }
      const key = line.split('#')[0].replace(/(["'])(mcp_servers|nassimdive)\1/g, '$2').replace(/\s/g, '')
      if (key === '[mcp_servers.nassimdive]') start = i
      else if (key === '[[mcp_servers.nassimdive]]') unsupported()
      parent = key === '[mcp_servers]'
      continue
    }
    const key = line.split('=')[0].replace(/["'\s]/g, '')
    if (/^mcp_servers(?:\.nassimdive(?:\.|$)|$)/.test(key) || (parent && /^nassimdive(?:\.|$)/.test(key))) unsupported()
    if (start < 0) continue
    if (key === 'url') unsupported()
    if (!['command', 'args'].includes(key)) continue
    if (/"""|'''/.test(line)) unsupported()
    if (fields[key]) unsupported()
    const first = i
    if (key === 'args') {
      if (!/^\s*\[/.test(line.slice(line.indexOf('=') + 1))) unsupported()
      // A closing bracket inside a quoted path or comment is not a terminator.
      while (!/\]\s*$/.test(lines[i].replace(/"(?:\\.|[^"\\])*"|'[^']*'|#.*/g, ''))) {
        if (++i === lines.length || /^\s*\[|"""|'''/.test(lines[i])) unsupported()
      }
    }
    fields[key] = { first, last: i, raw: lines.slice(first, i + 1).join('') }
  }
  return { lines, start, end, fields }
}

function editToml(text, server, previous) {
  const { lines, start, end, fields } = codexTable(text)
  const nl = text.includes('\r\n') ? '\r\n' : '\n'
  const desired = Object.entries(server).map(([key, value]) => [key, key + ' = ' + JSON.stringify(value)])
  if (start < 0) {
    if (previous !== undefined) return text
    const sep = text && !text.endsWith('\n') ? nl : ''
    return text + sep + '[mcp_servers.nassimdive]' + nl + desired.map(([, row]) => row + nl).join('')
  }
  const old = previous === undefined ? null : codexTable(previous)
  const add = []
  for (const [key, row] of desired) {
    const field = fields[key]
    if (old && field?.raw.trim() !== row) changed()
    const replacement = old ? old.fields[key]?.raw ?? '' : row + nl
    if (field) {
      lines.fill('', field.first, field.last + 1)
      lines[field.first] = replacement
    } else add.push(replacement)
  }
  if (old?.start === -1 && !lines.slice(start + 1, end).join('').trim()) lines[start] = ''
  if (add.length && !lines[start].endsWith('\n')) lines[start] += nl
  lines.splice(start + 1, 0, ...add)
  return lines.join('')
}

export function editConfig(name, text, server, previous) {
  const bom = text.startsWith('\uFEFF') ? '\uFEFF' : ''
  const edit = name === 'codex' ? editToml : editJSON
  return bom + edit(text.slice(bom.length), server, previous?.replace(/^\uFEFF/, ''))
}
