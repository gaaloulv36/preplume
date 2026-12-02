public class Solution
{
    // Kahn's algorithm. Time O(V + E), space O(V + E).
    // If we can remove every course by repeatedly taking one with no remaining prerequisites, there is no cycle.
    public bool CanFinish(int numCourses, int[][] prerequisites)
    {
        var next = new List<int>[numCourses];
        for (var i = 0; i < numCourses; i++) next[i] = new List<int>();
        var indegree = new int[numCourses];
        foreach (var edge in prerequisites)
        {
            next[edge[1]].Add(edge[0]);
            indegree[edge[0]]++;
        }

        var ready = new Queue<int>(Enumerable.Range(0, numCourses).Where(i => indegree[i] == 0));
        var taken = 0;
        while (ready.Count > 0)
        {
            var course = ready.Dequeue();
            taken++;
            foreach (var dependent in next[course])
                if (--indegree[dependent] == 0) ready.Enqueue(dependent);
        }
        return taken == numCourses;
    }
}
