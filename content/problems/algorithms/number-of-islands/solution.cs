public class Solution
{
    // Time O(rows * cols), space O(rows * cols) worst case for the traversal stack.
    // Each unvisited land cell starts a new island; an iterative DFS marks the whole island visited.
    public int NumIslands(int[][] grid)
    {
        var visited = new bool[grid.Length][];
        for (var r = 0; r < grid.Length; r++) visited[r] = new bool[grid[r].Length];

        var islands = 0;
        var stack = new Stack<(int R, int C)>();
        for (var r = 0; r < grid.Length; r++)
        {
            for (var c = 0; c < grid[r].Length; c++)
            {
                if (grid[r][c] != 1 || visited[r][c]) continue;

                islands++;
                visited[r][c] = true;
                stack.Push((r, c));
                while (stack.Count > 0)
                {
                    var (cr, cc) = stack.Pop();
                    foreach (var (dr, dc) in new[] { (1, 0), (-1, 0), (0, 1), (0, -1) })
                    {
                        int nr = cr + dr, nc = cc + dc;
                        if (nr < 0 || nr >= grid.Length || nc < 0 || nc >= grid[nr].Length) continue;
                        if (grid[nr][nc] != 1 || visited[nr][nc]) continue;
                        visited[nr][nc] = true;
                        stack.Push((nr, nc));
                    }
                }
            }
        }
        return islands;
    }
}
