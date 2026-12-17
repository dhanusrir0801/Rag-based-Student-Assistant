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