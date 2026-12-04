'use strict'

const fs = require('node:fs')
const file = process.argv[2]
if (!file) throw new Error('Usage: node patch-api.js <index.js>')

let source = fs.readFileSync(file, 'utf8')
const marker = 'Kelo ID proof issuer. This route is server-to-server only.'
const existingAt = source.indexOf(marker)

// Older Kelo builds inserted this block immediately after app creation,
// before compression(). Remove that exact block so it can be reinstalled
// at the correct point in the upstream middleware stack.
if (existingAt !== -1) {
  const lineStart = source.lastIndexOf('\n', existingAt) + 1
  const handlerStart = source.indexOf("app.post('/kelo-id/login-proof'", existingAt)
  const blockEnd = handlerStart === -1 ? -1 : source.indexOf('    })', handlerStart)
  if (blockEnd === -1) {
    throw new Error('Found an existing Kelo proof route but could not safely locate its end. Refusing to modify the PDS.')
  }
  let afterBlock = blockEnd + '    })'.length
  if (source[afterBlock] === '\r') afterBlock++
  if (source[afterBlock] === '\n') afterBlock++
  source = source.slice(0, lineStart) + source.slice(afterBlock)
}

const appAnchor = /const app = (?:\(0,\s*express_1\.default\)|express_1\.default|express)\(\);/g
const appMatches = [...source.matchAll(appAnchor)]
if (appMatches.length !== 1) {
  throw new Error('Expected exactly one PDS Express app initializer; found ' + appMatches.length + '. Refusing to patch unknown PDS build.')
}

// In PDS 0.4.219, compression() wraps res.write/res.end. The Kelo HTML
// transformer MUST be registered after compression() so it sees plain HTML,
// and before authRoutes so it can intercept the native OAuth page.
const compressionAnchor = /app\.use\(\s*(?:\(0,\s*)?[\w$]*compression[\w$]*\.default\)?\(\)\s*\);/g
const compressionMatches = [...source.matchAll(compressionAnchor)]
if (compressionMatches.length !== 1) {
  throw new Error('Expected exactly one compiled PDS compression middleware mount; found ' + compressionMatches.length + '. Refusing to guess middleware order.')
}

const authAnchor = /app\.use\(\s*(?:\(0,\s*)?[\w$]*auth[\w$]*\.createRouter\)?\s*\(ctx\)\s*\)\s*;/g
const authMatches = [...source.matchAll(authAnchor)]
if (authMatches.length !== 1) {
  throw new Error('Expected exactly one PDS OAuth/auth router mount; found ' + authMatches.length + '. Refusing to guess middleware order.')
}

const compressionEnd = compressionMatches[0].index + compressionMatches[0][0].length
if (compressionEnd >= authMatches[0].index) {
  throw new Error('Unexpected PDS middleware order: compression() must precede authRoutes.')
}

const landingPage = "<!doctype html>\n<html lang=\"fr\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"theme-color\" content=\"#f7f8fc\">\n<meta name=\"description\" content=\"Kelo PDS — infrastructure personnelle et fédérée de Kelo Social, propulsée par AT Protocol.\">\n<title>Kelo PDS — Infrastructure Kelo Social</title>\n<link rel=\"icon\" href=\"https://kelosocial.sirv.com/logo.png\">\n<style>\n:root{color-scheme:light;--ink:#172033;--muted:#667085;--blue:#2563eb;--violet:#8b5cf6;--line:#e6eaf2}\n*{box-sizing:border-box}\nhtml{min-height:100%;background:#f7f8fc}\nbody{margin:0;min-height:100vh;padding:28px 22px;display:flex;flex-direction:column;justify-content:center;align-items:center;color:var(--ink);font:16px/1.6 Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif;background:radial-gradient(ellipse at 12% 8%,#e9efff 0,transparent 36%),radial-gradient(ellipse at 92% 92%,#f0eaff 0,transparent 34%),#f7f8fc}\nmain{width:min(100%,1000px);margin:auto}\nheader{display:flex;align-items:center;gap:13px;margin:0 0 42px}\n.logo{width:52px;height:52px;object-fit:contain;border-radius:16px;filter:drop-shadow(0 8px 18px #315df522)}\n.brand{font-size:20px;font-weight:850;letter-spacing:-.045em;line-height:1.15}\n.brand span{display:block;margin-top:5px;color:var(--muted);font-size:11px;font-weight:750;letter-spacing:.14em;text-transform:uppercase}\n.hero{display:grid;grid-template-columns:1.15fr .85fr;gap:clamp(28px,6vw,76px);align-items:center}\n.eyebrow{display:inline-flex;align-items:center;gap:9px;color:#4f55c9;font-size:12px;font-weight:800;letter-spacing:.13em;text-transform:uppercase}\n.eyebrow:before{content:\"\";width:22px;height:2px;border-radius:9px;background:linear-gradient(90deg,var(--blue),var(--violet))}\nh1{max-width:620px;margin:17px 0 18px;font-size:clamp(36px,6vw,62px);line-height:1.02;letter-spacing:-.065em;font-weight:850}\nh1 em{font-style:normal;background:linear-gradient(100deg,var(--blue),var(--violet));background-clip:text;-webkit-background-clip:text;color:transparent}\n.lead{max-width:560px;margin:0;color:var(--muted);font-size:clamp(16px,1.8vw,18px)}\n.card{padding:27px;background:#ffffffd9;border:1px solid #e6eaf2;border-radius:24px;box-shadow:0 24px 70px #17203312,0 3px 12px #17203308;backdrop-filter:blur(14px)}\n.card-label{margin-bottom:14px;color:#77839a;font-size:11px;font-weight:850;letter-spacing:.12em;text-transform:uppercase}\n.status{display:flex;align-items:center;gap:10px;padding:13px 14px;border:1px solid #dcefe5;border-radius:14px;background:#f3fbf6;color:#176b45;font-size:14px;font-weight:750}\n.dot{width:9px;height:9px;flex:none;border-radius:50%;background:#16a36a;box-shadow:0 0 0 4px #16a36a1c}\n.card p{margin:16px 0 0;color:var(--muted);font-size:13px}\n.links{display:grid;gap:10px;margin-top:22px}\na.link{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 15px;border:1px solid var(--line);border-radius:13px;background:#fff;color:#344064;font-size:14px;font-weight:750;text-decoration:none;transition:transform .16s ease,border-color .16s ease,box-shadow .16s ease}\na.link:hover{transform:translateY(-2px);border-color:#c9d2fa;box-shadow:0 8px 22px #315df512}\na.link span:last-child{color:#6974db;font-size:18px}\nfooter{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-top:54px;padding-top:18px;border-top:1px solid #e5e9f1;color:#8791a4;font-size:12px}\nfooter a{color:#6874d9;text-decoration:none;font-weight:700}\n@media(max-width:720px){body{padding:22px 18px}.hero{grid-template-columns:1fr;gap:28px}header{margin-bottom:32px}.card{padding:22px}footer{margin-top:34px}}\n@media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important}}\n</style>\n</head>\n<body>\n<main>\n<header>\n<img class=\"logo\" src=\"https://kelosocial.sirv.com/logo.png\" alt=\"Logo Kelo Social\" width=\"52\" height=\"52\">\n<div class=\"brand\">KELO SOCIAL<span>Personal Data Server · AT Protocol</span></div>\n</header>\n<section class=\"hero\" aria-labelledby=\"title\">\n<div>\n<div class=\"eyebrow\">Infrastructure officielle</div>\n<h1>Vos données.<br><em>Votre réseau.</em></h1>\n<p class=\"lead\">Kelo PDS est le serveur de données personnel de Kelo Social. Il héberge les identités et les dépôts des comptes Kelo sur AT Protocol et permet leur interopérabilité avec le réseau fédéré.</p>\n</div>\n<aside class=\"card\">\n<div class=\"card-label\">État du service</div>\n<div class=\"status\"><span class=\"dot\" aria-hidden=\"true\"></span>Point d’accès public Kelo PDS</div>\n<p>Cette adresse correspond à l’infrastructure du réseau. Pour utiliser Kelo Social, découvrir le projet ou obtenir de l’aide, retrouvez les accès officiels ci-dessous.</p>\n<nav class=\"links\" aria-label=\"Liens utiles\">\n<a class=\"link\" href=\"https://kelosocial.eu/\"><span>Découvrir Kelo Social</span><span aria-hidden=\"true\">↗</span></a>\n<a class=\"link\" href=\"https://help.kelosocial.eu/\"><span>Centre d’aide</span><span aria-hidden=\"true\">↗</span></a>\n<a class=\"link\" href=\"/xrpc/_health\"><span>État technique du serveur</span><span aria-hidden=\"true\">↗</span></a>\n<a class=\"link\" href=\"https://atproto.com/\"><span>Découvrir AT Protocol</span><span aria-hidden=\"true\">↗</span></a>\n</nav>\n</aside>\n</section>\n<footer><span>© Kelo Social · Kelo PDS</span><span>Propulsé par <a href=\"https://atproto.com/\">AT Protocol</a></span></footer>\n</main>\n</body>\n</html>"\n\nconst route = '\n' + "    // Kelo ID proof issuer. This route is server-to-server only.\n" +
"    app.get('/', (_req, res) => {\n" +
"      res.status(200).type('html').send(" + JSON.stringify(landingPage) + ")\n" +
"    })\n" +
"    const keloExpress = require('express')\n" +
"    const keloCrypto = require('node:crypto')\n" +
"    const keloProof = require('./account-manager/kelo-proof')\n" +
"    const keloProofRate = new Map()\n" +
"    app.use('/kelo-id', keloExpress.json({ limit: '2kb' }))\n" +
"    app.use(require('./kelo-oauth-qr')(ctx))\n" +
"    app.post('/kelo-id/login-proof', async (req, res) => {\n" +
"      res.setHeader('Cache-Control', 'no-store, private')\n" +
"      res.setHeader('Pragma', 'no-cache')\n" +
"      const configuredApiKey = process.env.PDS_KELO_ID_API_KEY\n" +
"      if (!configuredApiKey || configuredApiKey.length < 32 || !process.env.PDS_JWT_SECRET) {\n" +
"        return res.status(503).json({ error: 'Kelo ID proof service is not configured' })\n" +
"      }\n" +
"      const expected = Buffer.from('Bearer ' + configuredApiKey, 'utf8')\n" +
"      const supplied = Buffer.from(String(req.headers.authorization || ''), 'utf8')\n" +
"      if (expected.length !== supplied.length || !keloCrypto.timingSafeEqual(expected, supplied)) {\n" +
"        return res.status(401).json({ error: 'Unauthorized' })\n" +
"      }\n" +
"      const did = typeof req.body?.did === 'string' ? req.body.did.trim() : ''\n" +
"      if (!/^did:(plc|web):[A-Za-z0-9._:%-]+$/.test(did)) {\n" +
"        return res.status(400).json({ error: 'Invalid DID' })\n" +
"      }\n" +
"      const now = Date.now()\n" +
"      const previous = keloProofRate.get(did)\n" +
"      if (previous && now - previous.startedAt < 60000 && previous.count >= 5) {\n" +
"        return res.status(429).json({ error: 'Too many proof requests' })\n" +
"      }\n" +
"      if (!previous || now - previous.startedAt >= 60000) keloProofRate.set(did, { startedAt: now, count: 1 })\n" +
"      else previous.count += 1\n" +
"      try {\n" +
"        const account = await ctx.accountManager.getAccount(did)\n" +
"        if (!account) return res.status(404).json({ error: 'Account not found on this PDS' })\n" +
"        return res.status(200).json(keloProof.issueKeloProof(did))\n" +
"      } catch {\n" +
"        return res.status(503).json({ error: 'Unable to issue Kelo ID proof' })\n" +
"      }\n" +
"    })\n"

source = source.slice(0, compressionEnd) + route + source.slice(compressionEnd)

const installedAt = source.indexOf(marker)
const installedEnd = source.indexOf("app.post('/kelo-id/login-proof'", installedAt)
if (installedAt === -1 || installedEnd === -1 ||
    installedAt <= source.indexOf(compressionMatches[0][0]) ||
    installedAt >= source.indexOf(authMatches[0][0])) {
  throw new Error('Post-patch verification failed: Kelo middleware is not between compression and auth routes.')
}

fs.writeFileSync(file, source)
console.log('Kelo middleware installed after compression() and before native OAuth/auth routes')
