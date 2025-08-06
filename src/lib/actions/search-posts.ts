"use server";

import { searchPosts } from "@/lib/data/posts";

export async function searchPostsAction(formData: FormData) {
  const searchTerm = formData.get("searchTerm") as string;
  const sortBy = (formData.get("sortBy") as "date" | "likes") || "date";

  if (!searchTerm?.trim()) {
    return { posts: [], searchTerm: "" };
  }

  try {
    const posts = await searchPosts(searchTerm.trim(), sortBy);
    return { posts, searchTerm: searchTerm.trim() };
  } catch (error) {
    console.error("Search error:", error);
    return { posts: [], searchTerm: searchTerm.trim(), error: "Search failed" };
  }
}
