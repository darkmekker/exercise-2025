import { db } from "@/lib/db";
import { users, posts } from "@/lib/db/schema";
import { eq, desc, count, sum, or, inArray, like } from "drizzle-orm";

// Remove redundant getAllPosts() - use getPostsWithAuthors() instead
export async function getPostsWithAuthors(limit = 20, offset = 0) {
  return await db.query.posts.findMany({
    limit,
    offset,
    orderBy: [desc(posts.createdAt)],
    with: {
      author: {
        columns: {
          id: true,
          username: true,
          createdAt: true,
          // Security: Never include hashedPassword
        },
      },
    },
  });
}

// New: Dashboard-specific optimized query
export async function getDashboardData(userId: number) {
  const [userData, allPosts] = await Promise.all([
    // User with limited recent posts for sidebar
    db.query.users.findFirst({
      where: eq(users.id, userId),
      columns: {
        id: true,
        username: true,
        createdAt: true,
      },
      with: {
        posts: {
          limit: 5, // Just recent posts for sidebar
          orderBy: [desc(posts.createdAt)],
          columns: {
            id: true,
            title: true,
            likeCount: true,
            createdAt: true,
            // Exclude content to reduce data transfer for sidebar
          },
        },
      },
    }),

    // All posts with authors for main feed (paginated)
    getPostsWithAuthors(20, 0), // First page only
  ]);

  return { userData, allPosts };
}

// New: Statistics for dashboard
export async function getDashboardStats(userId: number) {
  const [userStats, globalStats] = await Promise.all([
    // User's statistics
    db
      .select({
        totalPosts: count(posts.id),
        totalLikes: sum(posts.likeCount),
      })
      .from(posts)
      .where(eq(posts.authorId, userId)),

    // Global statistics
    db
      .select({
        totalPosts: count(posts.id),
      })
      .from(posts),
  ]);

  const totalUsers = await db.select({ count: count(users.id) }).from(users);

  return {
    userTotalPosts: userStats[0]?.totalPosts || 0,
    userTotalLikes: Number(userStats[0]?.totalLikes) || 0, // Convert BigInt to number
    globalTotalPosts: globalStats[0]?.totalPosts || 0,
    globalTotalUsers: totalUsers[0]?.count || 0,
  };
}

// New: For infinite scroll/pagination
export async function getPostsPage(page = 1, limit = 20) {
  const offset = (page - 1) * limit;
  return await getPostsWithAuthors(limit, offset);
}

// New: Server-side search across all posts
export async function searchPosts(
  searchTerm: string,
  sortBy: "date" | "likes" = "date",
  limit = 50
) {
  if (!searchTerm.trim()) {
    return await getPostsWithAuthors(limit, 0);
  }

  const searchPattern = `%${searchTerm}%`;

  const query = db.query.posts.findMany({
    where: or(
      like(posts.title, searchPattern),
      like(posts.content, searchPattern),
      // Search by username - need to join with users table
      inArray(
        posts.authorId,
        db
          .select({ id: users.id })
          .from(users)
          .where(like(users.username, searchPattern))
      )
    ),
    with: {
      author: {
        columns: {
          id: true,
          username: true,
          createdAt: true,
        },
      },
    },
    limit,
    orderBy:
      sortBy === "likes"
        ? [desc(posts.likeCount), desc(posts.createdAt)]
        : [desc(posts.createdAt)],
  });

  return await query;
}

// New: Get user's posts specifically
export async function getUserPosts(userId: number, limit = 20, offset = 0) {
  return await db.query.posts.findMany({
    where: eq(posts.authorId, userId),
    limit,
    offset,
    orderBy: [desc(posts.createdAt)],
    with: {
      author: {
        columns: {
          id: true,
          username: true,
          createdAt: true,
        },
      },
    },
  });
}
