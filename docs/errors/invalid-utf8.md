<!-- errors
source is not valid UTF-8
invalid Unicode scalar
invalid Unicode scalar*
-->
# Source is not valid UTF-8

```text
source is not valid UTF-8
```

Source files are read as UTF-8, and this one has bytes that are not. It was probably saved in an older encoding, such as Windows-1252 or UTF-16, or is not a text file.

What to do:

- Open the file in your editor and save it again with the encoding set to UTF-8.
- On a command line, `iconv -f WINDOWS-1252 -t UTF-8 old.fw > new.fw` converts it.

## Messages explained here

- `invalid Unicode scalar`
