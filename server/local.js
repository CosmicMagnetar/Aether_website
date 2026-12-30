// npm run local: starts the island (Vite, http://localhost:5173) and the admin
// panel (http://127.0.0.1:5174) together. Ctrl+C stops both.
import { spawn } from 'node:child_process'
const run = (cmd, args) => spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' })
const procs = [run('npx', ['vite']), run('node', ['server/admin-server.js'])]
const stop = () => { procs.forEach((p) => p.kill()); process.exit() }
process.on('SIGINT', stop); process.on('SIGTERM', stop)
