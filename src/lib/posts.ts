import { uid } from "./store";
import type { Post } from "../data/published";

const LOCAL = "forma.posts";

export type PostFile = { name: string; data: string };
export type SavedInput = Pick<Post, "title" | "desc" | "url" | "image" | "files">;
export const MAX_BYTES = 2 * 1024 * 1024;

export function loadPosts(): Post[] {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL) ?? "[]") as unknown;
    return Array.isArray(v) ? (v as Post[]) : [];
  } catch {
    return [];
  }
}

function write(posts: Post[]) {
  try {
    localStorage.setItem(LOCAL, JSON.stringify(posts));
  } catch {
    throw new Error("Browser storage is full or blocked");
  }
}

export function savePost(input: SavedInput, id?: string) {
  const posts = loadPosts();
  const data = { ...input, fileCount: input.files?.length ?? 0 };
  write(
    id
      ? posts.map((p) => (p.id === id ? { ...p, ...data } : p))
      : [{ ...data, id: uid(), date: new Date().toISOString().slice(0, 10) }, ...posts],
  );
}

export const removePost = (id: string) => write(loadPosts().filter((p) => p.id !== id));
