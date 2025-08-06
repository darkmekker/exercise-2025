"use client";

import {
  useState,
  useTransition,
  useOptimistic,
  startTransition,
  useDeferredValue,
} from "react";
import { searchPostsAction } from "@/lib/actions/search-posts";

interface PublicUser {
  id: number;
  username: string;
  createdAt: Date;
}

interface Post {
  id: number;
  title: string;
  content: string;
  authorId: number;
  likeCount: number;
  createdAt: Date;
}

interface PostsListProps {
  posts: (Post & {
    author: PublicUser;
  })[];
  searchTerm?: string;
}

interface SearchState {
  posts: (Post & { author: PublicUser })[];
  searchTerm: string;
  isSearching: boolean;
}

export function PostsList({
  posts: initialPosts,
  searchTerm: initialSearchTerm = "",
}: PostsListProps) {
  const [searchInput, setSearchInput] = useState(initialSearchTerm);
  const [sortBy, setSortBy] = useState<"date" | "likes">("date");

  // Use deferred value for better performance
  const deferredSearchInput = useDeferredValue(searchInput);

  // Search state management
  const [searchState, setSearchState] = useState<SearchState>({
    posts: initialPosts,
    searchTerm: initialSearchTerm,
    isSearching: false,
  });

  // Optimistic updates for immediate UI feedback
  const [optimisticSearchState, setOptimisticSearchState] = useOptimistic<
    SearchState,
    string
  >(searchState, (state, newSearchTerm) => ({
    ...state,
    searchTerm: newSearchTerm,
    isSearching: true,
  }));

  // Transition for non-urgent updates
  const [isPending, startSearchTransition] = useTransition();

  const handleSearch = async () => {
    if (!deferredSearchInput.trim()) {
      setSearchState({
        posts: initialPosts,
        searchTerm: "",
        isSearching: false,
      });
      return;
    }

    // Optimistic update
    setOptimisticSearchState(deferredSearchInput);

    const formData = new FormData();
    formData.set("searchTerm", deferredSearchInput);
    formData.set("sortBy", sortBy);

    startSearchTransition(async () => {
      try {
        const result = await searchPostsAction(formData);
        setSearchState({
          posts: result.posts,
          searchTerm: result.searchTerm,
          isSearching: false,
        });
      } catch (error) {
        console.error("Search failed:", error);
        setSearchState((prev) => ({
          ...prev,
          isSearching: false,
        }));
      }
    });
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setSearchState({
      posts: initialPosts,
      searchTerm: "",
      isSearching: false,
    });
  };

  // Handle sort changes with transitions
  const handleSortChange = (newSort: "date" | "likes") => {
    setSortBy(newSort);
    if (optimisticSearchState.searchTerm) {
      startTransition(() => {
        handleSearch();
      });
    }
  };

  const displayPosts = optimisticSearchState.searchTerm
    ? optimisticSearchState.posts
    : initialPosts;
  const isLoading = isPending || optimisticSearchState.isSearching;

  return (
    <div className="space-y-4">
      {/* Search Controls */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="Search all posts by title, content, or author..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="w-full px-4 py-2 pr-10 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
              disabled={isLoading}
            />
            {isLoading && (
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                <svg
                  className="animate-spin h-5 w-5 text-indigo-600"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
              </div>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) =>
              handleSortChange(e.target.value as "date" | "likes")
            }
            className="px-4 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 sm:w-40"
            disabled={isLoading}
          >
            <option value="date">Sort by Date</option>
            <option value="likes">Sort by Likes</option>
          </select>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSearch}
              disabled={isLoading || !deferredSearchInput.trim()}
              className="px-6 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              {isLoading ? "Searching..." : "Search"}
            </button>
            {optimisticSearchState.searchTerm && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 transition-colors"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Search Results Info */}
      {optimisticSearchState.searchTerm && (
        <div className="flex items-center justify-between text-sm text-gray-600 mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
          <div>
            {displayPosts.length === 0 && !isLoading
              ? `No posts found for "${optimisticSearchState.searchTerm}"`
              : `${
                  isLoading
                    ? "Searching..."
                    : `Found ${displayPosts.length} post${
                        displayPosts.length === 1 ? "" : "s"
                      }`
                } for "${optimisticSearchState.searchTerm}"`}
          </div>
          {isLoading && (
            <div className="flex items-center text-indigo-600">
              <svg
                className="animate-spin -ml-1 mr-2 h-4 w-4"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              <span>Searching database...</span>
            </div>
          )}
        </div>
      )}

      {/* Posts List */}
      <div className="space-y-4">
        {displayPosts.length === 0 &&
        optimisticSearchState.searchTerm &&
        !isLoading ? (
          <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
            <svg
              className="mx-auto h-12 w-12 text-gray-400"
              stroke="currentColor"
              fill="none"
              viewBox="0 0 48 48"
            >
              <path
                d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">
              No posts found
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              No posts match your search criteria. Try different keywords.
            </p>
            <div className="mt-6">
              <button
                onClick={handleClearSearch}
                className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
              >
                Show all posts
              </button>
            </div>
          </div>
        ) : (
          displayPosts.map((post) => (
            <PostItem
              key={post.id}
              post={post}
              searchTerm={optimisticSearchState.searchTerm}
              isLoading={isLoading}
            />
          ))
        )}
      </div>
    </div>
  );
}

// Separate component for individual posts with optimizations
function PostItem({
  post,
  searchTerm,
  isLoading,
}: {
  post: Post & { author: PublicUser };
  searchTerm: string;
  isLoading: boolean;
}) {
  const [optimisticLikeCount, setOptimisticLikeCount] = useOptimistic(
    post.likeCount,
    (currentCount, increment: number) => currentCount + increment
  );

  const handleLike = () => {
    setOptimisticLikeCount(1);
    // TODO: add like action
    console.log("Like clicked for post", post.id);
  };

  return (
    <div
      className={`bg-white shadow rounded-lg p-6 hover:shadow-md transition-all duration-200 ${
        isLoading ? "opacity-75" : ""
      }`}
    >
      <div className="flex justify-between items-start">
        <div className="flex-1 mr-4">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            {searchTerm ? (
              <HighlightText text={post.title} highlight={searchTerm} />
            ) : (
              post.title
            )}
          </h3>
          <p className="text-gray-600 mb-4 line-clamp-3">
            {searchTerm ? (
              <HighlightText text={post.content} highlight={searchTerm} />
            ) : (
              post.content
            )}
          </p>
          <div className="flex items-center text-sm text-gray-500">
            <span>
              By{" "}
              {searchTerm ? (
                <HighlightText
                  text={post.author?.username || "Unknown"}
                  highlight={searchTerm}
                />
              ) : (
                post.author?.username || "Unknown"
              )}
            </span>
            <span className="mx-2">•</span>
            <span>{new Date(post.createdAt).toLocaleDateString()}</span>
            {post.likeCount > 0 && (
              <>
                <span className="mx-2">•</span>
                <span>
                  {post.likeCount} like{post.likeCount === 1 ? "" : "s"}
                </span>
              </>
            )}
          </div>
        </div>
        <div className="flex-shrink-0">
          <div className="flex items-center space-x-2">
            <button
              className="flex items-center space-x-1 text-gray-500 hover:text-red-500 transition-colors"
              onClick={() => {
                // Placeholder for like functionality
                console.log("Like clicked for post", post.id);
              }}
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 000-6.364 4.5 4.5 0 00-6.364 0L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                />
              </svg>
              <span className="text-sm">{post.likeCount || 0}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper component to highlight search terms
function HighlightText({
  text,
  highlight,
}: {
  text: string;
  highlight: string;
}) {
  if (!highlight.trim()) return <>{text}</>;

  const regex = new RegExp(
    `(${highlight.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
    "gi"
  );
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, index) =>
        regex.test(part) ? (
          <mark key={index} className="bg-yellow-200 px-1 rounded">
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
}
