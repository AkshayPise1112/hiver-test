import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
dotenv.config();

export const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function askGemini(prompt, model = "gemini-2.5-flash") {
  const response = await client.models.generateContent({
    model,
    contents: prompt,
  });
  return response.text;
}