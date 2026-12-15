import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * The deploy folder served on this machine as the host serves it online (ATLAS-523, the dev, 2026-12-03: « je veux le
 * site comme s'il était en ligne »): what the site relies on of Netlify and nothing else — its pretty URLs, the rules of
 * `_headers` (the domain's Content-Security-Policy among them; each page's own policy travels in its HTML, so an
 * inline script a page does not allow fails here as it would online), the rewrites of `_redirects` (a path no file
 * answers, sent the page a rule names — the map's address, ATLAS-618) and real 404s. Not a host: no compression, no
 * redirect, no cache of its own.
 *
 * Run after `pnpm assemble:site`, by `pnpm preview:site`, which builds and assembles first.
 */

/** The port it listens on, unless one is given. */
export const DEFAULT_PORT = 8888

/** One rule of `_headers`: a path, `*` standing for anything, and the headers sent for it. */
export interface HeaderRule {
  /** The path, as written: `/*`, `/atlas/heightmaps/*`. */
  readonly pattern: string
  /** The headers, name and value, in their order. */
  readonly headers: readonly (readonly [string, string])[]
}

/** One rewrite of `_redirects`: a path, `:name` standing for one segment, answered by a file with a 200. */
export interface RewriteRule {
  /** The path, as written: `/atlas/:year`. */
  readonly from: string
  /** The file that answers it: `/atlas/index.html`. */
  readonly to: string
}

/** The content types of the files the site serves. */
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.bin': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8',
}

/**
 * Read `_headers` as Netlify does: a path at the start of a line, then its headers indented under it, one `Name: value`
 * a line; blank lines and comments aside.
 * @param text - the file
 * @returns its rules, in their order
 */
export function readHeaderRules(text: string): HeaderRule[] {
  const rules: { pattern: string; headers: [string, string][] }[] = []
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (trimmed === '' || trimmed.startsWith('#')) continue
    if (!/^\s/.test(line)) {
      rules.push({ pattern: trimmed, headers: [] })
      continue
    }
    const at = trimmed.indexOf(':')
    const rule = rules.at(-1)
    if (at < 0 || rule === undefined)
      throw new Error(`[Site] _headers: a line no rule or no header owns: « ${trimmed} »`)
    rule.headers.push([trimmed.slice(0, at).trim(), trimmed.slice(at + 1).trim()])
  }
  return rules
}

/**
 * Whether a rule's path covers a path.
 * @param pattern - the rule's path, `*` standing for anything
 * @param path - the path asked
 * @returns whether it does
 */
export function ruleCovers(pattern: string, path: string): boolean {
  const escaped = pattern.replaceAll(/[.+?^${}()|[\]\\]/g, String.raw`\$&`).replaceAll('*', '.*')
  return new RegExp(`^${escaped}$`).test(path)
}

/**
 * The headers a path is sent: every rule that covers it, in their order, a later one overriding an earlier one's header.
 * @param rules - the rules of `_headers`
 * @param path - the path asked
 * @returns the headers
 */
export function headersFor(rules: readonly HeaderRule[], path: string): Map<string, string> {
  const headers = new Map<string, string>()
  for (const rule of rules) {
    if (!ruleCovers(rule.pattern, path)) continue
    for (const [name, value] of rule.headers) headers.set(name, value)
  }
  return headers
}

/**
 * Read the rewrites of `_redirects`: `from to 200` a line; comments, blank lines and any other status aside — the site
 * writes no redirect.
 * @param text - the file
 * @returns its rewrites, in their order
 */
export function readRewrites(text: string): RewriteRule[] {
  return text.split('\n').flatMap((line): RewriteRule[] => {
    const [from, to, status] = line.trim().split(/\s+/)
    return from?.startsWith('/') === true && to !== undefined && status === '200'
      ? [{ from, to }]
      : []
  })
}

/**
 * The file a rewrite sends a path to, as Netlify reads its placeholders: `:name` is one segment, nothing deeper.
 * @param rules - the rewrites
 * @param path - the path asked
 * @returns the rule's file, or `null` when none covers the path
 */
export function rewriteFor(rules: readonly RewriteRule[], path: string): string | null {
  const asked = path.replace(/\/$/, '').split('/')
  for (const rule of rules) {
    const pattern = rule.from.split('/')
    if (
      pattern.length === asked.length &&
      pattern.every((part, i) => (part.startsWith(':') ? asked[i] !== '' : part === asked[i]))
    )
      return rule.to
  }
  return null
}

/**
 * The file a path is answered with, as Netlify's pretty URLs find it: the file itself, else the folder's `index.html`,
 * else the path with `.html`. Never a file outside the folder.
 * @param root - the deploy folder
 * @param path - the path asked, as the browser sends it
 * @returns the file, or `null` when none answers it
 * @throws {URIError} when the path's escapes cannot be decoded
 */
export function fileFor(root: string, path: string): string | null {
  const folder = resolve(root)
  const asked = resolve(folder, `.${decodeURIComponent(path)}`)
  if (asked !== folder && !asked.startsWith(`${folder}${sep}`)) return null
  for (const candidate of [asked, join(asked, 'index.html'), `${asked}.html`]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
  }
  return null
}

/**
 * Serve the deploy folder, on this machine only (review SEC-001).
 * @param root - the deploy folder
 * @param port - the port
 * @returns the server, listening
 */
export function serve(root: string, port: number) {
  const headersFile = join(root, '_headers')
  const rules = existsSync(headersFile) ? readHeaderRules(readFileSync(headersFile, 'utf8')) : []
  const redirectsFile = join(root, '_redirects')
  const rewrites = existsSync(redirectsFile)
    ? readRewrites(readFileSync(redirectsFile, 'utf8'))
    : []
  return createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname
    for (const [name, value] of headersFor(rules, path)) response.setHeader(name, value)
    let file: string | null
    try {
      // A file first; a rewrite only where none answers, as Netlify does without `!`.
      file = fileFor(root, path)
      const rewritten = file === null ? rewriteFor(rewrites, path) : null
      if (rewritten !== null) file = fileFor(root, rewritten)
    } catch (error) {
      // A path whose escapes cannot be decoded (`/%`): refused and said, never a crash of the server (review SEC-001).
      console.warn(`[Site] a path that cannot be read: ${path}`, error)
      response.statusCode = 400
      response.setHeader('Content-Type', 'text/plain; charset=utf-8')
      response.end(`400 — a path that cannot be read: ${path}`)
      return
    }
    if (file === null) {
      response.statusCode = 404
      response.setHeader('Content-Type', 'text/plain; charset=utf-8')
      response.end(`404 — nothing at ${path}`)
      return
    }
    response.setHeader('Content-Type', CONTENT_TYPES[extname(file)] ?? 'application/octet-stream')
    createReadStream(file).pipe(response)
  }).listen(port, '127.0.0.1')
}

/* Run as a script: the repository's `site-dist/`, on the port given or the default. */
if (import.meta.main) {
  const root = fileURLToPath(new URL('../../../site-dist', import.meta.url))
  if (!existsSync(root)) throw new Error('[Site] no deploy folder: run `pnpm assemble:site` first')
  const port = Number(process.argv[2] ?? DEFAULT_PORT)
  serve(root, port)
  console.warn(`[Site] the deploy folder served as online: http://localhost:${String(port)}/`)
}
