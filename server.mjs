import express from "express";

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static("."));

app.post("/api/gemini", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(501).json({ error: "GEMINI_API_KEY missing on server" });
    }
    const { prompt, model = "gemini-2.5-flash", webSearch = true } = req.body || {};
    if (!prompt) return res.status(400).json({ error: "Missing prompt" });

    const body = { contents: [{ parts: [{ text: String(prompt) }] }] };
    if (webSearch) body.tools = [{ google_search: {} }];

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json(data);

    const candidate = data?.candidates?.[0];
    const text = (candidate?.content?.parts || []).map((p) => p.text).filter(Boolean).join("\n");
    const links = (candidate?.groundingMetadata?.groundingChunks || [])
      .map((c) => c?.web?.uri)
      .filter(Boolean);
    const finalText = links.length
      ? `${text}\n\nSources:\n${[...new Set(links)].map((u) => "- " + u).join("\n")}`
      : text;

    return res.json({ text: finalText, raw: data });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Server error" });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`SILHOMOTION online server on :${port}`));
