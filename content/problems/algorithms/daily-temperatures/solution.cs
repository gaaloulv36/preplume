public class Solution
{
    // Time O(n), space O(n): a stack of indices whose temperatures are still waiting for a warmer day.
    public int[] DailyTemperatures(int[] temperatures)
    {
        var answer = new int[temperatures.Length];
        var waiting = new Stack<int>();
        for (var i = 0; i < temperatures.Length; i++)
        {
            while (waiting.Count > 0 && temperatures[waiting.Peek()] < temperatures[i])
            {
                var j = waiting.Pop();
                answer[j] = i - j;
            }
            waiting.Push(i);
        }
        return answer;
    }
}
