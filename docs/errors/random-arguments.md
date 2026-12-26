<!-- errors
random_int requires low <= high
random_int: high is below low
random.integer requires low <= high
random.uniform requires low <= high
random.below requires a positive bound
random.chance requires a probability from 0 to 1
random.normal requires stddev >= 0
random.sample count must be from 0 to the array length
random.weighted *
generator.integer requires low <= high
generator.uniform requires low <= high
generator.below requires a positive bound
generator.chance requires a probability from 0 to 1
generator.normal requires stddev >= 0
generator.sample count must be from 0 to the array length
generator.weighted *
-->
# Arguments of random functions

```text
random_int requires low <= high
```

The limits do not describe anything to choose from. The low end comes first, a chance is from 0 to 1, weights are not negative and not all 0, and a sample is no larger than the array.

This causes it:

```flywheel
import random
print random.integer(6, 1)
```

This works:

```flywheel
import random
print random.integer(1, 6) <= 6
print random.sample([1, 2, 3], 2).length
```

## Messages explained here

- `random_int: high is below low`
- `random.integer requires low <= high`
- `random.uniform requires low <= high`
- `random.below requires a positive bound`
- `random.chance requires a probability from 0 to 1`
- `random.normal requires stddev >= 0`
- `random.sample count must be from 0 to the array length`
- `random.weighted …`
- `generator.integer requires low <= high`
- `generator.uniform requires low <= high`
- `generator.below requires a positive bound`
- `generator.chance requires a probability from 0 to 1`
- `generator.normal requires stddev >= 0`
- `generator.sample count must be from 0 to the array length`
- `generator.weighted …`
