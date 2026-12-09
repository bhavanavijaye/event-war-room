// Serverless proxy for Groq (free tier). Key stays on the server.
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const prompt = req.body && req.body.prompt;
  if (typeof prompt !== "string" || prompt.length < 10 || prompt.length > 8000)
    return res.status(400).json({ error: "Bad prompt" });
  if (!process.env.GROQ_API_KEY)
    return res.status(500).json({ error: "GROQ_API_KEY not set in Vercel" });

  const make = (json) => JSON.stringify({
    model: MODEL,
    temperature: 0.4,
    max_completion_tokens: 4000,
    ...(MODEL.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
    ...(json ? { response_format: { type: "json_object" } } : {}),
    messages: [
      { role: "system", content: "You are one agent in an event-planning team. Reply with ONLY a valid JSON object, no prose, no markdown fences." },
      { role: "user", content: prompt },
    ],
  });

  try {
    let json = true;
    for (let i = 0; i < 3; i++) {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + process.env.GROQ_API_KEY },
        body: make(json),
      });
      if (r.status === 429 && i < 2) { await new Promise(t => setTimeout(t, 2500 * (i + 1))); continue; }
      const d = await r.json();
      if (r.status === 400 && json && i < 2) { json = false; continue; } // retry without JSON mode
      if (!r.ok) return res.status(502).json({ error: (d.error && d.error.message) || "Groq error" });
      return res.status(200).json({ text: d.choices[0].message.content || "" });
    }
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
};
module.exports.config = { maxDuration: 60 };
