# Native library reference

Libraries are compiler-resolved declarations backed by C++ runtime functions; no library function uses an interpreter. Library failures raise typed errors (see [error handling](../docs/errors.md)). Import a module with `import name` (or `import name as alias`) and call `name.function(...)`.

| Module | Contents |
|---|---|
| core (implicit) | `print`, `input`, `typeof`, `len`, casts, `string(value)`, strings, collections, `Result` |
| built in (implicit) | `vector2`, `vector3`, `vector4` — [built-in vectors](../docs/types.md#built-in-vectors); `slice` (`a:b`) — [slices](../docs/collections.md#slices) |
| `collections` | `range` |
| `desktop` | native windows with events and JavaScript bindings — [desktop](../docs/desktop.md) |
| `flywheel` | run other Flywheel files and get their return values — [flywheel](#flywheel) |
| `fs` | files, directories, and paths |
| `gc` | cycle collection: `collect`, `step`, `pause`, `resume`, `paused`, `pending`, `threshold` — [runtime](../docs/runtime.md#cycle-collection) |
| `hot` | hot reload under `flywheel --hot`: `reload`, `enabled` — [tooling](../docs/tooling.md#hot-reload) |
| `html`, `svg` | tag sets (`import html.*`, `import svg.*`), rendering, tree queries — [HTML tools](../docs/html-dom.md) |
| `io` | stream-style terminal I/O and files — [input and processes](../docs/input-processes.md) |
| `json` | parsing, querying, encoding, typed decoding, files, `<json>` literals |
| `math` | numeric functions and random numbers |
| `net` | TCP sockets and name resolution |
| `os` | environment, arguments, child processes — [input and processes](../docs/input-processes.md) |
| `regex` | regular expressions |
| `testing` | assertions and lifetime metrics — [tooling](../docs/tooling.md) |
| `thread` | tasks, channels, mutexes — [concurrency](../docs/concurrency.md) |
| `time` | clocks, sleeping, calendar dates, formatting, and the `time` unit namespace (`90s`, `t in min`) |
| `web` | HTTP and HTTPS servers and client |
| `crypto` | SHA-256, SHA-1, MD5, HMAC, secure random numbers |
| `encoding` | base64, base64url, hex, URL and form encoding |
| `uuid` | random (v4) and time-ordered (v7) UUIDs |
| `compress` | gzip, zlib, deflate, CRC-32, zip archives |
| `sqlite` | SQLite 3 databases |
| `toml`, `yaml` | configuration formats, parsed to `json.value` |
| `ffi` | calling functions of shared libraries at run time — [ffi](#ffi) |
| `cli`, `ansi`, `bench`, `xml`, `markdown`, `websocket`, `csv`, `url`, `log`, `args`, `bigint`, `decimal`, `random`, `metric`, `imperial`, `cogwheel`, `vecmath` | [library modules written in Flywheel](#library-modules) |

## Strings

Strings are immutable UTF-8; lengths and indices count characters. Negative slice indices count from the end, and slice bounds are clamped.

| Member | Result |
|---|---|
| `.length`, `len(s)` | number of characters |
| `s[i]` | `char` at index `i` (`IndexError` when out of range) |
| `s[a..b]`, `s[a..<b]`, `.slice(start)`, `.slice(start, end)` | substring |
| `.upper()`, `.lower()` | case mapping (ASCII, Latin-1, Latin Extended-A, Greek, Cyrillic; one character to one character) |
| `.trim()`, `.trim_start()`, `.trim_end()` | remove Unicode whitespace |
| `.split()` | split on runs of whitespace, dropping empty pieces |
| `.split(separator)` | split on an exact string, keeping empty pieces |
| `.lines()` | split on LF / CRLF / CR |
| `.chars()` | `char[]` |
| `.find(sub)`, `.find_last(sub)` | character index or -1 |
| `.contains(sub)`, `.starts_with(sub)`, `.ends_with(sub)`, `.count(sub)` | searching (the argument may be a `char`) |
| `.replace(old, new)` | replace every occurrence |
| `.pad_start(width, fill = " ")`, `.pad_end(width, fill = " ")` | pad to a width |
| `.reverse()`, `.repeat(n)`, `.is_empty()` | |
| `separator.join(sequence)`, `sequence.join(separator)` | concatenate items |
| `sub in s`, `'c' in s` | containment |

`int("42")`, `double("1.5")`, `bool("true")`, and `char("x")` parse strings; `string(value)` formats any value.

## math

Constants `PI`, `TAU`, `E`, `INF`, `NAN`. Functions taking and returning `double`: `sqrt`, `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `atan2(y, x)`, `hypot(x, y)`, `exp`, `log(x)`, `log(x, base)`, `log10`, `log2`, `pow(a, b)`, `cbrt`, `floor`, `ceil`, `round` (half away from zero), `trunc`. `is_nan(x)` and `is_finite(x)` return bool.

Integer helpers return `int`: `gcd(a, b)` (non-negative; `gcd(0, 0)` is 0), `lcm(a, b)` (non-negative; 0 when either is 0), and `factorial(n)` (`ValueError` for a negative `n`, `NumericError` above 20!, which overflows). `sign(x)` is -1, 0, or 1 in the argument's type (NaN stays NaN).

`abs(x)`, `min(a, b, ...)`, `max(a, b, ...)`, and `clamp(x, low, high)` keep the type of their numeric arguments (`math.abs(-5)` is an `int`; `abs` of the minimum integer raises `NumericError`). `random()` returns a double in [0, 1), `random_int(low, high)` an inclusive integer, and `seed(n)` makes the sequence repeatable. The generator is per thread.

## fs

| Function | Behavior |
|---|---|
| `exists(path)`, `is_dir(path)`, `is_file(path)` | bool |
| `read(path)`, `write(path, text)`, `append(path, text)` | whole-file text |
| `try_read(path)` | `Result<string, FileError>` |
| `size(path)` | bytes |
| `list(path)` | sorted names in a directory |
| `walk(path)` | sorted relative paths of everything below a directory |
| `mkdir(path)` | create a directory and any missing parents |
| `copy(from, to)`, `move(from, to)` | copy (recursively, overwriting) or rename |
| `remove(path)`, `remove_all(path)` | remove a file or empty directory; remove a tree and return the count |
| `join(a, b, ...)` / `join(string[])` | join path parts |
| `basename`, `dirname`, `extension`, `stem`, `absolute`, `normalize` | path text |
| `cwd()`, `temp_dir()` | current and temporary directories |

Paths are UTF-8 strings and are returned with `/` separators. Failures raise `FileError`.

## time

| Function | Behavior |
|---|---|
| `monotonic()` | seconds from a steady clock, for measuring durations |
| `sleep(seconds)` | pause the calling thread; takes a number of seconds or a time quantity (`time.sleep 500ms`, `time.sleep delay`), converted to seconds |
| `now()` | wall-clock seconds since the Unix epoch |
| `format(seconds, pattern = "%Y-%m-%dT%H:%M:%SZ")` | UTC text using `strftime` patterns |
| `format_local(seconds, pattern = "%Y-%m-%d %H:%M:%S")` | local-time text |
| `parse(text, pattern = "%Y-%m-%dT%H:%M:%SZ")` | seconds, reading the text as UTC |
| `date(seconds)`, `local_date(seconds)` | a `time.datetime` with `year`, `month`, `day`, `hour`, `minute`, `second`, `weekday` (0 = Sunday), `yearday` |
| `from_date(year, month, day, hour = 0, minute = 0, second = 0.0)` | seconds for a UTC calendar time |
| `delay(seconds)`, `sleep_ms(milliseconds)` | pause the calling thread (`delay` is `sleep`); a time quantity keeps its own unit |
| `millis()` | integer milliseconds from the steady clock |
| `elapsed(start)` | seconds since `start`, a `monotonic()` reading |
| `unix()` | integer seconds since the Unix epoch |
| `today()`, `clock()` | the local date (`2026-11-04`) and time (`14:05:09`) |
| `timestamp()` | the current UTC time as ISO 8601 (`2026-11-04T13:05:09Z`) |

## regex

ECMAScript regular expressions (the syntax of JavaScript), applied to the characters of the text, as strings are: `.` and character classes such as `[^a]` match whole characters, so `regex.find(".", "é")` is `"é"`. Shorthand classes (`\w`, `\d`, `\s`, `\b`) and case-insensitive matching cover ASCII only. On Windows, characters outside the Basic Multilingual Plane (such as most emoji) are matched as two units. Patterns are compiled once and cached per thread. Invalid patterns raise `RegexError`.

| Function | Result |
|---|---|
| `matches(pattern, text)` | the whole text matches |
| `contains(pattern, text)` | some part matches |
| `find(pattern, text)` | `string?`: the first match |
| `find_all(pattern, text)` | every match |
| `groups(pattern, text)` | `string[]?`: the capture groups of the first match |
| `replace(pattern, text, replacement)` | replace every match; `$1` refers to groups |
| `split(pattern, text)` | split around matches |

## json

`json.parse(text)` returns a `json.value`. `value["key"]` reads an object field (`JsonError` when missing) and `value[0]` an array element. `json.get(value, key)`, `json.at(value, index)`, `json.has(value, key)`, `json.length(value)`, `json.keys(value)`, `json.items(value)` (`json.value[]`), `json.is_null(value)`, and `json.kind(value)` (`null`, `bool`, `number`, `string`, `array`, `object`) inspect documents; `json.as_string`, `as_int`, `as_double`, `as_bool` convert scalars. `json.stringify(value)` renders a `json.value` with sorted keys.

`json.encode(value, indent = 0)` encodes any value: numbers, bools, strings, chars and enum names as strings, null, optional values, arrays, tuples, and sets as arrays, maps as objects (non-string keys are stringified), class instances as objects in field order, `Result` as `{"ok": ...}` or `{"error": ...}`, errors as `{"type", "message"}`, `json.value` as itself, and markup as its HTML string. Functions, weak references, resources, and cycles raise `JsonError`. `indent > 0` pretty-prints.

`json.load(path)` reads and parses a JSON file, and `json.dump(value, path, indent = 0)` writes `json.encode(value, indent)` to one. `json.loads(text)` and `json.dumps(value, indent = 0)` are other names for `json.parse` and `json.encode`.

A `<json>...</json>` literal is a `json.value` written in place. Its contents are raw JSON, checked at compile time; braces and quotes inside are JSON, not interpolation:

```flywheel
import json
var config = <json>{"name": "demo", "ports": [8000, 8001], "debug": false}</json>
print json.as_int(config["ports"][0])
class Config
    string name
    int[] ports
    bool debug
end
Config typed = json.decode(config)   # convert to a Flywheel object
```

`json.decode(text)` converts JSON into the type the result is assigned to; `json.decode<T>(text)` names it explicitly. The argument may be a string or a `json.value`. `Class.from_json(text)` is the same for a class. Decoding supports every scalar, `char`, enums (by name), optional types (`null` becomes null), arrays, `tuple<T>`, fixed tuples, sets, maps with string, integer, bool, char, or enum keys, nested and generic classes, and `json.value`. Class fields are read by name; missing fields use their declared default, or null for optional fields, and are otherwise an error. Extra fields are ignored. Decoding builds instances field by field without running `init`.

```flywheel
import json
class Address
    string city
    int? zip = null
end
class Person
    string name
    int age = 0
    Address[] homes = []
end
Person p = json.decode("{{\"name\": \"Ann\", \"homes\": [{{\"city\": \"Oslo\"}}]}}")
print json.encode(p)
```

## flywheel

Runs other Flywheel programs with the compiler that built the current program (set `FLYWHEEL_COMPILER` to use another; `flywheel` on `PATH` is the fallback), so the `flywheel` command need not be installed. Each function waits for the program and returns its top-level return value as a `json.value` (see [return values](../docs/tooling.md#return-values-export-and-debug)), or JSON `null` when it returns nothing. A program that fails to compile or ends with an uncaught error raises `ProcessError`; its messages go to the terminal. Relative paths start at the working directory, and the file may be a URL.

| Function | Runs |
|---|---|
| `run(file, string[] args = [])` | `flywheel --run`; a top-level `return` hands back its value instead of exiting |
| `desktop(file, string[] args = [])` | `flywheel --desktop`, returning when the window closes |
| `serve(file, port = 8000, host = "127.0.0.1")` | `flywheel --serve` |
| `debug(file, string[] args = [])` | `flywheel --debug`, which also prints the value and run time |
| `export(file, output, string[] args = [])` | `flywheel --export`, writing the value to `output` |

```flywheel
import flywheel
import json
var stats = flywheel.run("stats.fw", ["2026"])
print json.as_int(stats["total"])
flywheel.export("report.fw", "report.html")
```

## net

| Function or method | Behavior |
|---|---|
| `net.resolve(host)` | the host's IPv4/IPv6 addresses |
| `net.connect(host, port, timeout = 0.0)` | a connected `net.socket` (trying each address) |
| `net.listen(host, port)` | a `net.listener`; port 0 picks a free port; `"::"` and `"0.0.0.0"` listen on all interfaces |
| `listener.accept()` | wait for a client; returns a `net.socket` |
| `listener.port()`, `socket.port()` | local port |
| `socket.send(text)` | send all bytes |
| `socket.receive(limit = 65536)` | up to `limit` bytes; `""` at end of stream |
| `socket.receive_line()` | `string?`: the next line without its line ending; null at end of stream |
| `socket.set_timeout(seconds)` | receive/send timeout |
| `address()`, `peer()` | `"host:port"` of either end (IPv6 hosts in brackets) |
| `close()` | close the socket; sockets also close when released |
| `net.udp()`, `net.udp(port)`, `net.udp(host, port)` | a `net.udp_socket` bound to the port (0, the default, picks a free one) on `host` (default `"0.0.0.0"`; `"::"` for IPv6, which also reaches IPv4 peers) |
| `udp.send_to(data, host, port)` | send one packet; returns whether it went out (`false` when the system dropped it) |
| `udp.connect(host, port)`, `udp.send(data)` | set the default peer, then send to it |
| `udp.receive()` | `string?`: the next packet, or null at once when none has arrived |
| `udp.sender()`, `udp.reply(data)` | `"host:port"` of the last packet's sender; send back to it |
| `udp.wait(seconds)` | wait up to that long for a packet; returns whether one is ready |
| `udp.port()`, `udp.address()`, `udp.close()` | as for TCP sockets |

Strings carry arbitrary bytes, so binary protocols work, but `length` counts UTF-8 characters. Failures raise `NetworkError`. TCP sockets block; combine them with [threads](../docs/concurrency.md) to serve several clients.

UDP sockets never block, which suits a game loop: call `receive()` until it returns null once per tick, and send each tick's input with `send` or `send_to`. Packets can be lost, repeated, or reordered, and hold at most 65507 bytes. The last name `send_to` looked up is remembered, so sending to the same host every tick does not resolve it again.

```flywheel
import net
var link = net.udp(7000)
link.connect("192.168.1.20", 7000)
link.send("input 812 6")
var packet = link.receive()
while packet != null do
    print link.sender(), packet
    packet = link.receive()
end
```

## os

`env(name)` reads an environment variable (empty when unset), `args()` returns program arguments, `exit(code)` ends the program, and `pid()` is this program's process ID. `run`, `process`, `pipeline`, `shell`, and `command`, and the background processes of `start`, `alive`, `wait`, and `kill`, are described in [input and processes](../docs/input-processes.md).

## testing

`assert(bool, message = "")`, `assert_equal(actual, expected, message = "")`, `fail(message)`, `expect_error(ErrorType, function)` (returns the error), and `live_objects()`; see [tooling](../docs/tooling.md).

## web

`web.serve(route, handler, port, host = "127.0.0.1")` registers a GET route (also answering HEAD) and returns the listener URL including the route. `web.route(method, route, handler, port, host)` registers any method (`"*"` matches all). `web.static(prefix, directory, port, host)` serves files. Port `0` opens a new listener on a free port; use a fixed port to put several routes on one listener. `host` may be an IPv4 or IPv6 address or a host name: `"0.0.0.0"` or `"::"` listen on all interfaces.

```flywheel
import html.*
import web
map<string, string> users = {"1": "Ann"}
function user(web.request req) returns web.response
    var id = req.params["id"]
    if id in users do
        return web.html(<p>User {users[id]}</p>)
    end
    return web.text("no user " + id, 404)
end
web.serve("/users/:id", user, 8000, "0.0.0.0")
```

A handler takes no arguments or one `web.request`, and returns `element`, `fragment`, `string` (sent as `text/plain`), or `web.response`. Handlers can be named functions or lambdas. A pattern segment `:name` captures one path segment into `req.params["name"]`, and a trailing `*` captures the rest of the path. Unknown paths return 404; a known path with the wrong method returns 405 with an `Allow` header.

`web.request` has `method`, `path` (percent-decoded), `query`, `headers` (lower-cased names; repeats joined with `, `), `body`, `params`, `form` (parsed from `application/x-www-form-urlencoded` bodies), and `remote` (the client's IP address, such as `127.0.0.1` or `::1`). `web.response` has `status` (100..599), `body`, and `headers`. `web.text`, `web.html` (accepts markup), `web.json` (a string or `json.value`), and `web.redirect` (sets `location`, default status 302) build responses with an optional status.

`web.tls(certificate_file, key_file, port, host)` serves that port over HTTPS using PEM files and returns its `https://` URL; register routes on the same port afterwards. TLS (1.2 and 1.3) uses the Mbed TLS library built into the runtime; RSA and EC keys are supported, and a key that does not match the certificate raises `FileError`.

The runtime enters its request loop after top-level startup code completes, or explicitly with `web.wait()`. One thread multiplexes every listener and connection with non-blocking sockets, so slow or idle clients do not hold up others. HTTP/1.1 connections stay open for further requests (`Connection: keep-alive`) until the client closes them, asks to close, or stays idle for 15 seconds. Request bodies may use `Content-Length` or `Transfer-Encoding: chunked`. Headers are limited to 64 KiB and bodies to 8 MiB.

Handlers run one at a time on the serving thread by default. `web.workers(n)` (called before serving starts) runs them on `n` threads; see [concurrency](../docs/concurrency.md#web-handlers). An uncaught handler error stops the listeners and propagates from the request loop; wrap `web.wait()` in try/catch to handle it.

### HTTP client

| Function | Request |
|---|---|
| `web.get(url, headers = {})` | GET |
| `web.post(url, body, headers = {})`, `put`, `patch` | with a body; a `json.value` body is sent as JSON |
| `web.delete(url, headers = {})`, `web.head(url, headers = {})` | DELETE, HEAD |
| `web.fetch(method, url, body = "", headers = {}, timeout = 30.0)` | any method, with a timeout in seconds |

Each returns a `web.response` with `status`, `body`, and `headers` (lower-cased names). Any status, including 404 and 500, is a response; connection, TLS, and protocol failures raise `HttpError`. Redirects are followed (up to 10; 303, and 301/302 after POST, continue as GET; credentials are not sent to another host). Chunked and gzip/deflate-encoded bodies are decoded. `https://` uses the built-in Mbed TLS library with certificate and host-name verification against the system's root certificates: the Windows root store, or the distribution's CA bundle on Linux (`SSL_CERT_FILE` / `SSL_CERT_DIR` override it). Headers are `map<string, string>`; `User-Agent: Flywheel` and `Accept-Encoding: gzip, deflate` are sent unless given.

```flywheel
import web
import json
var r = web.get("https://api.example.com/items", {"Authorization": "Bearer token"})
if r.status == 200 do
    print json.parse(r.body)
end
var created = web.post("https://api.example.com/items", json.parse("{{\"name\": \"x\"}}"))
print created.status
```

## crypto

| Function | Result |
|---|---|
| `sha256(text)`, `sha1(text)`, `md5(text)` | lower-case hex digest |
| `sha256_bytes(text)`, `sha1_bytes`, `md5_bytes` | the raw digest bytes |
| `hmac_sha256(key, text)`, `hmac_sha1`, `hmac_md5` (and `_bytes` forms) | HMAC |
| `random_bytes(n)`, `random_hex(n)` | `n` bytes from the operating system's secure random source (raw, or as hex) |
| `token(n = 32)` | `n` secure random bytes as unpadded base64url, for session ids and API keys |
| `random_int(low, high)` | a secure random integer in the inclusive range |
| `secure_equal(a, b)` | constant-time comparison for secrets |

SHA-1 and MD5 are for compatibility (checksums, legacy protocols), not for security.

## encoding

`base64_encode`/`base64_decode`, `base64url_encode`/`base64url_decode` (URL-safe, unpadded), `hex_encode`/`hex_decode`, `url_encode`/`url_decode` (percent-encoding of everything except unreserved characters), and `form_encode`/`form_decode` (as `url_*`, with `+` for spaces). Strings hold arbitrary bytes, so binary data round-trips. Malformed input raises `ValueError`.

Binary protocols read and build bytes with `byte_length(text)` (the length in bytes, not characters), `byte_at(text, index)` (0 to 255; negative indices count from the end), `byte_slice(text, start, end)` (by byte offsets, clamped; `end` may be left out), `byte(n)` (a one-byte string), and `xor(data, key)` (each byte XOR the key, repeated), which masks WebSocket frames, among others.

## ffi

`ffi` calls functions of shared libraries at run time, without compiling anything (for C sources and headers compiled with the program, see [native imports](../docs/modules.md#native-imports-c-c-rust-and-zig)):

```flywheel
import ffi
var libm = ffi.open("m")                      # libm.so.6, libm.dylib, or m.dll
var cos = ffi.symbol(libm, "cos")
print ffi.call(cos, "double(double)", 0.5)
var libc = ffi.open("")                       # the program itself and the C library
print ffi.call(ffi.symbol(libc, "strlen"), "size_t(const char *s)", "héllo")   # 6
```

| Function | Behavior |
|---|---|
| `open(name)` | a library handle (`int`): a path, or a short name tried as `libNAME.so`, `libNAME.so.N`, `libNAME.dylib`, or `NAME.dll`; `""` is the program itself |
| `symbol(library, name)` | the address of a function or variable (`RuntimeError` when missing) |
| `call(function, signature, args...)` | calls it; `signature` is a string literal such as `"double(double, int)"` or just a result type (`"int"`, the parameters then follow the arguments' types) |
| `string(address)` | the NUL-terminated text at an address (`""` for 0) |
| `close(library)` | unloads a library |

Signature types: `int`, `long`, `int64`, `size_t` (64-bit integers); `int32`, `short`, `char`, `unsigned`, `uint8`... (32-bit and smaller, sign-extended); `bool`; `double`; `float`; `string` or `const char *` (a Flywheel string passed as its bytes, or a returned C string copied); `pointer` or any `T *` (an address as an `int`); and `void` for no result. Parameters may be named (`double x`). A call takes up to 12 arguments: on x86-64 Linux and macOS at most 6 of integer class and 8 floating; on ARM64 8 and 8. Variadic functions such as `printf` are not supported, structs are passed by address only, and the function must use the platform's C calling convention. `ffi` is not available in `--web` builds. Wrong signatures are undefined behavior, as in C.

## uuid

`uuid.v4()` returns a random UUID and `uuid.v7()` one that starts with the Unix time in milliseconds (so v7 ids sort by creation time); both come from the secure random source. `uuid.is_valid(text)` checks the 8-4-4-4-12 hexadecimal form.

## compress

| Function | Result |
|---|---|
| `gzip(text, level = 6)`, `gunzip(data)` | gzip format (concatenated members are joined when decompressing) |
| `zlib(text, level = 6)`, `unzlib(data)` | zlib format |
| `deflate(text, level = 6)`, `inflate(data)` | raw DEFLATE |
| `crc32(text)` | CRC-32 checksum |
| `zip(map<string, string> files)` | a zip archive of file name → contents |
| `unzip(data)` | `map<string, string>` of the archive's files (directories skipped) |

Levels run from 0 (stored) to 9. The implementation is built in (no zlib dependency) and reads everything standard tools write; compression uses fixed Huffman codes, so archives are somewhat larger than zlib's. Corrupt data or failed checksums raise `ValueError`.

## sqlite

`sqlite.open(path)` opens (or creates) a database and returns a `sqlite.database`; `":memory:"` is a private in-memory database. SQLite 3 is built into the runtime, so no system library is needed.

| Method | Behavior |
|---|---|
| `execute(sql, values...)` | runs statements that return no rows; returns the number of changed rows |
| `query(sql, values...)` | runs a query; the rows are a `json.value` array of objects keyed by column name |
| `last_insert_id()` | the rowid of the last insert |
| `close()` | closes the database (also closed when released) |

`?` parameters take the extra arguments in order: numbers, `bool` (as 0/1), `char`, strings, enums (their index), and null (`int?` and other nullable values bind NULL when null). Integers, reals, text, and NULL come back as JSON numbers, strings, and null, so `json.decode` turns rows into classes. Errors raise `DatabaseError`. A database may be shared between threads; its operations run one at a time.

```flywheel
import sqlite
import json
class User
    int id
    string name
end
var db = sqlite.open("app.db")
db.execute("create table if not exists users (id integer primary key, name text)")
db.execute("insert into users (name) values (?)", "Ann")
User[] users = json.decode(db.query("select id, name from users where id > ?", 0))
print users
```

## toml and yaml

`toml.parse(text)` reads TOML 1.0 and `yaml.parse(text)` reads YAML 1.2 (core schema); both return a `json.value`, so `json.decode` turns a configuration file into classes. Dates and times become strings. Invalid documents raise `ValueError` with the line number.

YAML support covers block mappings and sequences, flow collections, plain, quoted, literal (`|`), and folded (`>`) scalars with chomping, anchors and aliases, merge keys (`<<`), comments, and one document (`---`, `...`). Tags are ignored. `yes`/`no` are strings, as YAML 1.2 specifies.

## Library modules

These modules are written in Flywheel and built into the compiler; import them like any module.

### cli

Command-line programs with subcommands and generated help:

```flywheel
import cli
var app = cli.app("notes", "Keeps notes.", "1.2.0")
app.flag("verbose", "v", "print more")
var add = app.command("add", "add a note")
add.option("tag", "t", "a tag for the note", "misc")
add.positional("text", "the note")
var args = app.parse()                   # os.args() by default
if args.command == "add" do
    print "adding", args.get("text"), "tagged", args.get("tag"), args.flag("verbose")
end
```

`flag(name, short, help)`, `option(name, short, help, default_value, required, env)` (with `env`, an environment variable supplies a value that was not given), `positional(name, help, many, required, default_value)`, and `command(name, help)` (which returns the subcommand, to declare its own arguments; subcommands nest) all chain. The parent's flags and options also apply after a subcommand. `parse` prints help for `-h`/`--help` and the version for `--version` (when the app has one) and exits 0; for a bad command line it prints the problem, the usage line, and a hint to standard error and exits 2, suggesting a close option name for a typo. `parse_or_throw` raises `cli.usage_error` (with `message` and `help`) instead. The `cli.result` has `command` (`""`, `"add"`, or nested such as `"remote add"`), `flag`, `get`, `has`, `integer`, `number`, and `list` (repeated options and `many` positionals). `args` (below) is the smaller parser without subcommands.

### ansi

Terminal styling and prompts. `bold`, `dim`, `italic`, `underline`, `inverse`, `strike`, the colors `black` ... `white` and `gray`, `color(text, name, background)` (also `bright_red` and the like), `rgb(text, r, g, b, background)`, and `color256(text, index, background)` return styled strings, which compose (`ansi.bold(ansi.red("x"))`). Styling is off when `NO_COLOR` is set or `TERM` is `dumb` (`FORCE_COLOR` or `set_enabled(true)` turns it on). `strip(text)` removes escape sequences, `width(text)` counts what shows, and `pad(text, columns)` pads styled text. `up`, `down`, `forward`, `back`, `move_to(row, column)`, `clear_screen`, `clear_line`, `hide_cursor`, `show_cursor`, `save_cursor`, and `restore_cursor` return control sequences; `status(text)` rewrites the current line. `progress(done, total, columns)` draws a bar, and `table(rows, header)` aligns columns. `prompt(question, default_value)`, `confirm(question, default_value)`, and `choose(question, options, default_index)` ask on the terminal.

### bench

`bench.run(name, work, seconds = 1.0)` warms `work` (a `function()`) up, repeats it in batches for about `seconds`, prints the result, and returns it; `measure` does the same without printing. A `bench.result` has `name`, `calls`, and per-call `mean`, `median`, `best`, `worst`, and `deviation` in seconds, plus `per_second()` and `spread()` (percent). `bench.compare(results)` returns a table, fastest first, with each one's slowdown relative to the fastest. `bench.seconds(work)` times one call, `bench.timer()` is a stopwatch (`lap`, `elapsed`, `reset`), and `bench.duration(seconds)` formats a time as ns, us, ms, or s.

### xml

`xml.parse(text)` returns the root `xml.node`. A node has `name` (`""` for text), `attributes`, `children`, and `content` (of text), with `get(key, default_value)`, `has(key)`, `child(name)` (the first child element, or null), `all(name)` (every element below, `"*"` for all), `element_children()`, `text()` (all text below), `set(key, value)`, `add(node)`, `add_text(text)`, and `encode(indent)` (`print` writes the XML). `xml.element(name, attributes)` and `xml.text(value)` build nodes, and `xml.escape`/`xml.unescape` convert text. Comments, processing instructions, the DOCTYPE, and whitespace-only text are skipped; CDATA becomes text; predefined entities and character references are decoded. Malformed input raises `ValueError` with the line.

### markdown

`markdown.render(text)` returns HTML for headings, paragraphs, line breaks, emphasis, strong, strikethrough, code spans, fenced (with a `language-` class) and indented code, block quotes, nested and task lists, links, images, autolinks, tables with alignment, and rules. Raw HTML is escaped, so untrusted text is safe to render. `markdown.tree(text)` returns the same as markup nodes for use inside markup: `<html.article>{markdown.tree(notes)}</html.article>`.

### websocket

WebSocket servers and clients (RFC 6455) over `net`: `websocket.serve(port, handler, host = "0.0.0.0")` runs `handler(websocket.connection)` on a thread per client, `websocket.accept(socket)` upgrades a socket a `net.listener` accepted, and `websocket.connect("ws://host:port/path", headers)` connects. A connection has `send(text)`, `send_binary(data)`, `ping()`, `receive()` (the next message, answering pings; null once closed; `last_binary` tells binary from text), `close(code, reason)`, and `path`, `headers`, and `open`. A page connects with `new WebSocket("ws://" + location.hostname + ":8081/")` to a server beside its `web` server. `wss://` needs a TLS proxy for now.

### cogwheel

[Cogwheel](https://github.com/pmorphia/cogwheel) configuration files (`.cw`): Markdown where
headings are sections and quote lines with `=` are entries (`> name = danny`).

```flywheel
import cogwheel
var conf = cogwheel.confile("main.cw")
print conf["#Main"]["#User Section"][">name"]             # a section, then an entry
print conf.getById("User Section").get("email")           # a section at any depth
print conf.selectorAll()[">name"]                         # an entry at any depth
conf.getById("User Section").set("name", "ann")
conf.save()                                                # rewrites only the changed line
```

`cogwheel.parse(text)` and `cogwheel.confile(path)` return a `cogwheel.node` (`kind`, `name`,
`value`, `level`, `children`). `node["#Name"]` and `node[">key"]` (or `node["key"]`) search the
direct children and raise `KeyError`; `find` returns `Node?`, `has` a bool, `find_all` every
match. `get`, `get_or`, `get_int`, `get_float`, `get_bool`, and `get_list` read values
(`ValueError` when they don't convert); `sections()`, `entries()`, `keys()`, `text()`, and
`to_map()` list contents; `set`, `add_section`, `add_text`, and `remove` change it; `source()`,
`string(node)`, and `save(path = "")` write `.cw` text (an entry formats as its value). Markup
builds documents: `cogwheel.from_markup(<cogwheel.cw><cogwheel.heading name="Main"><cogwheel.conf
key="name" value="danny"></cogwheel.heading></cogwheel.cw>)`, with `rawstr` for text, and
`cogwheel.render(element)` writes one as `.cw` text.

### csv

`csv.parse(text, separator = ',')` returns `string[][]`; `csv.parse_records(text, separator)` uses the first row as column names and returns `map<string, string>[]`. `csv.format(rows, separator)` and `csv.format_row(fields, separator)` write CSV (RFC 4180: fields with separators, quotes, or line breaks are quoted; lines end with CRLF).

### url

`url.parse(text)` returns a `url.url` with `scheme`, `user`, `host`, `port` (0 when absent), `path`, `query`, and `fragment`, plus `params()` (decoded query), `effective_port()`, and `to_string()`. `url.join(base, reference)` resolves a relative reference (RFC 3986); `url.encode`/`url.decode` percent-encode; `url.parse_query(text)` and `url.query_string(map)` convert query strings.

### log

`log.debug`, `log.info`, `log.warn`, and `log.error` take a message and optional `map<string, string>` fields and write `2026-10-30T12:00:00.000Z INFO  message key=value` lines to standard error. `log.set_level(log.level.Debug)` or `log.set_level_name("warn")` changes the threshold (default `Info`), `log.use_json(true)` writes JSON lines, and `log.to_file(path)` appends to a file.

### args

```flywheel
import args
import os
var cli = args.parser("resize", "Resizes images.")
cli.flag("verbose", "v", "print each file")
cli.option("width", "w", "target width in pixels", "800")
cli.positional("files", "images to resize", true)
var parsed = cli.parse(os.args())
print parsed.flag("verbose"), parsed.integer("width"), parsed.list("files")
```

Flags (`--verbose`, `-v`, combined `-vq`), options (`--width 640`, `--width=640`, `-w640`; repeated options collect into `list(name)`), positionals (`many` collects the rest), and `--` for literal arguments. `parse` prints generated help for `-h`/`--help` and exits 0, or prints the problem and usage to standard error and exits 2; `parse_or_throw` raises `args.usage` instead. `get`, `integer`, `number`, `flag`, `list`, and `has` read the results.

### random

Pseudo-random values from the same per-thread generator as `math.random`, so `random.seed(n)` (or `math.seed(n)`) makes both repeatable. For secrets use `crypto`.

| Function | Result |
|---|---|
| `seed(n)` | restart the sequence from `n` |
| `random()` | a double in [0, 1) |
| `integer(low, high)` | an int in the inclusive range |
| `below(n)` | an int in [0, n), for indexes |
| `uniform(low, high)` | a double in [low, high) |
| `chance(p = 0.5)` | `true` with probability `p` |
| `normal(mean = 0.0, stddev = 1.0)` | a normally distributed double |
| `choice(items)` | one item of an array (`IndexError` when empty) |
| `weighted(items, weights)` | one item, chosen in proportion to its `double` weight |
| `shuffle(items)` | shuffle an array in place |
| `shuffled(items)` | a shuffled copy |
| `sample(items, count)` | `count` items from distinct positions, in random order |

```flywheel
import random
var deck = ["A", "K", "Q", "J"]
random.shuffle(deck)
print random.choice(deck), random.integer(1, 6), random.sample(deck, 2)
print random.weighted(["common", "rare"], [9.0, 1.0])
```

Invalid ranges, probabilities, weights, and sample counts raise `ValueError`.

`random.generator(seed = 0)` is a generator with its own state, for simulations that must replay exactly (games with rollback or replays, procedural levels, tests): nothing else moves its sequence, and the same seed gives the same numbers on every Flywheel flavor and machine. It has the functions above as methods (`random`, `integer`, `below`, `uniform`, `chance`, `normal`, `choice`, `weighted`, `shuffle`, `shuffled`, `sample`), plus `reseed(n)`, `copy()` (a second generator at the same point), and `step()` (the raw next value). Its state is six integer fields, so `deep_copy` of a game state saves the generator too, and restoring the copy replays the same numbers. The algorithm is MRG32k3a (period about 2^191); its arithmetic stays exact in 53 bits, which is what makes it the same everywhere.

```flywheel
import random
var rng = random.generator(2026)
var saved = deep_copy(rng)
print rng.integer(1, 6) == saved.integer(1, 6)   # true
```

### vecmath

Matrices and quaternions for games and graphics, in `double`s, over the built-in [`vector3` and `vector4`](../docs/types.md#built-in-vectors) (which carry the vector operations: `normalized`, `lerp`, `cross`, and so on). Both are [structs](../docs/types.md#structs): they are copied like numbers, cost nothing to create, and are stored contiguously in arrays. Angles are in degrees, and y is up. Matrices are column-major, as shaders read them, and multiply column vectors: `a * b` applies `b` first.

| Type | Operations |
|---|---|
| `mat4()` (identity; fields `m0` … `m15`) | `*`, `transform(vector4)`, `transform_point(vector3)`, `transform_direction(vector3)`, `transposed`, `determinant`, `inverted` (`ValueError` when singular), `translated`, `rotated`, `scaled`, `at(row, column)`, `row`, `column` (`vector4`), `values()` (16 doubles); `mat4.identity`, `translation`, `scaling`, `rotation(axis, degrees)`, `perspective(fov, aspect, near, far)`, `orthographic`, `look_at(eye, target, up)` |
| `quat()` (no rotation) | `*`, unary `-`, `rotate(vector3)`, `conjugate`, `inverted`, `normalized`, `dot`, `length`, `slerp(to, t)`, `to_matrix`, `axis`, `angle`; `quat.identity`, `from_axis_angle(axis, degrees)`, `from_euler(pitch, yaw, roll)`, `between(from, to)` |

```flywheel
import vecmath.*
var turn = quat.from_axis_angle(<vector3 0 1 0>, 90)
var model = mat4.translation(<vector3 10 0 0>) * turn.to_matrix()
print model.transform_point(<vector3 1 0 0>)     # <vector3 x=10 y=0 z=-1>
var view = mat4.perspective(60, 16 / 9.0, 0.1, 100) * mat4.look_at(<vector3 0 2 5>, vector3(), <vector3 0 1 0>)
```

Libraries that re-export vecmath share its types: [Aperture](../aperture/README.md)'s `ap.mat4` is `vecmath.mat4` (through `public import vecmath.*`).

Library type names are lowercase, like native ones (`desktop.window`, `json.value`): `args.parser`, `bigint.bigint`, `cogwheel.node`, `decimal.decimal`, `log.level`, `random.generator`, `url.url`, `vecmath.mat4`, `vecmath.quat`. The capitalized names of earlier versions (`Mat4`, `random.Generator`, ...) still resolve to the same types.

### metric and imperial

Units of measure (see [units](../docs/units.md#unit-libraries)). `import metric` declares the namespaces `length` (`mm`, `cm`, `m`, `km`, ...), `area` (`m2`, `ha`, ...), `volume` (`ml`, `l`, `m3`, ...), `weight` (`g`, `kg`, `t`, ...), and `speed` (`mps`, `kmph`), with the relations length × length = area, area × length = volume, and length / time = speed. `import imperial` declares the same namespaces in British imperial units (`inch`, `ft`, `yd`, `mi`; `sqft`, `acre`; `floz`, `pt`, `gal`; `oz`, `lb`, `st`; `fps`, `mph`). Both import `time`, whose `time` namespace has `ns`, `us`, `ms`, `s`, `min`, `h`, `d`, and `wk`. With both imported, qualify the namespace: `float[metric.length]`. `imperial` imports `metric` and relates each pair of namespaces, so `1m + 1ft` is `1.3048m` (the second value is converted to the first one's unit) and `5ft in cm` is `152.4cm`.

```flywheel
import metric
import time
float[length] trip = 12.5km
print trip / 30min in kmph      # 25kmph
```

### bigint and decimal

`bigint.of(int)` and `bigint.parse(text)` create arbitrary-precision integers with `+ - * // %`, comparisons, `pow`, `abs`, `divmod`, `to_int`, and `to_string`. Division truncates toward zero like `int`.

`decimal.parse("19.99")` and `decimal.of(n)` create exact decimal numbers for money: `+ - *` are exact, `/` divides to 20 extra places, `divide(other, places, rounding)` and `round(places, rounding)` round with `decimal.rounding.HalfEven` (the default), `HalfUp`, `Down`, `Up`, `Floor`, or `Ceiling`. `normalized()` removes trailing zeros; text keeps the scale (`"1.50"`).

```flywheel
import decimal
var total = decimal.parse("19.99") * decimal.of(3)
print total, decimal.parse("0.1") + decimal.parse("0.2") == decimal.parse("0.3")   # 59.97 true
```

## collections, desktop, html

`collections.range(end)` and `range(start, end)` return `int[]`. The desktop and HTML APIs are documented in [desktop windows](../docs/desktop.md) and [HTML tools](../docs/html-dom.md); collection methods in [collections](../docs/collections.md). `html.parse(text)` reads HTML into a `fragment` that the HTML tools query and change (see [parsing HTML](../docs/html-dom.md#parsing-html)).
