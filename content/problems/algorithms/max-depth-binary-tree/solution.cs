public class TreeNode
{
    public int Val;
    public TreeNode? Left;
    public TreeNode? Right;
}

public class Solution
{
    // Time O(n), space O(w) where w is the widest level; BFS level by level while building the tree.
    public int MaxDepth(int?[] tree)
    {
        if (tree.Length == 0 || tree[0] is null) return 0;

        var queue = new Queue<TreeNode>();
        queue.Enqueue(new TreeNode { Val = tree[0]!.Value });
        var i = 1;
        var depth = 0;
        while (queue.Count > 0)
        {
            depth++;
            for (var level = queue.Count; level > 0; level--)
            {
                var node = queue.Dequeue();
                if (i < tree.Length && tree[i++] is { } l)
                    queue.Enqueue(node.Left = new TreeNode { Val = l });
                if (i < tree.Length && tree[i++] is { } r)
                    queue.Enqueue(node.Right = new TreeNode { Val = r });
            }
        }
        return depth;
    }
}
