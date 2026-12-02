public class Solution
{
    // Backtracking row by row; three bitmasks mark the attacked columns and both diagonals.
    // Time is exponential but heavily pruned; space O(n) recursion depth.
    public int TotalNQueens(int n) => Place(n, 0, 0, 0, 0);

    private static int Place(int n, int row, int columns, int diagonals, int antiDiagonals)
    {
        if (row == n) return 1;

        var count = 0;
        var free = ~(columns | diagonals | antiDiagonals) & ((1 << n) - 1);
        while (free != 0)
        {
            var bit = free & -free;
            free ^= bit;
            count += Place(n, row + 1, columns | bit, (diagonals | bit) << 1, (antiDiagonals | bit) >> 1);
        }
        return count;
    }
}
