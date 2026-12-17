import { app } from '../src/app.js'

export default function handler(req, res) {
  if (!req.url) req.url = '/'
  return app(req, res)
}
