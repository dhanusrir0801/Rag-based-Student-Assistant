import { MongoClient } from "mongodb";

let client: MongoClient | null = null;

export function getClient() {
  if (!client) client = new MongoClient(process.env.MONGODB_URI!);
  return client;
}

export function getChunks() {
  return getClient().db("student_assistant").collection("chunks");
}