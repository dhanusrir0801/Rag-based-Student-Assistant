import { MongoClient } from "mongodb";

let client: MongoClient | null = null;

export function getClient() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing on this deployment");
  }
  if (!client) client = new MongoClient(process.env.MONGODB_URI);
  return client;
}

export function getChunks() {
  return getClient().db("student_assistant").collection("chunks");
}

export type ChatDoc = {
  _id: string;
  sessionId: string;
  title: string;
  messages: { role: string; text: string; sources?: string[] }[];
  updatedAt: Date;
};

export function getChats() {
  return getClient().db("student_assistant").collection<ChatDoc>("chats");
}