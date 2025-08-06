// app/(dashboard)/dashboard/page.tsx
import { getSession } from "@/lib/auth/utils";
import { getDashboardData, getDashboardStats } from "@/lib/data/posts";
import { UserProfile } from "@/components/user-profile";
import { PostsList } from "@/components/posts-list";
import { CreatePostForm } from "@/components/create-post-form";
import { logoutAction } from "@/lib/auth/actions";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUserById, getUserWithPosts } from "@/lib/data/users";

// Loading components for different sections
function DashboardStatsLoading() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="bg-gray-200 p-4 rounded-lg animate-pulse">
          <div className="h-4 bg-gray-300 rounded mb-2"></div>
          <div className="h-8 bg-gray-300 rounded"></div>
        </div>
      ))}
    </div>
  );
}

function PostsListLoading() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="bg-white shadow rounded-lg p-6 animate-pulse">
          <div className="h-6 bg-gray-300 rounded mb-4"></div>
          <div className="space-y-2">
            <div className="h-4 bg-gray-300 rounded"></div>
            <div className="h-4 bg-gray-300 rounded w-3/4"></div>
          </div>
          <div className="flex items-center mt-4 space-x-4">
            <div className="h-3 bg-gray-300 rounded w-20"></div>
            <div className="h-3 bg-gray-300 rounded w-16"></div>
          </div>
        </div>
      ))}
    </div>
  );
}

function UserProfileLoading() {
  return (
    <div className="bg-white shadow rounded-lg p-6 animate-pulse">
      <div className="h-20 w-20 bg-gray-300 rounded-full mb-4"></div>
      <div className="h-6 bg-gray-300 rounded mb-2"></div>
      <div className="h-4 bg-gray-300 rounded w-2/3"></div>
    </div>
  );
}

// Separate async components for different data
async function DashboardStatsSection({ userId }: { userId: number }) {
  const stats = await getDashboardStats(userId);
  const { DashboardStats } = await import("@/components/dashboard-stats");
  return <DashboardStats stats={stats} />;
}

async function PostsSection() {
  const allPosts = await import("@/lib/data/posts").then((m) =>
    m.getPostsWithAuthors(20)
  );
  return (
    <div className="bg-white shadow rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold text-gray-900">Recent Posts</h2>
        <span className="text-sm text-gray-500">Showing latest 20 posts</span>
      </div>
      <PostsList posts={allPosts} />
    </div>
  );
}

async function UserSection({ userId }: { userId: number }) {
  const userData = await getUserWithPosts(userId, 5);
  if (!userData) throw new Error("User not found");

  return (
    <div className="space-y-6">
      <UserProfile user={userData} />

      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg text-black font-semibold mb-4">
          Your Recent Posts
        </h3>
        {userData.posts && userData.posts.length > 0 ? (
          <div className="space-y-3">
            {userData.posts.map((post) => (
              <div
                key={post.id}
                className="border-b border-gray-200 pb-3 last:border-0"
              >
                <h4 className="text-sm font-medium text-gray-900 truncate">
                  {post.title}
                </h4>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs text-gray-500">
                    {post.likeCount} likes
                  </span>
                  <span className="text-xs text-gray-500">
                    {new Date(post.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No posts yet</p>
        )}
      </div>

      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Demo Pages</h3>
        <div className="space-y-2">
          <a
            href="/performance-demo"
            className="block px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
          >
            Performance Demo
          </a>
        </div>
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center space-x-4">
              <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
              <Suspense
                fallback={
                  <div className="h-4 w-32 bg-gray-200 rounded animate-pulse"></div>
                }
              >
                <UserWelcome userId={session.userId} />
              </Suspense>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors"
              >
                Logout
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {/* Stats Section with Suspense */}
          <Suspense fallback={<DashboardStatsLoading />}>
            <DashboardStatsSection userId={session.userId} />
          </Suspense>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mt-6">
            {/* Sidebar with User Info */}
            <div className="lg:col-span-1">
              <Suspense fallback={<UserProfileLoading />}>
                <UserSection userId={session.userId} />
              </Suspense>
            </div>

            {/* Main Content */}
            <div className="lg:col-span-3 space-y-6">
              <CreatePostForm />

              <Suspense fallback={<PostsListLoading />}>
                <PostsSection />
              </Suspense>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

// Small component for welcome message
async function UserWelcome({ userId }: { userId: number }) {
  const user = await getUserById(userId);
  return (
    <span className="text-sm text-gray-600">
      Welcome back, {user?.username}!
    </span>
  );
}
