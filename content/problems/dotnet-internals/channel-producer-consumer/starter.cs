using System.Threading.Channels;

public class Solution
{
    public async Task<long> SumThroughChannel(int producers, int itemsPerProducer, int capacity)
    {
        // TODO: bounded channel, N producer tasks, one consumer, complete the writer after all producers finish.
        await Task.CompletedTask;
        return 0;
    }
}
