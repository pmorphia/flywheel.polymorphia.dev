<!-- errors
--* does not take a value
--* needs a value
-* needs a value
missing *
unexpected argument '*'
unknown option -*
unknown option --*
--* is required
unknown command '*'
help
version
-->
# The command line is wrong

```text
--… does not take a value
```

`parse_or_throw` reports a wrong command line as an error, for the program to handle. `parse` handles it for you: it prints the problem with a usage line and ends the program.

This causes it:

```flywheel
import cli
var app = cli.app("notes", "Keeps notes.")
app.parse_or_throw(["--colour"])
```

This works:

```flywheel
import cli
var app = cli.app("notes", "Keeps notes.")
app.flag("color", "c", "color the output")
print app.parse(["--color"]).flag("color")
```

## Messages explained here

- `--… needs a value`
- `-… needs a value`
- `unexpected argument '…'`
- `unknown option - …`
- `unknown option -- …`
- `--… is required`
- `unknown command '…'`
