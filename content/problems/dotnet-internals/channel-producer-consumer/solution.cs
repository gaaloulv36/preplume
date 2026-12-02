using System.Threading.Channels;

// Key internals point: Complete() must run only after every producer has finished, otherwise the
// consumer ends early (or a late write throws). Starting the consumer before awaiting the producers
// is what prevents a deadlock on a small bounded channel: writers wait until the reader makes room.
public class Solution
{
    public async Task<long> SumThroughChannel(int producers, int itemsPerProducer, int capacity)
    {
        var channel = Channel.CreateBounded<int>(new BoundedChannelOptions(capacity)
        {
            SingleReader = true,
            FullMode = BoundedChannelFullMode.Wait,
        });

        var consumer = Task.Run(async () =>
        {
            long sum = 0;
            await foreach (var value in channel.Reader.ReadAllAsync())
            {
                sum += value;
            }

            return sum;
        });

        var producerTasks = new Task[producers];
        for (var p = 0; p < producers; p++)
        {
            producerTasks[p] = Task.Run(async () =>
            {
                for (var i = 1; i <= itemsPerProducer; i++)
                {
                    await channel.Writer.WriteAsync(i);
                }
            });
        }

        await Task.WhenAll(producerTasks);
        channel.Writer.Complete();
        return await consumer;
    }
}
