export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Server API key is not configured." });
  }

  const { tasks, startTime } = req.body || {};
  if (!tasks || typeof tasks !== "string" || tasks.trim().length === 0) {
    return res.status(400).json({ error: "Please provide at least one task." });
  }

  // Keep input reasonable so nobody abuses your free quota
  const cleanTasks = tasks.trim().slice(0, 600);
  const safeStart = startTime || "09:00";

  const prompt =
    "You are a productivity planner. Arrange these tasks into a logical daily schedule starting at " +
    safeStart +
    ' (24-hour format HH:MM). Estimate realistic durations if missing, include short 10-15 min breaks after heavy focus blocks, and return ONLY a valid JSON array with no markdown formatting. Format: [{"start":"09:00","end":"10:00","task":"Task description"}]. Tasks: ' +
    cleanTasks;

  const base = "https://generativelanguage." + "googleapis.com";
  const path = "/v1beta/models/gemini-3.5-flash-lite:generateContent?key=";

  try {
    const response = await fetch(base + path + apiKey, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });

    const data = await response.json();
    if (data.error) {
      return res.status(500).json({ error: data.error.message });
    }

    let replyText = data.candidates[0].content.parts[0].text;
    replyText = replyText.slice(replyText.indexOf("["), replyText.lastIndexOf("]") + 1);
    const plan = JSON.parse(replyText);

    return res.status(200).json({ plan });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
