<!-- errors
compressed data is truncated
invalid compressed data
corrupt zip *
gzip checksum mismatch
zlib checksum mismatch
zlib data is truncated
archive data is truncated
not a zip archive
not gzip data
not zlib data
invalid block type in compressed data
invalid Huffman code in compressed data
invalid code lengths in compressed data
invalid distance* in compressed data
invalid length code in compressed data
invalid repeat in compressed data
zip entry '*' *
zip archives over 4 GiB are not supported
decompressed data exceeds the size limit
-->
# The compressed data is damaged

```text
compressed data is truncated
```

The data is not in the format the function reads, or it was cut off or changed on the way. `gunzip`, `unzlib`, and `inflate` each read only what `gzip`, `zlib`, and `deflate` write.

This causes it:

```flywheel
import compress
print compress.gunzip("hello")
```

This works:

```flywheel
import compress
var small = compress.gzip("hello hello hello")
print compress.gunzip(small)
```

## Messages explained here

- `invalid compressed data`
- `corrupt zip …`
- `gzip checksum mismatch`
- `zlib checksum mismatch`
- `zlib data is truncated`
- `archive data is truncated`
- `not a zip archive`
- `not gzip data`
- `not zlib data`
- `invalid block type in compressed data`
- `invalid Huffman code in compressed data`
- `invalid code lengths in compressed data`
- `invalid distance in compressed data`
- `invalid length code in compressed data`
- `invalid repeat in compressed data`
- `zip archives over 4 GiB are not supported`
- `decompressed data exceeds the size limit`
