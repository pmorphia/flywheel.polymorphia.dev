<!-- errors
TOML line *: *
'*' is not an array of tables
expected '=' after key*
expected '=' in inline table*
expected ',' or '}' in inline table*
expected ',' or ']' in array*
expected ']' after table name*
expected a key*
expected a value*
expected the end of the line*
key '*' is already defined
key too deep*
table '*' is already defined
unterminated multi-line string*
invalid value*
invalid value '*'
-->
# Invalid TOML

```text
'…' is not an array of tables
```

The message names the line. Text needs quotes, each key appears once in its table, and a value ends with its line.

This causes it:

```flywheel
import toml
var config = toml.parse("name = Ann")
```

This works:

```flywheel
import toml
var config = toml.parse("name = \"Ann\"\nport = 80")
print config["name"], config["port"]
```

## Messages explained here

- `expected '=' after key`
- `expected '=' in inline table`
- `expected ',' or '}' in inline table`
- `expected ',' or ']' in array`
- `expected ']' after table name`
- `expected a key`
- `expected a value`
- `expected the end of the line`
- `key '…' is already defined`
- `key too deep`
- `table '…' is already defined`
- `unterminated multi-line string`
- `invalid value`
