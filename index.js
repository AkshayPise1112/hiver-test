import express from "express";
import dotenv from "dotenv";
import { generateSuggestedReply } from "./src/generateReply.js";
import { formatGeminiError } from "./src/formatError.js";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    message: "Hiver Email AI — suggested reply system",
    endpoints: {
      "POST /generate-reply": "Generate a suggested reply for an incoming email",
    },
  });
});

app.post("/generate-reply", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "email field required" });

    const { reply, examplesUsed } = await generateSuggestedReply(email);
    res.json({ reply, examplesUsed });
  } catch (err) {
    res.status(500).json({ error: formatGeminiError(err) });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
