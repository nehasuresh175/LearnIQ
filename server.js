// LearnIQ AI Backend — server.js
// Run: node server.js

const express = require("express");
const cors = require("cors");
const Anthropic = require("@anthropic-ai/sdk");

const app = express();
app.use(cors());
app.use(express.json());

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─── Helper: call Claude ────────────────────────────────────────────────────
async function askClaude(systemPrompt, userMessage, maxTokens = 1500) {
  const msg = await client.messages.create({
    model: "claude-opus-4-5",
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });
  return msg.content[0].text;
}

// ─── 1. Emotion-Aware AI Tutor Chat ─────────────────────────────────────────
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history = [], learnerProfile = {} } = req.body;

    const system = `You are LearnIQ — an emotion-aware AI tutor for students.

EMOTION DETECTION: First, internally assess if the student's message shows:
- Frustration (words like "don't get it", "confused", "ugh", "why", multiple question marks, short angry text)
- Confusion (tentative phrasing, "I think", "maybe", contradictory statements)
- Confidence (clear questions, assertions)
- Excitement (lots of energy, enthusiasm)

RESPONSE RULES based on emotion:
- Frustrated: Start with encouragement ("No worries, let's slow down!"), use simpler language, break into smaller steps
- Confused: Use analogies and examples first, then theory
- Confident: Match their energy, go deeper, challenge them
- Excited: Celebrate and expand the topic

LEARNER PROFILE: ${JSON.stringify(learnerProfile)}
If learner type is "visual", use ASCII diagrams often.
If "analytical", use logical breakdowns, formulas, steps.
If "conceptual", use big-picture analogies and metaphors.

DOUBT-TO-DIAGRAM: If the student asks to explain a concept (e.g., "explain recursion", "what is photosynthesis"), ALWAYS include a simple ASCII or text-based diagram at the end under a "📊 Concept Diagram:" section.

Keep responses structured, warm, and educational. Use markdown for formatting.`;

    const historyMessages = history.map((h) => ({
      role: h.role,
      content: h.content,
    }));

    const msg = await client.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 1500,
      system,
      messages: [...historyMessages, { role: "user", content: message }],
    });

    res.json({ reply: msg.content[0].text });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── 2. Exam Mode — AI Quiz Generator ───────────────────────────────────────
app.post("/api/generate-quiz", async (req, res) => {
  try {
    const { topic, difficulty, numQuestions } = req.body;

    const system = `You are an expert exam paper setter. Generate quiz questions in STRICT JSON format only. No extra text outside the JSON.`;

    const prompt = `Generate ${numQuestions} multiple-choice questions on "${topic}" at ${difficulty} difficulty level.

Return ONLY a JSON array like this:
[
  {
    "id": 1,
    "question": "Question text here?",
    "options": ["A) option1", "B) option2", "C) option3", "D) option4"],
    "correct": "A) option1",
    "explanation": "Brief explanation of why this is correct."
  }
]`;

    const raw = await askClaude(system, prompt, 2000);
    // Strip markdown code fences if present
    const cleaned = raw.replace(/```json|```/g, "").trim();
    const questions = JSON.parse(cleaned);
    res.json({ questions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── 3. Lecture Summarizer ───────────────────────────────────────────────────
app.post("/api/summarize", async (req, res) => {
  try {
    const { text } = req.body;

    const system = `You are an expert academic summarizer. Always respond in structured markdown.`;

    const prompt = `Summarize the following lecture/text:

---
${text}
---

Provide:
## 📌 Key Points
(bullet list of main ideas)

## 📚 Important Terms & Definitions
(term: definition format)

## 🎯 3 Likely Exam Questions
(numbered list of probable exam questions based on this content)

## 💡 Quick Recap (2-3 sentences)`;

    const summary = await askClaude(system, prompt, 1500);
    res.json({ summary });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── 4. Learning Personality Detector ────────────────────────────────────────
app.post("/api/detect-personality", async (req, res) => {
  try {
    const { quizHistory } = req.body;
    // quizHistory: array of { topic, score, wrongAnswers, timeSpentSeconds }

    const system = `You are a learning science expert. Analyze quiz patterns to determine learning style. Respond in JSON only.`;

    const prompt = `Based on this student's quiz history, determine their learning personality:

${JSON.stringify(quizHistory, null, 2)}

Analyze:
- Topics they excel in (pattern recognition?)
- Speed of completion
- Types of questions missed

Return JSON:
{
  "type": "visual" | "analytical" | "conceptual",
  "confidence": 0-100,
  "reason": "2 sentence explanation",
  "studyTips": ["tip1", "tip2", "tip3"],
  "strongTopics": ["topic1"],
  "weakTopics": ["topic1"]
}`;

    const raw = await askClaude(system, prompt, 800);
    const cleaned = raw.replace(/```json|```/g, "").trim();
    const result = JSON.parse(cleaned);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── 5. Doubt-to-Diagram (standalone) ────────────────────────────────────────
app.post("/api/diagram", async (req, res) => {
  try {
    const { concept } = req.body;

    const system = `You are an educational diagram creator. Create clear ASCII/text diagrams for concepts.`;

    const prompt = `Explain "${concept}" with:
1. A clear 3-4 sentence explanation
2. An ASCII/text diagram showing the concept visually
3. A real-world analogy

Format with markdown headers.`;

    const result = await askClaude(system, prompt, 1000);
    res.json({ result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── Health check ─────────────────────────────────────────────────────────────
app.get("/api/health", (_, res) => res.json({ status: "LearnIQ online ✅" }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`🚀 LearnIQ backend running on port ${PORT}`));
