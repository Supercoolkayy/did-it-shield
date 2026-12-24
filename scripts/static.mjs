import { writeFile, readFile } from 'node:fs/promises'
import { notices } from './licences.mjs'
await writeFile('dist/THIRD-PARTY.txt', await notices())
const html = await readFile('dist/index.html', 'utf8')
const csp =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; font-src data:; connect-src https://bsc-dataseed.bnbchain.org; form-action 'none'; base-uri 'none'"
await writeFile(
  'dist/index.html',
  html.replace(
    '<head>',
    () => '<head>\n  <meta http-equiv="Content-Security-Policy" content="' + csp + '">',
  ),
)
