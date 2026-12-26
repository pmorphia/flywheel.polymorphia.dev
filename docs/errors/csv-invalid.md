<!-- errors
CSV row * has * fields; the header has *
CSV text ends inside a quoted field
-->
# Invalid CSV

```text
CSV row … has … fields; the header has …
```

A row has more or fewer fields than the first line, or a quote is never closed. A field with a comma, a quote, or a line break stands in quotes, and a quote inside it is doubled.

This causes it:

```flywheel
import csv
print csv.parse_records("name,age\nAnn")
```

This works:

```flywheel
import csv
print csv.parse_records("name,age\nAnn,30")[0]["age"]
```

## Messages explained here

- `CSV text ends inside a quoted field`
