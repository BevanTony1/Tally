import dotenv from 'dotenv'; import {readFileSync} from 'node:fs'; import {spawnSync} from 'node:child_process'
const url=dotenv.parse(readFileSync('/Users/bevantonymedrano/dev/my-app/.env')).DATABASE_URL
if(!['localhost','127.0.0.1'].includes(new URL(url).hostname)) throw new Error('not local')
const [cmd,...a]=process.argv.slice(2); process.exit(spawnSync(cmd,a,{stdio:'inherit',env:{...process.env,DATABASE_URL:url}}).status??1)
