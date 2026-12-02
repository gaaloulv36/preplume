# Load the Pallet (0/1 Knapsack)

A robot is loading an outbound pallet in a warehouse. The pallet can carry at most `capacity` kilograms. Each parcel `i` weighs `weights[i]` kilograms and is worth `values[i]` (for example its shipping priority score). A parcel is either loaded whole or left behind, and each parcel exists only once.

Return the **maximum total value** that can be loaded without exceeding the weight limit.

Taking the best value-per-kilogram parcels first does not always give the optimum, so a dynamic programming approach is needed.

## Constraints

- `0 <= weights.length == values.length <= 100`
- `0 <= capacity <= 10000`
- `1 <= weights[i] <= 10000`, `0 <= values[i] <= 100000`

## Examples

- `capacity = 50`, `weights = [10,20,30]`, `values = [60,100,120]` returns `220` (take the 20 kg and 30 kg parcels).
- `capacity = 10`, `weights = [6,5,5]`, `values = [10,6,6]` returns `12` (the two 5 kg parcels beat the single 6 kg parcel).
