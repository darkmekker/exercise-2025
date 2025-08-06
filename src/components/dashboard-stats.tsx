interface DashboardStatsProps {
  stats: {
    userTotalPosts: number;
    userTotalLikes: number;
    globalTotalPosts: number;
    globalTotalUsers: number;
  };
}

export function DashboardStats({ stats }: DashboardStatsProps) {
  const { userTotalPosts, userTotalLikes, globalTotalPosts, globalTotalUsers } =
    stats;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
        <h3 className="text-sm font-semibold text-blue-900">Your Posts</h3>
        <p className="text-2xl font-bold text-blue-700">
          {userTotalPosts.toLocaleString()}
        </p>
      </div>
      <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
        <h3 className="text-sm font-semibold text-purple-900">Your Likes</h3>
        <p className="text-2xl font-bold text-purple-700">
          {userTotalLikes.toLocaleString()}
        </p>
      </div>
      <div className="bg-green-50 p-4 rounded-lg border border-green-200">
        <h3 className="text-sm font-semibold text-green-900">Total Posts</h3>
        <p className="text-2xl font-bold text-green-700">
          {globalTotalPosts.toLocaleString()}
        </p>
      </div>
      <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
        <h3 className="text-sm font-semibold text-orange-900">Total Users</h3>
        <p className="text-2xl font-bold text-orange-700">
          {globalTotalUsers.toLocaleString()}
        </p>
      </div>
    </div>
  );
}
