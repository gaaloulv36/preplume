# Daily Temperatures

A weather app shows, for each day, how long you must wait for a warmer one. Given an array `temperatures` of daily readings, return an array `answer` where `answer[i]` is the number of days after day `i` until a **strictly warmer** temperature occurs. If no warmer day follows, `answer[i]` is `0`.

## Constraints

- `0 <= temperatures.length <= 100000`
- `-100 <= temperatures[i] <= 100`

## Examples

- `temperatures = [73,74,75,71,69,72,76,73]` returns `[1,1,4,2,1,1,0,0]`.
- `temperatures = [30,60,90]` returns `[1,1,0]`.
