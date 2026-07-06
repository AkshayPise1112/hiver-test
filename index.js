import express from "express";
import dotenv from "dotenv";
import { askGemini } from "./src/geminiClient.js";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Health check
app.get("/", (req, res) => {
  res.send("Hiver Email AI is running.");
});

// Generate a reply for a given email
app.post("/generate-reply", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "email field required" });

    const prompt = `Write a professional, empathetic, concise customer support reply to this email:\n\n${email}`;
    const reply = await askGemini(prompt);
    res.json({ reply });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});