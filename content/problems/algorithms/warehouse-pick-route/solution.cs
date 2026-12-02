public class Solution
{
    // BFS from the depot and every pick, then Held-Karp bitmask DP.
    // Time O(k * R * C + 2^k * k^2) for k picks, space O(2^k * k). Fine for k <= 10.
    public int ShortestPickRoute(string[] grid)
    {
        var points = new List<(int R, int C)>();
        (int R, int C) depot = (-1, -1);
        for (var r = 0; r < grid.Length; r++)
            for (var c = 0; c < grid[r].Length; c++)
            {
                if (grid[r][c] == 'D') depot = (r, c);
                else if (grid[r][c] == 'P') points.Add((r, c));
            }

        var k = points.Count;
        if (k == 0) return 0;

        // nodes: 0 = depot, 1..k = picks
        var nodes = new List<(int R, int C)> { depot };
        nodes.AddRange(points);
        var dist = new int[k + 1][];
        for (var i = 0; i <= k; i++)
        {
            var steps = Bfs(grid, nodes[i]);
            dist[i] = new int[k + 1];
            for (var j = 0; j <= k; j++)
            {
                dist[i][j] = steps[nodes[j].R, nodes[j].C];
                if (i != j && dist[i][j] < 0) return -1;
            }
        }

        const int Inf = int.MaxValue / 2;
        var full = (1 << k) - 1;
        // dp[mask, last]: shortest walk from the depot visiting the picks in mask and ending at pick `last` (0-based).
        var dp = new int[1 << k, k];
        for (var m = 0; m <= full; m++)
            for (var j = 0; j < k; j++)
                dp[m, j] = Inf;
        for (var j = 0; j < k; j++)
            dp[1 << j, j] = dist[0][j + 1];

        for (var mask = 1; mask <= full; mask++)
            for (var last = 0; last < k; last++)
            {
                if ((mask & (1 << last)) == 0 || dp[mask, last] >= Inf) continue;
                for (var nxt = 0; nxt < k; nxt++)
                {
                    if ((mask & (1 << nxt)) != 0) continue;
                    var nm = mask | (1 << nxt);
                    dp[nm, nxt] = Math.Min(dp[nm, nxt], dp[mask, last] + dist[last + 1][nxt + 1]);
                }
            }

        var best = Inf;
        for (var last = 0; last < k; last++)
            best = Math.Min(best, dp[full, last] + dist[last + 1][0]);
        return best;
    }

    private static int[,] Bfs(string[] grid, (int R, int C) start)
    {
        var rows = grid.Length;
        var cols = grid[0].Length;
        var steps = new int[rows, cols];
        for (var r = 0; r < rows; r++)
            for (var c = 0; c < cols; c++)
                steps[r, c] = -1;

        steps[start.R, start.C] = 0;
        var queue = new Queue<(int R, int C)>();
        queue.Enqueue(start);
        while (queue.Count > 0)
        {
            var (cr, cc) = queue.Dequeue();
            foreach (var (dr, dc) in new[] { (1, 0), (-1, 0), (0, 1), (0, -1) })
            {
                int nr = cr + dr, nc = cc + dc;
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
                if (grid[nr][nc] == '#' || steps[nr, nc] >= 0) continue;
                steps[nr, nc] = steps[cr, cc] + 1;
                queue.Enqueue((nr, nc));
            }
        }
        return steps;
    }
}
