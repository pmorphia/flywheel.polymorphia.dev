<!-- errors
flywheel --* * failed with status *
* exited with status *
* returned no value
-->
# Another Flywheel program failed

```text
flywheel --… … failed with status …
```

`flywheel.run` and its relatives run another file and take the value it returns at the top level. That program stopped with an error, which it printed above, or it returned nothing.

What to do:

- Run the file on its own: `flywheel that-file.fw`, and fix what it reports.
- Let it end with `return value`.

## Messages explained here

- `… exited with status …`
- `… returned no value`
