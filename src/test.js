import { askGemini } from "./geminiClient.js";

const result = await askGemini("Say 'API key works' if you can read this.");
console.log(result);