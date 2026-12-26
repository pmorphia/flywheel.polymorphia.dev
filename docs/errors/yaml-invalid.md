<!-- errors
YAML line *: *
tabs cannot indent YAML
only one YAML document is supported
unexpected indentation
unexpected content
unexpected text after value: '*'
unknown alias '*'
unknown escape *
invalid escape
<< merges mappings only
expected 'key: value'
expected ',' or '*'
duplicate key '*'
-->
# Invalid YAML

```text
tabs cannot indent YAML
```

YAML is structured by indentation with spaces: items of one level start in the same column. Tabs are not allowed, and a colon that is part of a text needs quotes around the text.

This causes it:

```flywheel
import yaml
var config = yaml.parse("a: 1\n\tb: 2")
```

This works:

```flywheel
import yaml
var config = yaml.parse("server:\n  host: \"::1\"\n  port: 80")
print config["server"]["port"]
```

## Messages explained here

- `only one YAML document is supported`
- `unexpected indentation`
- `unexpected content`
- `unexpected text after value: '…'`
- `unknown alias '…'`
- `unknown escape …`
- `invalid escape`
- `<< merges mappings only`
- `expected 'key: value'`
- `expected ',' or '…'`
- `duplicate key '…'`
