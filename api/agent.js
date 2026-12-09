// Serverless proxy: keeps your Anthropic key on the server, never in the browser.
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const prompt = req.body && req.body.prompt;
  if (typeof prompt !== "string" || prompt.length < 10 || prompt.length > 8000)
    return res.status(400).json({ error: "Bad prompt" });
  if (!process.env.ANTHROPIC_API_KEY)
    return res.status(500).json({ error: "ANTHROPIC_API_KEY not set in Vercel" });
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.CLAUDE_MODEL || "claude-haiku-5-5",
        max_tokens: 2500,
        system: "You are one agent in an event-planning team. Reply with ONLY valid JSON, no prose, no markdown fences.",
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const d = await r.json();
    if (!r.ok) return res.status(502).json({ error: (d.error && d.error.message) || "Upstream error" });
    res.status(200).json({ text: d.content.map(c => c.text || "").join("") });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
};
module.exports.config = { maxDuration: 60 };
