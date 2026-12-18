import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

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

export async function answer(question: string, context: string, mode = "short") {
  const res = await ai.models.generateContent({
    model: "gemini-3.6-flash",
    contents: `Context:\n${context}\n\nQuestion: ${question}`,
    config: {
      systemInstruction:
        "You are a student assistant. Answer only from the context. " +
        "If the answer is not there, say you don't know. " +
        "Format the answer in Markdown with headings, bold key terms and " +
        "bullet points. Use a table for comparisons. " +
        (styles[mode] ?? styles.short),
    },
  });
  return res.text ?? "No answer generated.";
}

export type QuizQuestion = {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
};

export async function generateQuiz(context: string): Promise<QuizQuestion[]> {
  const res = await ai.models.generateContent({
    model: "gemini-3.6-flash",
    contents: `Context:\n${context}`,
    config: {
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
}