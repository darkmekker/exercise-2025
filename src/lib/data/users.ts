import { db } from "@/lib/db";
import { users, posts } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

// Basic user lookup (keep this for simple cases)
export async function getUserById(userId: number) {
  return await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
      username: true,
      createdAt: true,
      // Never select hashedPassword
    },
  });
}

// Optimized: Single query instead of N+1
export async function getUserWithPosts(userId: number, postLimit = 10) {
  return await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
      username: true,
      createdAt: true,
      // Security: Never include hashedPassword
    },
    with: {
      posts: {
        limit: postLimit,
        orderBy: [desc(posts.createdAt)],
        columns: {
          id: true,
          title: true,
          content: true,
          likeCount: true,
          createdAt: true,
        },
      },
    },
  });
}
