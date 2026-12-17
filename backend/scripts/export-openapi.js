import { mkdir, writeFile } from 'node:fs/promises'
import { openapi } from '../src/docs/openapi.js'

const directory = new URL('../dist/', import.meta.url)
await mkdir(directory, { recursive: true })
await writeFile(new URL('tumafresh.openapi.json', directory), JSON.stringify(openapi, null, 2) + '\n')
console.log('Saved dist/tumafresh.openapi.json')
