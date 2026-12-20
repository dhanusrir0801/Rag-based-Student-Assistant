import { GoogleGenAI, ThinkingLevel } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

const MODELS = ["gemini-3.5-flash-lite", "gemini-3.6-flash"];

export async function embed(text: string): Promise<number[]> {
  const res = await ai.models.embedContent({
    model: "gemini-embedding-2",
    contents: text,
    config: { outputDimensionality: 768 },
  });
  return res.embeddings![0].values!;
}

const styles: Record<string, string> = {
  short: "Give a short, simple answer.",
  two: "Answer as a 2-mark exam answer: a definition and 2 or 3 key points.",
  sixteen:
    "Answer as a 16-mark exam answer with an introduction, headings, " +
    "detailed points, an example if the context has one, and a conclusion.",
};

function answerConfig(mode: string) {
  return {
    systemInstruction:
      "You are a student assistant. Answer only from the context. " +
      "If the answer is not there, say you don't know. " +
      "Format the answer in Markdown with headings, bold key terms and " +
      "bullet points. Use a table for comparisons. " +
      (styles[mode] ?? styles.short),
  };
}

export async function* answerStream(question: string, context: string, mode = "short") {
  let lastError: unknown;
  for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      let started = false;
      try {
        const stream = await ai.models.generateContentStream({
          model,
          contents: `Context:\n${context}\n\nQuestion: ${question}`,
          config: answerConfig(mode),
        });
        for await (const chunk of stream) {
          if (chunk.text) {
            started = true;
            yield chunk.text;
          }
        }
        return;
      } catch (e) {
        if (started) throw e;
        lastError = e;
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }
  throw lastError;
}

export type QuizQuestion = {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
};

export async function generateQuiz(context: string): Promise<QuizQuestion[]> {
  let lastError: unknown;
  for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: `Context:\n${context}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            systemInstruction:
              "Create 5 multiple choice questions only from the context. " +
              "Return only a JSON array. Each item must be " +
              '{"question": string, "options": array of exactly 4 strings, ' +
              '"answer": index 0-3 of the correct option, "explanation": one short sentence}.',
          },
        });
        const text = (res.text ?? "[]").replace(/```json|```/g, "").trim();
        const data = JSON.parse(text);
        if (!Array.isArray(data)) throw new Error("Bad quiz format");
        return data;
      } catch (e) {
        lastError = e;
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }
  throw lastError;
}