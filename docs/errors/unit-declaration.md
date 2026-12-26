<!-- errors
a unit's factor is a positive number, such as unit time.min = 60 or unit time.ms = 1/1000
a unit's factor is a positive number, such as unit time.min = 60 or unit time.ms = 1/1000*
a unit's factor must be a positive number
a unit's factor must be a positive number*
duplicate unit '*.*'
duplicate unit namespace '*'
unitns takes only a name: write *
units apply only to numbers: *[*] is not a type; use a numeric type such as int[*] or float[*]
-->
# Declaring units

```text
a unit's factor is a positive number, such as unit time.min = 60 or unit time.ms = 1/1000
```

`unitns name` declares a kind of quantity, and each `unit name.unit = factor` says how many base units it is: a positive number or a fraction. Types with a unit are numeric, such as `int[time]`.

This causes it:

```flywheel
unitns length
unit length.m = 0
```

This works:

```flywheel
unitns length
unit length.m = 1
unit length.cm = 1/100
int[length] width = 3m
print width in cm
```

## Messages explained here

- `a unit's factor must be a positive number`
- `duplicate unit '….…'`
- `duplicate unit namespace '…'`
- `unitns takes only a name: write …`
- `units apply only to numbers: …[…] is not a type; use a numeric type such as int[…] or float[…]`
