public class TreeNode
{
    public int Val;
    public TreeNode? Left;
    public TreeNode? Right;
}

public class Solution
{
    // Time O(n), space O(w): rebuild the tree from the level-order array, then BFS one level at a time.
    public IList<IList<int>> LevelOrder(int?[] tree)
    {
        var result = new List<IList<int>>();
        if (tree.Length == 0 || tree[0] is null) return result;

        var root = new TreeNode { Val = tree[0]!.Value };
        var build = new Queue<TreeNode>();
        build.Enqueue(root);
        var i = 1;
        while (build.Count > 0 && i < tree.Length)
        {
            var node = build.Dequeue();
            if (i < tree.Length && tree[i++] is { } l)
                build.Enqueue(node.Left = new TreeNode { Val = l });
            if (i < tree.Length && tree[i++] is { } r)
                build.Enqueue(node.Right = new TreeNode { Val = r });
        }

        var queue = new Queue<TreeNode>();
        queue.Enqueue(root);
        while (queue.Count > 0)
        {
            var level = new List<int>();
            for (var n = queue.Count; n > 0; n--)
            {
                var node = queue.Dequeue();
                level.Add(node.Val);
                if (node.Left is not null) queue.Enqueue(node.Left);
                if (node.Right is not null) queue.Enqueue(node.Right);
            }
            result.Add(level);
        }
        return result;
    }
}
