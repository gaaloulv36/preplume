public class ListNode
{
    public int Val;
    public ListNode? Next;
}

public class Solution
{
    // Time O(n), space O(1) beyond the list itself: re-point each Next to the previous node.
    public int[] ReverseList(int[] values)
    {
        ListNode? head = null;
        for (var i = values.Length - 1; i >= 0; i--)
            head = new ListNode { Val = values[i], Next = head };

        ListNode? prev = null;
        while (head is not null)
        {
            var next = head.Next;
            head.Next = prev;
            prev = head;
            head = next;
        }

        var result = new List<int>();
        for (var node = prev; node is not null; node = node.Next)
            result.Add(node.Val);
        return result.ToArray();
    }
}
