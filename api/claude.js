/**
 * Server-side proxy for Claude API calls.
 * CLAUDE_API_KEY lives only in this function's environment — never in a VITE_-prefixed
 * var, which Vite would otherwise inline into the client bundle and expose to anyone
 * who opens devtools on the deployed site.
 */
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.CLAUDE_API_KEY
  if (!apiKey) {
    return res.status(503).json({ error: 'AI features are not configured on this deployment' })
  }

  const { model, max_tokens, system, messages } = req.body || {}
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages is required' })
  }

  try {
    const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: model || 'claude-sonnet-4-20250514',
        max_tokens: Math.min(max_tokens || 400, 1000),
        system,
        messages,
      }),
    })

    const data = await anthropicRes.json()
    return res.status(anthropicRes.status).json(data)
  } catch (err) {
    return res.status(502).json({ error: 'Failed to reach Claude API' })
  }
}
