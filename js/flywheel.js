/* flywheel.js — the Flywheel language in JavaScript.
 * https://github.com/fwlang/flywheel.js · MIT licence
 *
 * The real Flywheel compiler (github.com/fwlang/flywheel) is C++ on LLVM and produces native
 * executables, so it cannot run in a browser. flywheel.js is a tree-walking interpreter for the
 * language that mirrors the compiler's semantics and output formatting closely enough for
 * learning and prototyping: classes, interfaces, inheritance, enums with data, exhaustive-style
 * match, generics (erased), nullable values, closures, format specs, collections, Results,
 * exceptions, defer, reactive variables (`when`, `computed`), markup with components, and a browser-safe subset of the standard library.
 *
 * Static typing is not checked here; programs that the compiler would reject may still run.
 *
 * Works in a window, a Web Worker or Node: exposes `Flywheel` on the global object and as the
 * CommonJS export.
 */
(function (root) {
"use strict";
// This interpreter's version, and the Flywheel version whose semantics it follows
// (the __version__ and __flywheel__ built-in names).
const VERSION_NUMBER = "2.21", LANGUAGE_VERSION = "2.43";
// Languages of native imports, which flywheel.js reads but cannot run.
const NATIVE_LANGUAGES = { c: "C", cxx: "C++", objc: "Objective-C", rust: "Rust", zig: "Zig", swift: "Swift", fortran: "Fortran", go: "Go", js: "JavaScript", java: "Java" };

/* =========================================================================================
 * errors and control signals
 * ========================================================================================= */
class FwError { constructor(type, message) { this.type = type; this.message = message; } get name() { return this.type; } }
let activeInterp = null;  // the interpreter running now: a thrown error records its traceback
class FwThrow {           // a Flywheel exception in flight
  constructor(value) { this.value = value; this.trace = activeInterp ? activeInterp.traceFor(value) : null; }
}
class CompileError extends Error {
  constructor(msg, line, col) { super(msg); this.line = line; this.col = col; }
}
class ReturnSig { constructor(v) { this.v = v; } }
class BreakSig {}
class ContinueSig {}
const BREAK = new BreakSig(), CONTINUE = new ContinueSig();
const fail = (type, msg) => { throw new FwThrow(new FwError(type, msg)); };
const ERROR_TYPES = ["Error", "RuntimeError", "FileError", "InputError", "ProcessError", "IndexError", "KeyError",
  "NumericError", "AssertionError", "JsonError", "ResultError", "CastError", "SelectorError", "ValueError",
  "RegexError", "NetworkError", "HttpError", "DatabaseError", "DesktopError", "NativeError"];

/* =========================================================================================
 * lexer
 * ========================================================================================= */
const KEYWORDS = new Set(("if else while do for in end break continue return try catch finally throw and or not " +
  "var const function returns class component interface enum extends implements match case import as is this " +
  "attr super null true false defer readonly elements which unless otherwise").split(" "));
// words that are keywords only where one is expected
const SOFT_WORDS = new Set(("run when with spawn assert reactive computed struct error unitns unit unitconv constructor " +
  "destructor operator public private protected static void component").split(" "));
const OPS = ["..<", "//=", "**=", "..", "//", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=", "=>", "??",
  ".=", "**", "+", "-", "*", "/", "%", "<", ">", "=", "(", ")", "[", "]", "{", "}", ",", ".", ":", ";", "?", "@", "\\"];
// a line ending in one of these continues onto the next line
const CONTINUES = new Set(["+", "-", "*", "/", "//", "%", "==", "!=", "<=", ">=", "and", "or", "otherwise", "..", "..<",
  "=", "+=", "-=", "*=", "/=", "//=", "%=", "**", "**=", ".=", "=>", ",", "\\", "not"]);
// `<vector3 x=1 y=2 z=3>` is a vector value, written like a void element
const VECTOR_TAG = /^vector[234]$/;
const VOID_TAGS = new Set("area base br col embed hr img input link meta param source track wbr".split(" "));
const BOOL_ATTRS = new Set(("allowfullscreen async autofocus autoplay checked controls default defer disabled " +
  "formnovalidate hidden inert ismap itemscope loop multiple muted nomodule novalidate open playsinline readonly " +
  "required reversed selected").split(" "));
const isIdStart = c => /[A-Za-z_À-￿]/.test(c);
const isIdChar = c => /[A-Za-z0-9_À-￿]/.test(c);
const isTagStart = c => /[A-Za-z_]/.test(c);
const isTagChar = c => /[A-Za-z0-9_.:\-]/.test(c);

class Source {
  constructor(text, name) {
    this.text = text; this.name = name || "main.fw";
    // `void component Icon = ...` makes <Icon> a void tag (no `/>` or closing tag). Markup is
    // delimited while lexing, before declarations are parsed, so the names come from a scan.
    this.voids = new Set();
    for (const m of text.matchAll(/(?<![A-Za-z0-9_])void[ \t]+component[ \t]+([A-Za-z_][A-Za-z0-9_]*)/gi)) this.voids.add(m[1]);
    this.names = new Set();     // capitalized spellings of keywords that are names here: see keywordNames
    this.variants = false;      // a keyword was written with capitals
    this.lineStarts = [0];
    for (let i = 0; i < text.length; i++) if (text[i] === "\n") this.lineStarts.push(i + 1);
  }
  pos(off) {
    let lo = 0, hi = this.lineStarts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (this.lineStarts[mid] <= off) lo = mid; else hi = mid - 1; }
    return { line: lo + 1, col: off - this.lineStarts[lo] + 1 };
  }
  err(msg, off) { const p = this.pos(off); return new CompileError(msg, p.line, p.col); }
}

// Tokenize from `start`. With `stop` set, stops before a depth-0 "}" (or ":" when stop === "spec")
// and returns the position it stopped at; used for markup and interpolation expressions.
function tokenize(S, start, stop) {
  const src = S.text, toks = [];
  let i = start, depth = 0, spaceBefore = false;
  const last = () => toks[toks.length - 1];
  const push = (t, v, s, e) => { toks.push({ t, v, s, e, sp: spaceBefore }); spaceBefore = false; };
  const valueEnd = tk => tk && (tk.t === "num" || tk.t === "str" || tk.t === "char" || tk.t === "markup" ||
    tk.t === "json" || (tk.t === "id" && tk.v !== "print") || (tk.t === "kw" && /^(true|false|null)$/.test(tk.v)) ||
    (tk.t === "op" && /^[)\]}]$/.test(tk.v)));
  while (i < src.length) {
    const c = src[i];
    if (c === " " || c === "\t" || c === "\r") { i++; spaceBefore = true; continue; }
    if (c === "#") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "\n") {
      const lt = last();
      if (lt && lt.t !== "nl") {
        const v = lt.t === "op" || lt.t === "kw" ? lt.v : null;
        const starAfterDot = v === "*" && toks.length > 1 && toks[toks.length - 2].v === ".";
        if (v === "\\") { toks.pop(); }
        else if (!(v && CONTINUES.has(v) && !starAfterDot)) push("nl", "\n", i, i + 1);
      }
      i++; spaceBefore = true; continue;
    }
    if (stop && depth === 0 && (c === "}" || (stop === "spec" && c === ":"))) return { toks, end: i };
    // <json>...</json>: raw JSON, checked now
    if (c === "<" && src.startsWith("<json>", i) && !valueEnd(last())) {
      const e = src.indexOf("</json>", i + 6);
      if (e < 0) throw S.err("unterminated <json> literal", i);
      let v;
      try { v = JSON.parse(src.slice(i + 6, e)); } catch (err) { throw S.err("invalid JSON in <json> literal: " + err.message, i); }
      push("json", v, i, e + 7); i = e + 7; continue;
    }
    // markup
    if (c === "<" && (isTagStart(src[i + 1] || "") || src[i + 1] === ">") && !valueEnd(last())) {
      const m = lexMarkup(S, i);
      push("markup", m.node, i, m.end); i = m.end; continue;
    }
    if (isIdStart(c)) {
      let j = i + 1; while (j < src.length && isIdChar(src[j])) j++;
      const w = src.slice(i, j), low = w.toLowerCase(), lt = last();
      if (w === low) push(KEYWORDS.has(w) ? "kw" : "id", w, i, j);
      else {
        // keywords are read in any case; a member keeps its spelling (`Key.End`)
        const known = KEYWORDS.has(low);
        if (known || SOFT_WORDS.has(low)) S.variants = true;
        if (known && !S.names.has(w) && !(lt && lt.t === "op" && lt.v === ".")) push("kw", low, i, j);
        else push("id", w, i, j);
        last().w = w;
      }
      i = j; continue;
    }
    if (/[0-9]/.test(c)) {
      const j = lexNumber(S, i);
      push("num", parseNumber(S, src.slice(i, j), i), i, j); i = j;
      // a quantity literal: a unit right after the number, 100m, 0.32km (15time.s is a member)
      if (isIdStart(src[i] || "")) {
        let k = i + 1; while (k < src.length && isIdChar(src[k])) k++;
        const w = src.slice(i, k);
        if ((!KEYWORDS.has(w.toLowerCase()) || S.names.has(w)) && !/^(returns|with)$/i.test(w)) { last().unit = w; last().e = k; i = k; }
      }
      continue;
    }
    if (c === '"') { const r = lexString(S, i, '"'); push("str", r.parts, i, r.end); i = r.end; continue; }
    if (c === "'") { const r = lexChar(S, i); push("char", r.v, i, r.end); i = r.end; continue; }
    // `x++` / `x--` (after a name, `)` or `]`, ending the statement) and `++x` / `--x` (starting a
    // statement) are increments; elsewhere `--` stays two minus signs (`a--b`)
    if ((c === "+" || c === "-") && src[i + 1] === c) {
      const after = i + 2 < src.length ? src[i + 2] : "\n", lt = last();
      const ends = /[ \t\r\n;#}]/.test(after);
      const postfix = lt && !spaceBefore && ends && (lt.t === "id" || (lt.t === "op" && (lt.v === ")" || lt.v === "]")));
      const prefix = (!lt || lt.t === "nl" || (lt.t === "kw" && (lt.v === "do" || lt.v === "else")) || (lt.t === "op" && lt.v === "{")) && isIdStart(after);
      if (postfix || prefix) { push("op", c + c, i, i + 2); i += 2; continue; }
    }
    let op = null;
    for (const o of OPS) if (src.startsWith(o, i)) { op = o; break; }
    // `a..<b` is a half-open range, but `a..<vector2 1 2>` is `..` before a vector: `..<` takes
    // integers, and a vector tag after it can only start markup
    if (op === "..<" && /^vector[234][\s>\/]/.test(src.slice(i + 3, i + 11))) op = "..";
    if (!op) throw S.err(`unexpected character '${c}'`, i);
    if (op === "(" || op === "[" || op === "{") depth++;
    if (op === ")" || op === "]" || op === "}") depth--;
    push("op", op, i, i + op.length); i += op.length;
  }
  if (stop) throw S.err("unterminated expression", start);
  push("nl", "\n", i, i); push("eof", "", i, i);
  return { toks, end: i };
}

// Keywords are read in any case, but a program may have names that differ from a keyword only in
// case (`class Match`, `const int END = 3`). A capitalized spelling that stands anywhere in the file
// where only a name can (declared, imported, after `returns` or `extends`, before `=`, ...) is that
// name in the whole file. Follows keywordNames in the compiler's src/frontend.cpp.
const NAME_AFTER = new Set("class struct interface enum function component extends implements".split(" "));
const TYPE_AFTER = new Set(["returns", "as", "is"]);
const VALUE_WORDS = new Set("true false null this super not void function weak attr".split(" "));
const NOUN_WORDS = new Set("class component match function interface enum elements case".split(" "));
function keywordNames(toks) {
  const names = new Set();
  const word = t => t && (t.t === "id" || t.t === "kw") ? t.v.toLowerCase() : null;
  let importing = false, depth = 0;
  for (let i = 0; i + 1 < toks.length; i++) {
    const t = toks[i], before = toks[i - 1], low = word(t);
    if (t.t === "op" && "([{".includes(t.v)) depth++;
    else if (t.t === "op" && ")]}".includes(t.v)) depth--;
    if (t.t === "nl" || (t.t === "op" && t.v === ";")) importing = importing && depth > 0;
    if (low === null) continue;
    if (low === "import" && (!before || before.t === "nl" || word(before) === "public")) { importing = true; continue; }
    if (!t.w || !(KEYWORDS.has(low) || SOFT_WORDS.has(low))) continue;
    if (before && before.t === "op" && before.v === "." && !importing) continue;
    const next = toks[i + 1], op = (n, v) => toks[i + n] && toks[i + n].t === "op" && toks[i + n].v === v;
    const value = VALUE_WORDS.has(low), isWord = x => x && word(x) !== null;
    if ((importing && low !== "as") || (isWord(before) && (NAME_AFTER.has(word(before)) || (!value && TYPE_AFTER.has(word(before))))) || op(1, "=") ||
        // `end)` closes a function in an argument list; `int END)` is a parameter
        (!value && (low !== "end" || isWord(before)) && (op(1, ",") || op(1, ")") || op(1, "]"))) ||
        (op(1, ".") && !next.sp && low !== "this" && low !== "super" && isWord(toks[i + 2]) && !toks[i + 2].sp) ||
        (op(1, "?") && !next.sp) ||
        (NOUN_WORDS.has(low) && ((op(1, "[") && !next.sp) ||
          (isWord(next) && ((op(2, "=") && low !== "component") || op(2, ",") || op(2, ")"))))))
      names.add(t.w);
  }
  return names;
}
function tokenizeSource(S) {
  let { toks } = tokenize(S, 0, false);
  if (S.variants) {
    S.names = keywordNames(toks);
    if (S.names.size) toks = tokenize(S, 0, false).toks;
  }
  return toks;
}

function lexNumber(S, i) {
  const src = S.text; let j = i;
  if (src[j] === "0" && /[xXbBoO]/.test(src[j + 1] || "")) { j += 2; while (/[0-9a-fA-F_]/.test(src[j] || "")) j++; return j; }
  while (/[0-9_]/.test(src[j] || "")) j++;
  if (src[j] === "." && /[0-9]/.test(src[j + 1] || "")) { j++; while (/[0-9_]/.test(src[j] || "")) j++; }
  if (/[eE]/.test(src[j] || "") && /[0-9+\-]/.test(src[j + 1] || "")) {
    let k = j + 1; if (/[+\-]/.test(src[k])) k++;
    if (/[0-9]/.test(src[k] || "")) { j = k; while (/[0-9]/.test(src[j] || "")) j++; }
  }
  return j;
}
function parseNumber(S, text, off) {
  const t = text.replace(/_/g, "");
  if (/^0[xXbBoO]/.test(t)) return BigInt(t);
  if (/[.eE]/.test(t)) return { d: Number(t) };
  const v = BigInt(t);
  if (v > 18446744073709551615n) throw S.err("integer literal too large", off);
  return v;
}

function readEscape(S, i) {         // at backslash; returns [text, next]
  const src = S.text, n = src[i + 1];
  const map = { n: "\n", t: "\t", r: "\r", "\\": "\\", '"': '"', "'": "'", "0": "\0", "{": "{", "}": "}" };
  if (n === "u" && src[i + 2] === "{") {
    const j = src.indexOf("}", i + 3);
    return [String.fromCodePoint(parseInt(src.slice(i + 3, j), 16)), j + 1];
  }
  if (n in map) return [map[n], i + 2];
  throw S.err(`invalid escape '\\${n}'`, i);
}

// A string literal with interpolation. Returns parts: strings and {toks, spec, off} expressions.
function lexString(S, i, quote, markup) {
  const src = S.text, parts = []; let buf = "", j = i + 1;
  for (;;) {
    if (j >= src.length || (src[j] === "\n" && !markup)) throw S.err("unterminated string", i);
    const c = src[j];
    if (c === quote) { j++; break; }
    if (c === "\\" && !markup) { const [t, n] = readEscape(S, j); buf += t; j = n; continue; }
    if (c === "&" && markup) { const [t, n] = readEntity(S, j); buf += t; j = n; continue; }
    if (c === "{" && src[j + 1] === "{") { buf += "{"; j += 2; continue; }
    if (c === "}" && src[j + 1] === "}") { buf += "}"; j += 2; continue; }
    if (c === "{" && !/[\s]/.test(src[j + 1] || " ")) {
      let r;
      try { r = interpolation(S, j); }
      catch (e) { if (!(e instanceof CompileError)) throw e; buf += c; j++; continue; }
      if (buf) parts.push(buf); buf = "";
      parts.push(r.part); j = r.end; continue;
    }
    buf += c; j++;
  }
  if (buf || !parts.length) parts.push(buf);
  return { parts, end: j };
}
function interpolation(S, j) {     // at "{"
  const r = tokenize(S, j + 1, "spec");
  let spec = null, end = r.end;
  if (S.text[end] === ":") {
    const close = S.text.indexOf("}", end);
    if (close < 0) throw S.err("unterminated interpolation", j);
    spec = S.text.slice(end + 1, close); end = close;
  }
  if (!r.toks.some(t => t.t !== "nl")) throw S.err("empty interpolation", j);
  r.toks.push({ t: "eof", v: "", s: end, e: end });
  return { part: { toks: r.toks, spec, off: j }, end: end + 1 };
}
function lexChar(S, i) {
  const src = S.text; let j = i + 1, v;
  if (src[j] === "\\") { const [t, n] = readEscape(S, j); v = t; j = n; }
  else { const cp = src.codePointAt(j); v = String.fromCodePoint(cp); j += v.length; }
  if (src[j] !== "'") throw S.err("unterminated char literal", i);
  return { v: new FwChar(v.codePointAt(0)), end: j + 1 };
}
function readEntity(S, j) {
  const m = /^&(amp|lt|gt|quot|apos|#[0-9]+|#x[0-9a-fA-F]+);/.exec(S.text.slice(j, j + 12));
  if (!m) throw S.err("markup '&' must begin an entity (use &amp;)", j);
  const e = m[1], named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  const t = e in named ? named[e] : String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return [t, j + m[0].length];
}

// Markup: <tag attrs>children</tag>, <tag/>, <>fragment</>. Expressions become token lists.
function lexMarkup(S, i) {
  const src = S.text, s0 = i;
  if (src[i + 1] === ">") {
    const r = lexChildren(S, i + 2, "");
    return { node: { k: "El", tag: "", attrs: [], children: r.children, off: s0 }, end: r.end };
  }
  let j = i + 1; while (j < src.length && isTagChar(src[j])) j++;
  const tag = src.slice(i + 1, j), attrs = [];
  for (;;) {
    while (/\s/.test(src[j] || "")) j++;
    if (j >= src.length) throw S.err(`unterminated <${tag}>`, s0);
    if (src.startsWith("/>", j)) { return { node: { k: "El", tag: plainTag(tag), attrs, children: [], off: s0 }, end: j + 2 }; }
    if (src[j] === ">") { j++; break; }
    // A vector's components may be given in order: <vector3 1 2.5 {z}>, kept under the name ""
    if (VECTOR_TAG.test(tag) && /[{+\-.0-9]/.test(src[j])) {
      if (src[j] === "{") {
        const r = tokenize(S, j + 1, true);
        r.toks.push({ t: "eof", v: "", s: r.end, e: r.end });
        attrs.push({ name: "", v: { k: "Toks", toks: r.toks, off: j } }); j = r.end + 1;
      } else {
        let q = j; while (q < src.length && !/[\s>]/.test(src[q]) && !src.startsWith("/>", q)) q++;
        attrs.push({ name: "", v: { k: "Parts", parts: [src.slice(j, q)] } }); j = q;
      }
      continue;
    }
    if (src[j] === "{") {   // {expr} spread is not supported; treat as error
      throw S.err("expected attribute name", j);
    }
    let k = j; while (k < src.length && /[A-Za-z0-9_.:@\-]/.test(src[k])) k++;
    if (k === j) throw S.err(`unexpected '${src[j]}' in <${tag}>`, j);
    const name = src.slice(j, k); j = k;
    let p = j; while (/[ \t]/.test(src[p] || "")) p++;
    if (src[p] === "=" && src[p + 1] !== "=") {
      p++; while (/[ \t]/.test(src[p] || "")) p++;
      if (src[p] === '"' || src[p] === "'") {
        const r = lexString(S, p, src[p], true);
        attrs.push({ name, v: { k: "Parts", parts: r.parts } }); j = r.end;
      } else if (src[p] === "{") {
        const r = tokenize(S, p + 1, true);
        r.toks.push({ t: "eof", v: "", s: r.end, e: r.end });
        attrs.push({ name, v: { k: "Toks", toks: r.toks, off: p } }); j = r.end + 1;
      } else {
        let q = p; while (q < src.length && !/[\s"'<>=`{}]/.test(src[q]) && !src.startsWith("/>", q)) q++;
        attrs.push({ name, v: { k: "Parts", parts: [src.slice(p, q)] } }); j = q;
      }
    } else attrs.push({ name, v: null });
  }
  const bare = plainTag(tag);
  if (VOID_TAGS.has(bare) || S.voids.has(tag) || VECTOR_TAG.test(tag)) return { node: { k: "El", tag: bare, attrs, children: [], off: s0 }, end: j };
  const r = lexChildren(S, j, tag, bare === "style" || bare === "script");
  return { node: { k: "El", tag: bare, attrs, children: r.children, off: s0 }, end: r.end, implicit: r.implicit };
}
// `<html.h1>` after `import html` (and `<svg.circle>`) is the plain element
function plainTag(tag) { return /^(html|svg)\.[a-z]/.test(tag) ? tag.slice(tag.indexOf(".") + 1) : tag; }
// tags of the elements enclosing the one being read: an enclosing closing tag also ends an
// element written without one (a void tag or component, `<conf key="a">`)
const markupAncestors = [];
function lexChildren(S, j, tag, raw) {
  const src = S.text, children = []; let buf = "";
  const flush = () => {
    if (buf && !(/^\s*$/.test(buf) && buf.includes("\n"))) children.push({ k: "Text", v: buf });
    buf = "";
  };
  for (;;) {
    if (j >= src.length) throw S.err(tag ? `missing </${tag}>` : "missing </>", j);
    if (src.startsWith("</", j)) {
      let k = j + 2; while (isTagChar(src[k] || "")) k++;
      const name = src.slice(j + 2, k);
      if (!raw || name === tag) {
        let q = k; while (/\s/.test(src[q] || "")) q++;
        if (src[q] !== ">") throw S.err("expected '>'", q);
        if (name !== tag && tag && name && markupAncestors.includes(name)) { flush(); return { children, end: j, implicit: true }; }
        if (name !== tag) throw S.err(tag ? `expected </${tag}>, got </${name}>` : `expected </>, got </${name}>`, j);
        flush(); return { children, end: q + 1 };
      }
    }
    const c = src[j];
    if (!raw && src.startsWith("<!--", j)) { const e = src.indexOf("-->", j); j = e < 0 ? src.length : e + 3; continue; }
    if (!raw && c === "<" && (isTagStart(src[j + 1] || "") || src[j + 1] === ">")) {
      flush();
      markupAncestors.push(tag);
      let m; try { m = lexMarkup(S, j); } finally { markupAncestors.pop(); }
      children.push(m.node); j = m.end;
      // what an unclosed void element read as children are its following siblings
      if (m.implicit) { children.push(...m.node.children); m.node.children = []; }
      continue;
    }
    if (c === "{" && src[j + 1] === "{") { buf += "{"; j += 2; continue; }
    if (c === "}" && src[j + 1] === "}") { buf += "}"; j += 2; continue; }
    if (c === "{" && !/\s/.test(src[j + 1] || " ")) {
      flush();
      const r = tokenize(S, j + 1, true);
      r.toks.push({ t: "eof", v: "", s: r.end, e: r.end });
      children.push({ k: "Toks", toks: r.toks, off: j }); j = r.end + 1; continue;
    }
    if (c === "&" && !raw) { const [t, n] = readEntity(S, j); buf += t; j = n; continue; }
    buf += c; j++;
  }
}

/* =========================================================================================
 * parser
 * ========================================================================================= */
// `a:b` (a slice, or a class's `operator :`) binds looser than everything but comparisons;
// `a ** b` tighter than unary minus on its left (-2 ** 2 is -4), and right associative
const BIN = {
  "or": 1, "and": 2, "==": 3, "!=": 3, "<": 4, "<=": 4, ">": 4, ">=": 4, "in": 4, "is": 4, ":": 5,
  "otherwise": 6, "..": 7, "..<": 7, "+": 8, "-": 8, "*": 9, "/": 9, "//": 9, "%": 9, "as": 10, "**": 11,
};
const UNIT_NUMBERS = new Set("int float double i8 i16 i32 i64 u8 u16 u32 u64 f32 f64".split(" "));
const PRIM_TYPES = new Set("int float double string bool char void element fragment i8 i16 i32 i64 u8 u16 u32 u64 f32 f64 any".split(" "));
const ASSIGN_OPS = new Set(["=", "+=", "-=", "*=", "/=", "//=", "%=", "**="]);

/* =========================================================================================
 * diagnostics: tracebacks and compile errors with source excerpts, as the Flywheel compiler and
 * Flywheel Lite print them
 *
 *   Flywheel runtime error: NumericError: integer division by zero
 *     at main.fw:2:14 in divide
 *       2 | return a // b
 *         |        ~~^^~~
 *
 * A report is a plain object (it crosses postMessage): { kind: "runtime" | "compile", type,
 * message, frames: [{ file, fn, line, col, sline, scol, eline, ecol, text }], omitted, omittedAt }.
 * line:col is the failing node itself (an operator, a member, a call), sline:scol..eline:ecol
 * (end exclusive) its whole expression; columns count from 1; `text` is the source line.
 * ========================================================================================= */
const TRACE_FRAMES = 64;
function frameOf(node, fn) {
  const S = node && node.$S;
  if (!S) return { file: "main.fw", fn, line: node && node.line || 0, col: 0, sline: 0, scol: 0, eline: 0, ecol: 0, text: "" };
  const at = S.pos(node.f0 !== undefined ? node.f0 : node.s0), a = S.pos(node.s0), b = S.pos(node.e0);
  return { file: S.name, fn, line: at.line, col: at.col, sline: a.line, scol: a.col, eline: b.line, ecol: b.col, text: lineText(S.text, at.line) };
}
function lineText(text, line) {
  if (!text) return "";
  let start = 0;
  for (let l = 1; l < line; l++) { const nl = text.indexOf("\n", start); if (nl < 0) return ""; start = nl + 1; }
  const nl = text.indexOf("\n", start);
  return text.slice(start, nl < 0 ? text.length : nl).replace(/\r$/, "");
}
// Whether `pattern`, in which `*` stands for any text, fits all of `text`.
function fits(pattern, text) {
  let p = 0, at = 0, star = -1, retry = 0;
  while (at < text.length) {
    if (pattern[p] === "*") { star = ++p; retry = at; }
    else if (p < pattern.length && pattern[p] === text[at]) { p++; at++; }
    else if (star >= 0) { p = star; at = ++retry; }
    else return false;
  }
  while (pattern[p] === "*") p++;
  return p === pattern.length;
}
const DOCS_URL = "https://flywheel.polymorphia.dev/#/errors/";
// The article about an error, as docsFor in the compiler's diagnostic.hpp. `type` is "" for a
// compile error. Each entry of ERROR_DOCS is an article's name, then the messages it explains: of
// the patterns that fit, the one with the most characters besides `*` wins, then the article of the
// error's type. Error types of the program itself get the page on uncaught errors.
function docsFor(type, message) {
  let known = !type || ["usage", "usage_error", "MatchError"].includes(type);
  let best, fallback, other, score = -1;
  for (const entry of ERROR_DOCS) {
    const [slug, ...lines] = entry.split("\n");
    for (const line of lines) {
      if (line.startsWith("type:")) {
        if (line === "type:" + (type || "compile")) { fallback = slug; known = true; }
        else if (line === "type:other") other = slug;
        continue;
      }
      const letters = line.replace(/\*/g, "").length;
      if (letters > score && fits(line, message)) { score = letters; best = slug; }
    }
  }
  return DOCS_URL + (known ? best || fallback || other : other);
}
const docsLine = slug => `\n${DOCS_URL}${slug}`;
function compileReport(e, name, src) {
  return { kind: "compile", type: "", message: e.message, docs: docsFor("", e.message), frames: [{ file: name, fn: "", line: e.line || 0, col: e.col || 1, sline: 0, scol: 0, eline: 0, ecol: 0, text: lineText(src, e.line) }], omitted: 0, omittedAt: 0 };
}
// The end (exclusive, 0-based) of the token at `at`: a name or number, a quoted literal, or operator characters.
function tokenEnd(s, at) {
  if (at >= s.length) return at + 1;
  const c = s[at];
  let e = at + 1;
  if (/[\p{L}\p{N}_]/u.test(c)) { while (e < s.length && (/[\p{L}\p{N}_]/u.test(s[e]) || (/\d/.test(c) && s[e] === "."))) e++; }
  else if (c === '"' || c === "'") { while (e < s.length && s[e] !== c) e += s[e] === "\\" ? 2 : 1; e = Math.min(e + 1, s.length); }
  else if ("+-*/%=<>!&|^~?:.".includes(c)) { while (e < s.length && e < at + 3 && "+-*/%=<>!&|^~?:.".includes(s[e])) e++; }
  return e;
}
// The marked parts of a frame's source line (indentation removed): { line, before, span: [pre, focus, post], after }
// with `~` under pre/post and `^` under focus (all `^` when the node starts its expression).
function excerptParts(f) {
  const raw = (f.text || "").replace(/\s+$/, "");
  const ind = raw.length - raw.replace(/^[ \t]+/, "").length;
  if (!f.text || ind === raw.length || !f.line) return null;
  const n = raw.length;
  let focus = Math.min(Math.max(f.col > 0 ? f.col - 1 : ind, ind), n), start, end;
  if (f.eline > 0) {
    start = f.sline < f.line ? ind : f.sline === f.line && f.scol > 0 ? f.scol - 1 : focus;
    end = f.eline > f.line ? n : f.ecol > 0 ? f.ecol - 1 : n;
  } else { start = focus; end = tokenEnd(raw, focus); }
  start = Math.max(start, ind);
  if (focus < start || focus >= end) start = Math.min(start, focus);
  end = Math.min(end, n);
  if (end <= start) end = start + 1;
  const fend = Math.min(tokenEnd(raw, focus), end);
  const whole = focus === start;
  return { start, end, focus, fend, whole, ind, raw };
}
const width = s => { let w = 0; for (const ch of s) w += ch === "\t" ? 4 : 1; return w; };
const ANSI = { reset: "\x1b[0m", bold: "\x1b[1m", dim: "\x1b[2m", red: "\x1b[1;31m", magenta: "\x1b[1;35m", cyan: "\x1b[36m", blue: "\x1b[34m" };
// The text of a report; `color` adds ANSI colors, `source: false` leaves out the source lines.
function formatDiagnostic(r, opts) {
  opts = opts || {};
  const c = opts.color ? ANSI : { reset: "", bold: "", dim: "", red: "", magenta: "", cyan: "", blue: "" };
  const paint = (code, t) => code ? code + t + c.reset : t;
  const shown = opts.shownPath || (p => p);
  const out = [];
  const frames = r.frames || [];
  if (r.kind === "compile") {
    const f = frames[0];
    out.push((f ? paint(c.bold, `${shown(f.file)}:${f.line}:${f.col || 1}:`) + " " : "") + paint(c.red, "error:") + " " + paint(c.bold, r.message));
  } else {
    out.push(paint(c.red, "Flywheel runtime error:") + " " + (r.type ? paint(c.magenta, r.type) + (r.bare ? "" : ": " + paint(c.bold, r.message || "exception")) : paint(c.bold, r.message || "exception")));
  }
  const gutter = Math.max(1, ...frames.map(f => String(f.line).length));
  const atLine = f => "  " + paint(c.dim, "at") + " " + paint(c.cyan, `${shown(f.file)}:${f.line}:${f.col || 1}`) + " " + paint(c.dim, "in") + " " + paint(c.bold, f.fn);
  const same = (a, b) => a.file === b.file && a.fn === b.fn && a.line === b.line && a.col === b.col;
  let covered = false;
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    if (r.omitted && i === r.omittedAt && !covered) out.push(paint(c.dim, `  ... ${r.omitted} more frame${r.omitted === 1 ? "" : "s"} ...`));
    let repeats = 0, hidden = 0;
    while (i + repeats + 1 < frames.length && same(f, frames[i + repeats + 1])) {
      if (r.omitted && i + repeats + 1 === r.omittedAt) hidden = r.omitted;
      repeats++;
    }
    if (r.kind !== "compile") out.push(atLine(f));
    const x = opts.source === false ? null : excerptParts(f);
    if (x) {
      const { raw, ind, start, end, focus, fend, whole } = x;
      const show = t => t.replace(/\t/g, "    ");
      out.push("    " + paint(c.blue, `${String(f.line).padStart(gutter)} |`) + " " + show(raw.slice(ind, start)) + paint(c.bold, show(raw.slice(start, end))) + show(raw.slice(end)));
      const marks = (whole ? "^" : "~").repeat(width(raw.slice(start, focus))) + "^".repeat(Math.max(1, width(raw.slice(focus, fend)))) + (whole ? "^" : "~").repeat(width(raw.slice(fend, end)));
      out.push("    " + paint(c.blue, `${" ".repeat(gutter)} |`) + " " + " ".repeat(width(raw.slice(ind, start))) + paint(c.red, marks));
    }
    if (repeats >= 3) {
      out.push(atLine(frames[i + 1]), atLine(frames[i + 2]));
      const more = repeats - 2 + hidden;
      out.push(paint(c.dim, `  ... the same call ${more} more time${more === 1 ? "" : "s"} ...`));
      covered = covered || !!hidden;
      i += repeats;
    }
  }
  if (r.docs) out.push(paint(c.cyan, r.docs));
  return out.join("\n");
}

class Parser {
  constructor(S, toks, nl) { this.S = S; this.toks = toks; this.p = 0; this.skipNL = nl ? 0 : 1; }
  idx(o) {
    let i = this.p, n = o || 0;
    for (;;) {
      const t = this.toks[i];
      if (!t) return this.toks.length - 1;
      if (t.t === "nl" && this.skipNL > 0) { i++; continue; }
      if (n === 0) return i;
      n--; i++;
    }
  }
  peek(o) { return this.toks[this.idx(o)]; }
  next() { const i = this.idx(0); this.p = i + 1; return this.toks[i]; }
  // The source range of a node, for tracebacks: s0 (its first token) to e0 (the end of the last
  // token taken), with f0 the node's own token (an operator, a member name) when it is not s0.
  span(e, s, f) {
    if (!e || typeof e !== "object" || e.s0 !== undefined) return e;
    const last = this.toks[this.p - 1];
    if (!last || last.t === "nl" || last.t === "eof" || last.e === undefined || s === undefined) return e;
    e.s0 = s; e.e0 = last.e; e.$S = this.S;
    if (f !== undefined && f !== s) e.f0 = f;
    return e;
  }
  is(t, v, o) { const k = this.peek(o); return k.t === t && (v === undefined || k.v === v); }
  op(v, o) { return this.is("op", v, o); }
  kw(v, o) { return this.is("kw", v, o); }
  accept(t, v) { if (this.is(t, v)) return this.next(); return null; }
  err(msg, tk) { tk = tk || this.peek(); return this.S.err(msg, tk.s); }
  desc(tk) { return tk.t === "nl" ? "end of line" : tk.t === "eof" ? "end of file" : tk.t === "markup" ? "markup" : tk.t === "str" ? "string" : `'${tk.v}'`; }
  expect(t, v) {
    const tk = this.peek();
    if (tk.t === t && (v === undefined || tk.v === v)) return this.next();
    throw this.err(`expected ${v !== undefined ? `'${v}'` : t === "id" ? "a name" : t}, got ${this.desc(tk)}`, tk);
  }
  name() {
    const tk = this.peek();
    if (tk.t === "id") return this.next().v;
    throw this.err(`expected a name, got ${this.desc(tk)}`, tk);
  }
  line(tk) { return this.S.pos((tk || this.peek()).s).line; }
  // the end of a statement: a line end, `;`, or the `}` closing the block it is in
  eol(o) { return this.is("nl", undefined, o) || this.is("eof", undefined, o) || this.op(";", o) || this.op("}", o); }
  // a soft keyword, in any case unless the program has a name spelled that way
  soft(v, o) {
    const t = this.peek(o);
    return t.t === "id" && (t.v === v || (t.w !== undefined && t.v.toLowerCase() === v && !this.S.names.has(t.v)));
  }
  softAny(words, o) { return words.some(w => this.soft(w, o)); }
  sameLine(a, b) { return this.line(this.peek(a)) === this.line(this.peek(b)); }
  // public / private / protected / static are soft keywords before a declaration on the same line
  modifierAhead() {
    return this.softAny(["public", "private", "protected", "static"]) &&
      (this.is("id", undefined, 1) || this.is("kw", undefined, 1)) && this.sameLine(0, 1) && !this.op("=", 1);
  }
  // decorators before `function name` / `class name` on the same line: memoize function f
  decorators() {
    const first = this.peek();
    if (first.t !== "id") return [];
    let depth = 0, found = false;
    for (let n = 0; ; n++) {
      const t = this.peek(n);
      if (t.t === "nl" || t.t === "eof") break;
      if (t.t === "op" && "([{".includes(t.v)) depth++;
      else if (t.t === "op" && ")]}".includes(t.v)) depth--;
      else if (depth === 0 && n > 0 && t.t === "kw" && (t.v === "function" || t.v === "class") && this.is("id", undefined, n + 1)) { found = true; break; }
      else if (depth === 0 && t.t === "op" && t.v === "=") break;
    }
    if (!found) return [];
    const out = [];
    while (!this.kw("function") && !this.kw("class")) {
      if (!this.is("id")) throw this.err("expected a decorator name before 'function' or 'class'");
      out.push(this.postfix(this.primary()));
    }
    return out;
  }
  eol1() { return this.eol(1); }
  endStmt() {
    if (this.op(";")) { this.next(); return; }
    if (this.is("nl")) { this.next(); return; }
    if (this.is("eof") || this.op("}") || this.kw("end") || this.kw("else") || this.kw("catch") || this.kw("finally") || this.kw("case")) return;
    throw this.err(`expected end of statement, got ${this.desc(this.peek())}`);
  }
  withNL(n, f) { const s = this.skipNL; this.skipNL = n; try { return f(); } finally { this.skipNL = s; } }
  // Map literal keys and subscript slice parts end at ':' instead of reading `a:b`.
  withColon(stop, f) { const s = this.colonStop; this.colonStop = stop; try { return f(); } finally { this.colonStop = s; } }
  // Arguments in parentheses, up to the `)`: expressions, then `name=value` named arguments.
  callArgs() {
    const a = [];
    while (!this.op(")")) {
      if (this.is("id") && this.op("=", 1)) {
        const n = this.next(); this.next();
        a.push({ k: "Named", name: n.v, e: this.expr(), line: this.line(n) });
      } else {
        const at = this.peek(), v = this.expr();
        if (a.length && a[a.length - 1].k === "Named") throw this.err("positional arguments come before named ones (name=value)", at);
        a.push(v);
      }
      if (!this.accept("op", ",")) break;
    }
    this.expect("op", ")");
    return a;
  }
  // `x[i]`, or a slice: `x[a:b]`, `x[a:b:step]`, with any part left out (`x[:3]`, `x[::-1]`).
  subscript() {
    const part = () => this.op(":") || this.op("]") ? null : this.withColon(true, () => this.expr());
    const at = this.peek(), first = part();
    if (!this.op(":")) { if (!first) throw this.err("expected an index", at); return first; }
    this.usesPrelude = true;
    this.next();
    const stop = part();
    let step = null;
    if (this.accept("op", ":")) step = part();
    return { k: "Slice", start: first, stop, step, line: this.line(at) };
  }

  /* ---------------- program / blocks */
  program() {
    return this.block(["eof"]);
  }
  // `takesElse`, `takesCatch`: the statement the block is in, not ended by `}`, can still take an
  // `else` or a `catch`
  block(enders, takesElse = false, takesCatch = false) {
    const out = [], elses = this.elseOpen, catches = this.catchOpen, top = enders.includes("eof");
    let header = top, extensions = 0;    // where `extend` may appear: before anything but imports
    this.elseOpen = takesElse; this.catchOpen = takesCatch;
    try {
      for (;;) {
        this.skipLines();
        const tk = this.peek();
        if (tk.t === "eof" && !top) throw this.err(`expected '${enders.includes("}") ? "}" : "end"}', got end of file`);
        if (tk.t === "eof" || (this.op("}") && !top)) return out;
        if (tk.t === "kw" && enders.includes(tk.v)) return out;
        if (header && this.extendAhead()) { out.push(...this.extendStmt(extensions++)); continue; }
        out.push(this.statement());
        if (out[out.length - 1] && out[out.length - 1].k !== "Import") header = false;
        // static field initializers and decorator applications follow their declaration
        if (this.pending && this.pending.length) { out.push(...this.pending); this.pending = []; }
      }
    } finally { this.elseOpen = elses; this.catchOpen = catches; }
  }
  skipLines() { while (this.is("nl") || this.op(";")) this.next(); }
  // `extend module.path.Class`. `extend` is a soft keyword: anywhere else, and in a file that
  // declares the name, it is a name.
  extendAhead() {
    if (!this.soft("extend") || !this.sameLine(0, 1) || !this.peek(1).sp) return false;
    const declares = /^(function|var|const)$/;
    if (this.toks.some((t, i) => declares.test(t.v) && this.toks[i + 1] && this.toks[i + 1].v === "extend")) return false;
    let n = 1;
    while (this.op(".", n) || this.op("..", n) || this.op("@", n)) n++;
    if (!this.is("id", undefined, n)) return false;
    let dotted = n > 1;
    for (n++; this.op(".", n) && this.is("id", undefined, n + 1); n += 2) dotted = true;
    return dotted && (this.is("nl", undefined, n) || this.is("eof", undefined, n) || this.op(";", n));
  }
  extendStmt(index) {
    const tk = this.next(), line = this.line(tk);
    let prefix = "";
    while (this.op(".") || this.op("..") || this.op("@")) prefix += this.next().v;
    const parts = [this.name()];
    while (this.accept("op", ".")) parts.push(this.name());
    if (parts.length < 2) throw this.err("extend needs a module and a class, such as `extend entity.Entity`", tk);
    const last = this.toks[this.p - 1];
    this.endStmt();
    const className = parts.pop(), alias = `extend$${index}`;
    return [{ k: "Import", path: prefix + parts.join("."), wildcard: false, alias, line },
            { k: "Extend", alias, className, line, s0: tk.s, e0: last.e, $S: this.S }];
  }
  // Moves past line ends to the `do`, `run`, or `{` that starts a body, when one follows.
  toBody() {
    const save = this.p;
    this.skipLines();
    if (this.kw("do") || this.soft("run") || this.op("{")) return true;
    this.p = save; return false;
  }
  // A block's body starts, after its header: with `{`, on this line or a later one (true), or with
  // the end of the line, up to `end`. closeBody ends either.
  openBody() {
    const save = this.p;
    this.skipLines();
    if (this.accept("op", "{")) return true;
    this.p = save;
    if (!this.accept("op", ";")) this.expect("nl");
    return false;
  }
  closeBody(braces) { if (braces) this.expect("op", "}"); else this.expect("kw", "end"); }
  // The statements of a function, a deferred block, ...: braces, or lines up to `end`.
  wholeBlock() {
    return this.withNL(0, () => {
      const braces = this.openBody(), body = this.block([braces ? "}" : "end"]);
      this.closeBody(braces);
      return body;
    });
  }
  // The body after `do` (up to `end` or a clause such as `else`, which the caller reads) or in
  // braces, closing brace included: [statements, whether it was in braces].
  doBody(enders, takesElse) {
    this.toBody();
    if (this.accept("op", "{")) { const body = this.block(["}"]); this.expect("op", "}"); return [body, true]; }
    this.expect("kw", "do");
    return [this.block(enders, takesElse), false];
  }
  // `run call`, `do ... end`, or braces, and the end of the statement.
  wholeBody() {
    this.toBody();
    let body;
    if (this.runs()) body = this.runBody();
    else { let closed; [body, closed] = this.doBody(["end"]); if (!closed) this.expect("kw", "end"); }
    this.endStmt();
    return body;
  }
  // The body after a condition: [statements, whether it needs no `end`].
  conditionBody() {
    this.toBody();
    return this.runs() ? [this.runBody(), true] : this.doBody(["else", "end"], true);
  }
  // The last body, after `else`. With nothing else on its line, `else` needs no `do`.
  elseBody() {
    const bare = this.is("nl");
    this.skipLines();
    if (!bare || this.kw("do") || this.soft("run") || this.op("{")) return this.wholeBody();
    const body = this.block(["end"]);
    this.expect("kw", "end"); this.endStmt();
    return body;
  }
  // Whether the `else` after a body that needs no `end` (`run call` or braces) belongs to its
  // statement; takes the `else` if so. It may stand on a later line. There, inside an `if ... do`
  // that can still take one, an `else` that opens with `do` is that outer statement's.
  elseFollows(chain) {
    const save = this.p;
    this.skipLines();
    const sameLine = this.p === save;
    if (this.accept("kw", "else")) {
      const after = this.p;
      this.skipLines();
      const conditional = this.kw("if") || this.kw("unless");
      let opensDo = false;
      if (this.elseOpen && !sameLine) {
        try {
          if (conditional) { this.next(); this.skipLines(); this.expr(); }
          this.toBody();
          opensDo = !this.soft("run") && !this.op("{");   // `do`, or lines after a bare `else`
        } catch (e) { if (!(e instanceof CompileError)) throw e; opensDo = true; }
      }
      this.p = after;
      if (!opensDo && (chain || !conditional)) return true;
    }
    this.p = save; return false;
  }

  /* ---------------- types */
  tryType() {
    const save = this.p;
    try { const t = this.type(); return t; } catch (e) { if (e instanceof CompileError && !e.fatal) { this.p = save; return null; } throw e; }
  }
  type() {
    let t;
    const tk = this.peek();
    if (tk.t === "kw" && tk.v === "function" && this.op("(", 1)) {
      this.next(); this.next();
      const params = [];
      this.withNL(1, () => {
        while (!this.op(")")) { params.push(this.type()); if (!this.accept("op", ",")) break; }
        this.expect("op", ")");
      });
      this.expect("kw", "returns");
      return { fn: { params, ret: this.type() } };     // suffixes belong to the return type
    } else if (this.op("(")) {
      this.next(); t = this.type(); this.expect("op", ")");
    } else if (this.op("[")) {
      this.next(); const items = [];
      while (!this.op("]")) { items.push(this.type()); if (!this.accept("op", ",")) break; }
      this.expect("op", "]");
      t = { tuple: items };
    } else if (tk.t === "id") {
      let name = this.next().v;
      while (this.op(".") && this.is("id", undefined, 1)) { this.next(); name += "." + this.next().v; }
      t = { name };
      if (this.op("<") && !this.peek().sp) t.args = this.typeArgs();
      // int[time], u8[time], float[metric.length]: a number in a unit namespace
      if (PRIM_TYPES.has(name) && this.op("[") && this.is("id", undefined, 1) &&
          (this.op("]", 2) || (this.op(".", 2) && this.is("id", undefined, 3) && this.op("]", 4)))) {
        this.next();
        let module = null, ns = this.name();
        if (this.accept("op", ".")) { module = ns; ns = this.name(); }
        this.next();
        if (!UNIT_NUMBERS.has(name)) {
          const e = this.err(`units apply only to numbers: ${name}[${ns}] is not a type; use a numeric type such as int[${ns}] or float[${ns}]`, tk);
          e.fatal = true;
          throw e;
        }
        t.unit = { ns, module, real: name === "float" || name === "double" || name === "f32" || name === "f64" };
      }
    } else throw this.err("expected a type");
    for (;;) {
      if (this.op("[") && this.op("]", 1) && !this.peek().sp) { this.next(); this.next(); t = { arr: t }; continue; }
      if (this.op("?") && !this.peek().sp) { this.next(); t = { opt: t }; continue; }
      break;
    }
    return t;
  }
  typeArgs() {
    this.expect("op", "<"); const args = [];
    for (;;) { args.push(this.type()); if (!this.accept("op", ",")) break; }
    this.expect("op", ">");
    return args;
  }
  skipTypeParams() {        // <T, U is comparable, V implements X>
    if (!(this.op("<") && !this.peek().sp)) return [];
    this.next(); const names = []; let depth = 1;
    while (depth > 0) {
      const tk = this.next();
      if (tk.t === "eof") throw this.err("unterminated type parameters");
      if (tk.v === "<") depth++; else if (tk.v === ">") depth--;
      else if (tk.t === "id" && depth === 1 && (names.length === 0 || this.toks[this.p - 2].v === ",")) names.push(tk.v);
    }
    return names;
  }
  typeLike(t) { return t.fn || t.tuple || t.arr || t.opt || t.args || t.unit || PRIM_TYPES.has(t.name) || /^[A-Z]/.test(t.name.split(".").pop()); }

  /* ---------------- statements */
  statement() {
    const tk = this.peek(), line = this.line(tk), start = this.p;
    const st = this.statementInner();
    if (st) {
      st.line = st.line || line;
      // a statement's range is its first line (a block's header)
      if (st.s0 === undefined) {
        const lineEnd = line < this.S.lineStarts.length ? this.S.lineStarts[line] : Infinity;
        let end;
        for (let i = start; i < this.p && i < this.toks.length; i++) {
          const t = this.toks[i];
          if (t.t !== "nl" && t.t !== "eof" && t.s >= tk.s && t.e <= lineEnd) end = t.e;
        }
        if (end !== undefined) { st.s0 = tk.s; st.e0 = end; st.$S = this.S; }
      }
    }
    return st;
  }
  statementInner() {
    const tk = this.peek();
    if (this.modifierAhead()) {
      if (/^(protected|static)$/i.test(tk.v)) throw this.err(`'${tk.v.toLowerCase()}' applies to class members`);
      this.next();
      const st = this.statementInner();
      // a private declaration is hidden from importing modules
      if (st && tk.v.toLowerCase() === "private") st.private = true;
      return st;
    }
    // `void component Name = ...`: `void` is a soft keyword before `component`
    if (tk.t === "id" && tk.v.toLowerCase() === "void" && this.is("kw", "component", 1)) { this.next(); return this.compDecl(true); }
    const decos = this.decorators();
    if (decos.length) {
      if (this.kw("function")) {
        // f = decorator(f): the function is renamed and `f` is a constant holding the result
        const f = this.funcDecl(), name = f.name;
        f.name = name + "$undecorated";
        let value = { k: "Ident", name: f.name, line: f.line };
        for (let i = decos.length - 1; i >= 0; i--) value = { k: "Call", callee: decos[i], args: [value], line: f.line };
        (this.pending = this.pending || []).push({ k: "Var", name, type: null, value, isConst: true, line: f.line });
        return f;
      }
      const c = this.classDecl();
      // class decorators are called with the class where it is declared; results are discarded
      for (let i = decos.length - 1; i >= 0; i--) (this.pending = this.pending || []).push({ k: "Expr", e: { k: "Call", callee: decos[i], args: [{ k: "Ident", name: c.name, line: c.line }], line: c.line }, line: c.line });
      return c;
    }
    // `struct Name` on its own line: a value type (`struct` is a soft keyword)
    if (this.soft("struct") && this.is("id", undefined, 1) && (this.is("nl", undefined, 2) || this.is("eof", undefined, 2) || this.op("{", 2))) {
      const c = this.classDecl(); c.isStruct = true; return c;
    }
    if (this.soft("error") && this.is("id", undefined, 1) && (this.eol(2) || this.op("(", 2) || this.docsAt(2))) return this.errorDecl();
    if (tk.t === "kw") {
      switch (tk.v) {
        case "import": return this.importStmt();
        case "function":
          if (this.is("id", undefined, 1)) return this.funcDecl();
          break;
        case "class": return this.classDecl();
        case "interface": return this.ifaceDecl();
        case "enum": return this.enumDecl();
        case "component": return this.compDecl();
        case "elements": {
          this.next(); this.name();
          const braces = this.openBody();
          while (!this.kw("end") && !this.op("}")) { if (this.is("eof")) throw this.err(`expected '${braces ? "}" : "end"}'`); this.next(); }
          this.closeBody(braces); return { k: "Nop" };
        }
        case "var": case "const": return this.varDecl();
        case "if": case "unless": return this.ifStmt();
        case "while": return this.whileStmt();
        case "for": return this.forStmt();
        case "match": return this.matchStmt();
        case "try": return this.tryStmt();
        case "return": {
          this.next();
          const value = this.eol() || this.kw("end") ? null : this.outerExpr();
          this.endStmt(); return { k: "Return", value };
        }
        case "break": this.next(); this.endStmt(); return { k: "Break" };
        case "continue": this.next(); this.endStmt(); return { k: "Continue" };
        case "throw": {
          this.next();
          const value = this.expr();
          // throw "Name" with "message", throw ErrorType with "message"
          if (this.soft("with")) {
            this.next();
            if (this.eol() || this.kw("end")) throw this.err("'with' expects a message, such as throw BadInput with \"the input is bad\"");
            const msg = this.expr();
            this.endStmt(); return { k: "Throw", value, with: msg };
          }
          if (!this.eol() && !this.kw("end")) throw this.err("expected 'with' before the message, such as throw \"Name\" with \"message\"");
          this.endStmt(); return { k: "Throw", value };
        }
        case "defer": {
          this.next();
          // `defer when condition do ... end`: a deferred when, checked between statements
          if (this.soft("when")) {
            const save = this.p, st = this.statement();
            if (st && st.k === "When") { st.deferred = true; return st; }
            this.p = save;
          }
          if (this.is("nl") || this.op("{")) { const body = this.wholeBlock(); this.endStmt(); return { k: "Defer", body }; }
          const st = this.statement(); return { k: "Defer", body: [st] };
        }
      }
    }
    if (this.soft("unitns") && this.is("id", undefined, 1)) {
      const t2 = this.peek(2);
      if (t2.t === "nl" || t2.t === "eof" || (t2.t === "op" && t2.v === ";") || (t2.t === "kw" && t2.v === "for")) {
        this.next(); const name = this.name();
        if (this.kw("for")) throw this.err(`unitns takes only a name: write \`unitns ${name}\`; units apply to every numeric type`);
        this.endStmt(); return { k: "UnitNs", name };
      }
    }
    if (this.soft("unit") && this.is("id", undefined, 1) && this.op(".", 2) && this.is("id", undefined, 3) && this.op("=", 4)) {
      this.next(); const ns = this.name(); this.next(); const unit = this.name(); this.next();
      const number = () => {
        const n = this.next();
        if (n.t !== "num" || n.unit) throw this.err("a unit's factor is a positive number, such as unit time.min = 60 or unit time.ms = 1/1000", n);
        return this.S.text.slice(n.s, n.e).replace(/_/g, "");
      };
      let factor = number();
      if (this.accept("op", "/")) factor += "/" + number();
      this.endStmt(); return { k: "UnitDecl", ns, unit, factor };
    }
    if (this.soft("unitconv") && this.is("num", undefined, 1)) {
      this.next();
      const quantity = () => {
        const n = this.next();
        if (n.t !== "num" || !n.unit || !this.op(".") || !this.is("id", undefined, 1))
          throw this.err("unitconv relates quantities, such as unitconv 1metric_length.m / 1time.s = 1metric_speed.mps", n);
        this.next();
        let ns = n.unit, unit = this.name();
        // 0.3048metric.length.m: a namespace of an imported module
        if (this.op(".") && this.is("id", undefined, 1)) { this.next(); ns += "." + unit; unit = this.name(); }
        return { amount: Number(typeof n.v === "object" ? n.v.d : n.v), ns, unit };
      };
      const a = quantity();
      if (this.accept("op", "=")) {       // unitconv 1length.ft = 0.3048metric.length.m
        const b = quantity();
        this.endStmt(); return { k: "UnitConv", a, op: "=", b, line: this.line(tk) };
      }
      if (!this.op("*") && !this.op("/")) throw this.err("unitconv expects * or /, or = to relate two namespaces that measure the same thing");
      const op = this.next().v, b = quantity();
      this.expect("op", "=");
      const c = quantity();
      this.endStmt(); return { k: "UnitConv", a, op, b, c, line: this.line(tk) };
    }
    // `when condition do ... [else do ...] end` and `when condition run call [else run call]`
    if (this.soft("when") && !this.is("eof", undefined, 1) && !this.op(";", 1) && !this.op("}", 1) && !(this.is("op", undefined, 1) && /^(=|\.|\(|\[|,|\+=|-=|\*=|\/=|\/\/=|%=)$/.test(this.peek(1).v))) {
      const st = this.whenStmt();
      if (st) return st;
    }
    // `reactive` and `computed` before a declaration: reactive int score = 0, computed bool won = score > 9
    if (this.softAny(["reactive", "computed"]) && (this.is("kw", undefined, 1) || this.is("id", undefined, 1)) && this.sameLine(0, 1)) {
      const save = this.p, kind = tk.v.toLowerCase();
      this.next();
      if (this.kw("const")) throw this.err(`'${kind}' declarations cannot be const`);
      let st = null;
      try { st = this.statementInner(); } catch (e) { if (!(e instanceof CompileError) || e.fatal) throw e; }
      if (st && st.k === "Var") {
        if (kind === "computed" && !st.value) throw this.err("a computed value needs an expression: computed T name = expression", tk);
        st[kind] = true;
        return st;
      }
      this.p = save;
    }
    if (this.soft("assert") && !this.is("op", "=", 1) && !this.is("op", ".", 1) && !this.eol1()) return this.assertStmt();
    // typed declaration: Type name [= value]
    if (tk.t === "id" || this.op("(") || this.op("[") || (tk.t === "kw" && tk.v === "function")) {
      const save = this.p;
      const t = this.tryType();
      if (t && this.is("id") && this.op("/", 1) && this.is("id", undefined, 2) && this.op("=", 3)) {
        // bool enabled/disabled = true: `disabled` reads and writes the negation of `enabled`
        const nameTk = this.next();
        this.next();
        const alias = this.next().v;
        if (t.name !== "bool" || t.arr || t.opt || t.args) throw this.err("negated aliases (name/negated) are only for bool", nameTk);
        this.next();
        const value = this.outerExpr();
        this.endStmt();
        return { k: "Var", name: nameTk.v, alias, type: t, value, line: this.line(nameTk) };
      }
      if (t && this.is("id")) {
        const nameTk = this.peek();
        const after = this.peek(1);
        const hasInit = after.t === "op" && after.v === "=";
        const bare = after.t === "nl" || after.t === "eof" || (after.t === "op" && after.v === ";");
        if (hasInit || (bare && this.typeLike(t))) {
          this.next();
          let value = null;
          if (hasInit) { this.next(); value = this.outerExpr(); }
          this.endStmt();
          return { k: "Var", name: nameTk.v, type: t, value, line: this.line(nameTk) };
        }
      }
      this.p = save;
    }
    return this.exprStatement();
  }
  importStmt() {
    const itk = this.next();
    // native imports: import c name / import++ / and the other languages of NATIVE_LANGUAGES
    let lang = null;
    if (this.op("+") && this.op("+", 1) && !this.peek().sp) { this.next(); this.next(); lang = "cxx"; }
    else if (this.is("id") && NATIVE_LANGUAGES.hasOwnProperty(this.peek().v) && (this.is("id", undefined, 1) || this.is("str", undefined, 1))) lang = this.next().v;
    if (lang) {
      let path;
      if (this.is("str")) path = this.strPlain(this.next());
      else { path = this.name(); while (this.accept("op", ".")) path += "." + this.name(); }
      let alias = null; if (this.accept("kw", "as")) alias = this.name();
      this.endStmt();
      return { k: "Import", path, alias, native: lang };
    }
    // string imports: a module name, a file path, or a URL
    if (this.is("str")) {
      const spec = this.strPlain(this.next());
      let alias = null; if (this.accept("kw", "as")) alias = this.name();
      this.endStmt();
      const isFile = /^[a-z][a-z0-9+.-]*:\/\//i.test(spec) || /[\/\\]/.test(spec) || /\.(fw|fly)$/.test(spec);
      if (!isFile) return { k: "Import", path: spec, wildcard: false, alias };
      const base = spec.split(/[\/\\]/).pop().replace(/\.(fw|fly)$/, "");
      if (!alias && !/^[A-Za-z_]\w*$/.test(base)) throw this.S.err(`'${base}' is not a valid module name; add \`as name\``, itk.s);
      return { k: "Import", path: spec, alias: alias || base, file: true };
    }
    // A leading `.` starts at the importing file's directory and each further dot goes up one
    // (`import ..shared.util`); `@` starts at the project root. `import ui.{button, slider as s}`
    // imports several modules of ui.
    let prefix = "";
    while ((this.op(".") || this.op("..") || this.op("@")) && (!prefix || !this.peek().sp)) {
      const t = this.next();
      if (t.v === "@" && prefix) throw this.err("'@' (the project root) starts an import name", t);
      prefix += t.v;
      if (prefix[0] === "@" && this.op(".") && !this.peek().sp) throw this.err("write `import @lib.util`, with no '.' after '@'");
    }
    const out = [];
    const group = head => {
      do {
        while (this.is("nl")) this.next();
        if (this.op("}")) break;
        entry(head);
        while (this.is("nl")) this.next();
      } while (this.accept("op", ","));
      this.expect("op", "}");
    };
    const entry = head => {
      let path = head + this.name(), wildcard = false, alias = null;
      while (this.accept("op", ".")) {
        if (this.accept("op", "*")) { wildcard = true; break; }
        if (this.accept("op", "{")) return group(path + ".");
        path += "." + this.name();
      }
      if (this.accept("kw", "as")) alias = this.name();
      out.push({ k: "Import", path, wildcard, alias, line: this.line(itk) });
    };
    this.withNL(1, () => { if (prefix && this.accept("op", "{")) group(prefix); else entry(prefix); });
    this.endStmt();
    if (out.length > 1) (this.pending = this.pending || []).push(...out.slice(1));
    return out[0];
  }
  strPlain(tk) {
    if (!(tk.v.length === 1 && typeof tk.v[0] === "string") && tk.v.length !== 0) throw this.err("expected a plain string", tk);
    return tk.v.length ? tk.v[0] : "";
  }
  params() {
    const params = [];
    if (!this.op("(")) return params;
    this.next();
    this.withNL(1, () => {
      while (!this.op(")")) {
        const type = this.type(), name = this.name();
        let def = null;
        if (this.accept("op", "=")) def = this.expr();
        params.push({ name, type, def });
        if (!this.accept("op", ",")) break;
      }
      this.expect("op", ")");
    });
    return params;
  }
  funcHeader(inClass) {
    const kwTk = this.expect("kw", "function");
    const operator = this.soft("operator");
    let name = this.name();
    if (operator) name = "operator";
    if (inClass && name === "init") throw this.err("constructors are declared with constructor(...) ... end, not function init", kwTk);
    if (name === "operator") {
      if (this.op("[")) { this.next(); this.expect("op", "]"); name = "operator []"; if (this.op("=") && !this.peek().sp) { this.next(); name += "="; } }
      else { const o = this.next(); name = "operator " + o.v; }
    }
    const tparams = this.skipTypeParams();
    const parens = this.op("(");
    let params = this.params();
    // `function f int x, int y returns int`: parameters without parentheses, as in constructors
    if (!parens && !this.kw("returns") && !this.op("=>") && !this.op("{") && !this.eol()) {
      for (;;) {
        const type = this.type();
        if (!this.is("id") || this.kw("returns")) throw this.err(`expected a parameter name after the type '${type.name}' (parameters are written \`type name\`)`);
        const pname = this.name(); let def = null;
        if (this.accept("op", "=")) def = this.expr();
        params.push({ name: pname, type, def });
        if (!this.accept("op", ",")) break;
      }
    }
    // unary minus is `operator -()`, apart from binary `operator -(other)`
    if (name === "operator -" && !params.length) name = "operator -()";
    let ret = null;
    if (this.accept("kw", "returns")) ret = this.type();
    return { name, params, ret, tparams, line: this.line(kwTk) };
  }
  funcDecl(inClass) {
    const h = this.funcHeader(inClass);
    if (this.accept("op", "=>")) { const e = this.expr(); this.endStmt(); return { k: "Func", ...h, body: [{ k: "Return", value: e, line: h.line }] }; }
    const body = this.wholeBlock(); this.endStmt();
    return { k: "Func", ...h, body };
  }
  // the word before the link of an error type: `error Name docs "link"`
  docsAt(o) { const t = this.peek(o); return t.t === "id" && t.v.toLowerCase() === "docs"; }
  // `error Name` / `error Name(int status)`: a class with readonly fields and a trailing
  // `string message = ""`, which `throw Name with "message"` sets. `docs "link"` adds
  // `string docs = "link"`, which the report of an uncaught error shows.
  errorDecl() {
    const line = this.line(this.next()), name = this.name(), fields = [], mods = new Set(["readonly"]);
    if (this.op("(")) {
      this.next();
      while (!this.op(")")) {
        const type = this.type(), tk = this.peek(), field = this.name();
        if (field === "message") throw this.err("error types already have a message field", tk);
        if (fields.some(f => f.name === field)) throw this.err(`duplicate field '${field}'`, tk);
        fields.push({ name: field, type, def: this.accept("op", "=") ? this.expr() : null, mods, line });
        if (!this.accept("op", ",")) break;
      }
      this.expect("op", ")");
    }
    const text = (field, value) => fields.push({ name: field, type: { name: "string", args: [] }, def: { k: "Lit", v: value }, mods, line });
    text("message", "");
    if (this.docsAt(0)) {
      const word = this.next(), tk = this.peek();
      if (fields.some(f => f.name === "docs")) throw this.err("an error type with docs already has a docs field", word);
      if (!(tk.t === "str" && tk.v.length === 1 && typeof tk.v[0] === "string" && tk.v[0] && !/[{}\\"]/.test(tk.v[0])))
        throw this.err('docs expects a link in quotes, such as docs "https://example.com/errors/bad-input"', tk);
      this.next(); text("docs", tk.v[0]);
    }
    this.endStmt();
    return { k: "Class", name, tparams: [], bases: [], ifaces: [], fields, methods: [], statics: [], staticMethods: [], line };
  }
  classDecl() {
    const ctk = this.next();
    const name = this.name(), tparams = this.skipTypeParams();
    const bases = []; const ifaces = [];
    if (this.accept("kw", "extends")) { do bases.push(this.type().name); while (this.accept("op", ",")); }
    if (this.accept("kw", "implements")) { do ifaces.push(this.type().name); while (this.accept("op", ",")); }
    const braces = this.openBody();
    const fields = [], methods = [], statics = [], staticMethods = [];
    for (;;) {
      this.skipLines();
      if (this.kw("end") || this.op("}")) break;
      if (this.is("eof")) throw this.err(`expected '${braces ? "}" : "end"}' to close class ${name}`);
      // public / private / protected / static / readonly / constructor / destructor are soft keywords
      const mods = new Set();
      for (;;) {
        if (this.modifierAhead()) { const m = this.next().v.toLowerCase(); if (m !== "static" && [...mods].some(x => /^(public|private|protected)$/.test(x))) throw this.err("a member has one access modifier"); mods.add(m); continue; }
        if (this.kw("readonly")) { mods.add(this.next().v); continue; }
        break;
      }
      if (this.softAny(["constructor", "destructor"]) &&
          (this.op("(", 1) || this.op("{", 1) || this.eol(1) || this.is("id", undefined, 1))) {
        const special = this.peek().v.toLowerCase();
        if (mods.has("static") || mods.has("readonly")) throw this.err(`'${mods.has("static") ? "static" : "readonly"}' does not apply to ${special}s`);
        const dtor = special === "destructor", line = this.line(this.next());
        let params = [];
        if (this.op("(")) params = this.params();
        else if (!this.eol() && !this.op("{")) {
          for (;;) { const type = this.type(), pname = this.name(); let def = null; if (this.accept("op", "=")) def = this.expr(); params.push({ name: pname, type, def }); if (!this.accept("op", ",")) break; }
        }
        if (dtor && params.length) throw this.err("a destructor takes no parameters");
        if (this.kw("returns")) throw this.err(`${special}s cannot return a value`);
        const body = this.wholeBlock(); this.endStmt();
        const mname = dtor ? "$destroy" : "init";
        if (methods.some(m => m.name === mname)) throw this.err(`class ${name} already has a ${special}`);
        methods.push({ k: "Func", name: mname, params, ret: null, tparams: [], line, body, mods });
        continue;
      }
      if (this.kw("function")) {
        const m = this.funcDecl(true); m.mods = mods;
        if (mods.has("static")) staticMethods.push(m); else methods.push(m);
        continue;
      }
      if (this.is("id") && this.kw("function", 1)) throw this.err("decorators apply to top-level functions and classes");
      const ftk = this.peek();
      if (mods.has("static")) {
        const isConst = !!this.accept("kw", "const") || mods.has("readonly");
        let type = null;
        if (this.kw("var")) this.next();
        else if (!this.op("=", 1)) type = this.type();
        const fname = this.name();
        if (!this.accept("op", "=")) throw this.err("static fields need an initial value, such as static int count = 0");
        const def = this.expr(); this.endStmt();
        statics.push({ name: fname, type, def, mods, isConst, line: this.line(ftk) });
        continue;
      }
      // `var name = literal` takes the literal's type
      const inferred = this.kw("var") && this.is("id", undefined, 1) && this.op("=", 2);
      if (inferred) this.next();
      let type = inferred ? null : this.type();
      const fname = this.name();
      let def = null;
      if (this.accept("op", "=")) def = this.expr();
      if (inferred) {
        const literal = this.literalType(def);
        if (!literal) throw this.err(`a var field takes its type from a literal value; write the type of '${fname}' instead`, ftk);
        type = { name: literal, args: [] };
      }
      this.endStmt();
      fields.push({ name: fname, type, def, mods, line: this.line(ftk) });
    }
    this.closeBody(braces); this.endStmt();
    return { k: "Class", name, tparams, bases, ifaces, fields, methods, statics, staticMethods, line: this.line(ctk) };
  }
  literalType(e) {
    if (!e) return null;
    if (e.k === "Unary" && (e.op === "-" || e.op === "+")) return this.literalType(e.e);
    if (e.k === "Str") return "string";
    if (e.k !== "Lit") return null;
    if (e.v instanceof FwChar) return "char";
    return { bigint: "int", number: "double", boolean: "bool", string: "string" }[typeof e.v] || null;
  }
  ifaceDecl() {
    this.next();
    const name = this.name(); this.skipTypeParams();
    const bases = [];
    if (this.accept("kw", "extends")) { do bases.push(this.type().name); while (this.accept("op", ",")); }
    const braces = this.openBody(), sigs = [];
    for (;;) {
      this.skipLines();
      if (this.kw("end") || this.op("}")) break;
      if (this.is("eof")) throw this.err(`expected '${braces ? "}" : "end"}' to close interface ${name}`);
      sigs.push(this.funcHeader().name); this.endStmt();
    }
    this.closeBody(braces); this.endStmt();
    return { k: "Interface", name, bases, sigs };
  }
  enumDecl() {
    this.next();
    const name = this.name(), braces = this.openBody();
    const members = [];
    for (;;) {
      while (this.is("nl") || this.op(",")) this.next();
      if (this.kw("end") || this.op("}")) break;
      if (this.is("eof")) throw this.err(`expected '${braces ? "}" : "end"}' to close enum ${name}`);
      const m = this.name();
      const fields = this.op("(") ? this.params() : null;
      members.push({ name: m, fields });
    }
    this.closeBody(braces); this.endStmt();
    return { k: "Enum", name, members };
  }
  compDecl(isVoid = false) {
    this.next(); const nameTk = this.peek(), name = this.name(); this.expect("op", "=");
    const tk = this.expect("markup");
    this.endStmt();
    const node = this.markup(tk.v);
    const usesInner = n => n && typeof n === "object" &&
      ((n.k === "Attr" && n.name === "inner") || Object.values(n).some(usesInner));
    if (isVoid && usesInner(node)) throw this.err(`void component ${name} has no children; 'attr inner' is not available`, nameTk);
    return { k: "Component", name, node, isVoid };
  }
  varDecl() {
    const isConst = this.next().v === "const";
    // destructuring
    if (this.op("(") || this.op("[")) {
      const close = this.next().v === "(" ? ")" : "]";
      const names = [];
      while (!this.op(close)) { names.push(this.name()); if (!this.accept("op", ",")) break; }
      this.expect("op", close); this.expect("op", "=");
      const value = this.outerExpr(); this.endStmt();
      return { k: "Destructure", names, value };
    }
    let type = null;
    if (this.is("id") && this.op("/", 1) && this.is("id", undefined, 2)) throw this.err("negated aliases need the bool type: bool name/negated = value");
    if (!(this.is("id") && (this.op("=", 1) || this.is("nl", undefined, 1) || this.is("eof", undefined, 1)))) type = this.type();
    const name = this.name();
    let value = null;
    if (this.accept("op", "=")) value = this.outerExpr();
    else if (!type) throw this.err("expected '=' after variable name");
    this.endStmt();
    return { k: "Var", name, type, value, isConst };
  }
  // `when` (a soft keyword) watches its condition; see Interp.when. Returns null when the line is
  // not a when statement after all (a variable named `when`).
  whenStmt() {
    const save = this.p, line = this.line();
    this.next();
    let cond = null;
    try { this.skipLines(); if (!this.kw("do")) cond = this.expr(); } catch (e) { if (!(e instanceof CompileError) || e.fatal) throw e; }
    if (cond && this.toBody()) {
      const [body, closed] = this.conditionBody();
      let otherwise = null;
      if (closed ? this.elseFollows(false) : this.accept("kw", "else")) otherwise = this.elseBody();
      else { if (!closed) this.expect("kw", "end"); this.endStmt(); }
      return { k: "When", cond, body, otherwise, line };
    }
    this.p = save;
    return null;
  }
  // `run` (a soft keyword) introduces a one-call body: `if/while/for ... run call`, no `end`.
  runs() { if (!this.soft("run")) return false; this.next(); return true; }
  runBody() {
    this.skipLines();
    const tk = this.peek(), usage = "'run' expects a function call, such as 'run greet()'";
    if (this.eol()) throw this.err(usage, tk);
    if (tk.t === "kw" && !/^(inst|super|attr)$/.test(tk.v) && !(tk.v === "function" && this.op("(", 1)))
      throw this.err(`${usage}, not '${tk.v}'`, tk);
    let e = this.outerExpr();
    if (this.is("op") && ASSIGN_OPS.has(this.peek().v)) throw this.err(`${usage}; assignments need 'do' ... 'end' or { ... }`);
    // A bare name or member calls it with no arguments, as a statement does: `run main_loop`.
    if ((e.k === "Ident" || e.k === "Member") && !(tk.t === "op" && tk.v === "("))
      e = { k: "Call", callee: e, args: [], outer: true, line: this.line(tk) };
    if (e.k !== "Call") throw this.err(usage, tk);
    return [{ k: "Expr", e, line: this.line(tk) }];
  }
  // `unless c` is `if not (c)`
  condition(negated, line) { const c = this.expr(); return negated ? { k: "Not", e: c, line } : c; }
  // `if`, and its chain of `else if`: each body is `do ...`, `{ ... }`, or `run call`; only a chain
  // ending in a `do` body has an `end`.
  ifStmt() {
    const branches = [];
    for (;;) {
      const head = this.next();
      this.skipLines();
      const cond = this.condition(head.v === "unless", this.line(head));
      const [body, closed] = this.conditionBody();
      branches.push({ cond, body });
      if (!(closed ? this.elseFollows(true) : this.accept("kw", "else"))) {
        if (!closed) this.expect("kw", "end");
        this.endStmt();
        return { k: "If", branches, otherwise: null };
      }
      const after = this.p;
      this.skipLines();
      if (!this.kw("if") && !this.kw("unless")) { this.p = after; return { k: "If", branches, otherwise: this.elseBody() }; }
    }
  }
  whileStmt() {
    this.next(); this.skipLines();
    const cond = this.expr();
    return { k: "While", cond, body: this.wholeBody() };
  }
  forStmt() {
    this.next(); this.skipLines();
    const names = [this.name()];
    if (this.accept("op", ",")) names.push(this.name());
    this.skipLines(); this.expect("kw", "in"); this.skipLines();
    const iter = this.expr();
    return { k: "For", names, iter, body: this.wholeBody() };
  }
  matchStmt() {
    this.next(); this.skipLines();
    const subject = this.expr(), braces = this.openBody();
    const cases = []; let otherwise = null;
    for (;;) {
      this.skipLines();
      if (this.accept("kw", "case")) {
        const pats = [];
        this.noTernary = true;
        try { do pats.push(this.pattern()); while (this.accept("op", ",")); } finally { this.noTernary = false; }
        let guard = null;
        if (this.accept("kw", "if")) guard = this.expr();
        cases.push({ pats, guard, body: this.doBody(["case", "else", "end"], true)[0] });
      } else if (this.accept("kw", "else")) otherwise = this.doBody(["end"])[0];
      else break;
    }
    this.closeBody(braces); this.endStmt();
    return { k: "Match", subject, cases, otherwise };
  }
  // match as an expression: `case pattern => value` ... `else => value` ... `end`; the cases may
  // share a line
  matchExpr(line) {
    return this.withNL(1, () => {
      const subject = this.expr(), braces = !!this.accept("op", "{");
      const cases = []; let otherwise = null;
      for (;;) {
        if (this.accept("kw", "case")) {
          const pats = [];
          this.noTernary = true;
          try { do pats.push(this.pattern()); while (this.accept("op", ",")); } finally { this.noTernary = false; }
          let guard = null;
          if (this.accept("kw", "if")) guard = this.expr();
          if (this.kw("do")) throw this.err("a match expression's cases are 'case pattern => value'; use a match statement for 'do' blocks");
          this.expect("op", "=>");
          cases.push({ pats, guard, value: this.expr() });
        } else if (this.accept("kw", "else")) {
          if (this.kw("do")) throw this.err("a match expression ends with 'else => value'");
          this.expect("op", "=>"); otherwise = { value: this.expr() }; break;
        } else break;
      }
      if (!cases.length && !otherwise) throw this.err("match requires at least one case");
      this.closeBody(braces);
      return { k: "MatchExpr", subject, cases, otherwise, line };
    });
  }
  pattern() {
    const tk = this.peek();
    // ok v / error e
    if (tk.t === "id" && (tk.v === "ok" || tk.v === "error") && this.is("id", undefined, 1)) {
      this.next(); return { p: "Result", ok: tk.v === "ok", bind: this.next().v };
    }
    if (tk.t === "kw" && tk.v === "null") { this.next(); return { p: "Value", e: { k: "Lit", v: null } }; }
    if (tk.t === "op" && tk.v === "[") {
      this.next(); const items = [];
      this.withNL(1, () => { while (!this.op("]")) { items.push(this.subPattern()); if (!this.accept("op", ",")) break; } this.expect("op", "]"); });
      return { p: "Seq", items };
    }
    // Type name binding:  Circle c / int n / Shape.Circle c
    if (tk.t === "id") {
      const save = this.p;
      const t = this.tryType();
      if (t && t.name !== undefined || (t && (t.arr || t.opt))) {
        let after = 1;
        while (this.is("nl", undefined, after)) after++;
        if (this.is("id") && (this.is("kw", "do", after) || this.op("{", after) || this.is("kw", "if", 1) || this.op(",", 1) || this.op("=>", 1))) {
          return { p: "Type", type: t, bind: this.next().v };
        }
      }
      this.p = save;
    }
    const e = this.expr();
    if (e.k === "Call") return { p: "Destructure", callee: e.callee, items: e.args.map(a => this.argToPattern(a)) };
    if (e.k === "Bin" && (e.op === ".." || e.op === "..<")) return { p: "Range", lo: e.l, hi: e.r, incl: e.op === ".." };
    if (e.k === "Ident" || e.k === "Member") return { p: "Name", e };
    return { p: "Value", e };
  }
  subPattern() {
    if (this.op("[")) return this.pattern();
    const e = this.expr();
    return this.argToPattern(e);
  }
  argToPattern(e) {
    if (e.k === "Ident") return e.name === "_" ? { p: "Skip" } : { p: "Bind", name: e.name };
    if (e.k === "Call") return { p: "Destructure", callee: e.callee, items: e.args.map(a => this.argToPattern(a)) };
    if (e.k === "List") return { p: "Seq", items: e.items.map(a => this.argToPattern(a)) };
    return { p: "Value", e };
  }
  assertStmt() {
    this.next();
    let cond, msg = null;
    if (this.op("(") && !this.peek().sp) {          // assert(cond, "message")
      const save = this.p;
      try {
        this.next();
        const items = this.withNL(1, () => { const a = []; while (!this.op(")")) { a.push(this.expr()); if (!this.accept("op", ",")) break; } this.expect("op", ")"); return a; });
        if (this.eol() && items.length >= 1 && items.length <= 2) { cond = items[0]; msg = items[1] || null; }
        else this.p = save;
      } catch (e) { if (!(e instanceof CompileError)) throw e; this.p = save; }
    }
    if (!cond) {
      cond = this.expr();
      if (!this.eol() && !this.kw("end")) { this.accept("op", ","); msg = this.expr(); }
    }
    this.endStmt();
    return { k: "Assert", cond, msg };
  }
  tryStmt() {
    this.next();
    let closed = false;        // the last part was in braces, so no `end` follows
    const catches = []; let fin = null;
    const part = last => {
      const save = this.p;
      this.skipLines();
      closed = !!this.accept("op", "{");
      if (!closed) this.p = save;
      const body = this.block(closed ? ["}"] : last ? ["end"] : ["catch", "finally", "end"], false, !closed && !last);
      if (closed) this.expect("op", "}");
      return body;
    };
    // The next clause. After a complete `try` in braces, one on a later line belongs to an enclosing
    // `try` without braces unless it has braces itself.
    const clause = word => {
      const save = this.p;
      if (closed) this.skipLines();
      const sameLine = this.p === save;
      if (this.kw(word)) {
        if (!closed || sameLine || !this.catchOpen || !catches.length) return !!this.next();
        let n = 1;
        while (!this.eol(n) && !this.op("{", n)) n++;
        while (this.is("nl", undefined, n)) n++;
        if (this.op("{", n)) return !!this.next();
      }
      this.p = save; return false;
    };
    const body = part(false);
    while (clause("catch")) {
      let type = null, name = null;
      if (this.is("str")) {                           // catch "Name" e
        const tk = this.next();
        if (!(tk.v.length === 1 && typeof tk.v[0] === "string")) throw this.err("a catch name must be a plain string", tk);
        type = tk.v[0]; if (this.is("id")) name = this.name();
      }
      else if (this.is("id") && this.is("id", undefined, 1)) { type = this.type().name; name = this.name(); }
      else if (this.is("id") && this.op(".", 1) && this.is("id", undefined, 2) && this.is("id", undefined, 3)) {   // catch cli.usage_error e
        this.next(); this.next(); type = this.name(); name = this.name();
      }
      else if (this.is("id")) { const n = this.name(); if (/^[A-Z]/.test(n) && (n === "Error" || ERROR_TYPES.includes(n))) type = n; else name = n; }
      catches.push({ type, name, body: part(false) });
    }
    if (clause("finally")) fin = part(true);
    else if (!catches.length) throw this.err("try requires catch or finally");
    if (!closed) this.expect("kw", "end");
    this.endStmt();
    return { k: "Try", body, catches, fin };
  }
  exprStatement() {
    const tk = this.peek();
    // `++x` / `--x` and `x++` / `x--` add or subtract 1: `x += 1`
    if (this.op("++") || this.op("--")) {
      const op = this.next(), target = this.outerExpr(true);
      if (!/^(Ident|Member|Index|InstField)$/.test(target.k)) throw this.err("invalid assignment target", tk);
      this.endStmt();
      return { k: "Assign", target, op: op.v === "++" ? "+=" : "-=", value: { k: "Lit", v: 1n } };
    }
    const start = this.idx(0);
    const e = this.outerExpr(true);
    if (this.op("++") || this.op("--")) {
      const op = this.next();
      if (!/^(Ident|Member|Index|InstField)$/.test(e.k)) throw this.err("invalid assignment target", tk);
      this.endStmt();
      return { k: "Assign", target: e, op: op.v === "++" ? "+=" : "-=", value: { k: "Lit", v: 1n } };
    }
    if (this.op(".=")) {
      // `x .= f(a)` is `x = x.f(a)`: the target's tokens are read again before the member
      const at = this.idx(0), op = this.next();
      if (!this.is("id")) throw this.err("'.=' expects a member after it, such as 'name .= upper()'", op);
      const copy = this.toks.slice(start, at).filter(t => t.t !== "nl").map(t => ({ ...t }));
      copy.push({ t: "op", v: ".", s: op.s, e: op.s + 1, sp: false });
      this.toks[this.idx(0)] = { ...this.toks[this.idx(0)], sp: false };
      this.toks.splice(this.p, 0, ...copy);
      if (!/^(Ident|Member|Index|InstField)$/.test(e.k)) throw this.err("invalid assignment target", tk);
      const value = this.outerExpr();
      this.endStmt();
      return { k: "Assign", target: e, op: "=", value };
    }
    if (this.is("op") && ASSIGN_OPS.has(this.peek().v)) {
      const op = this.next().v;
      const value = this.outerExpr();
      if (!/^(Ident|Member|Index|InstField)$/.test(e.k)) throw this.err("invalid assignment target", tk);
      this.endStmt();
      return { k: "Assign", target: e, op, value };
    }
    this.endStmt();
    return { k: "Expr", e };
  }

  /* ---------------- expressions */
  // An expression that may be an outer call without parentheses:  print a, b   /   f x
  outerExpr() {
    const tk = this.peek();
    if (this.soft("spawn") && (this.is("id", undefined, 1) || this.kw("function", 1)) && this.sameLine(0, 1)) return this.expr();
    if (tk.t === "id" || (tk.t === "kw" && (tk.v === "this" || tk.v === "super"))) {
      const save = this.p;
      let head = this.postfix(this.span(this.primary(), tk.s), true, tk.s);
      if ((head.k === "Ident" || head.k === "Member" || head.k === "InstField") && this.op("(") && this.peek().sp) {
        const after = this.p;
        try {
          this.next();
          const args = this.withNL(1, () => { const a = []; while (!this.op(")")) { a.push(this.expr()); if (!this.accept("op", ",")) break; } this.expect("op", ")"); return a; });
          const nt = this.peek();
          const continues = this.binOp() || this.op(",") || (nt.t === "op" && /^[.\[(?]$/.test(nt.v)) || nt.t === "str" || nt.t === "id" || nt.t === "num";
          if (!continues) return this.span({ k: "Call", callee: head, args, outer: true, line: this.line(tk) }, tk.s);
        } catch (e) { if (!(e instanceof CompileError)) throw e; }
        this.p = after;
      }
      if ((head.k === "Ident" || head.k === "Member" || head.k === "InstField") && this.canStartOuterArg()) {
        const args = [], from = this.toks[this.p - 1].e;
        do args.push(this.expr()); while (this.accept("op", ","));
        // where parentheses would go (editors show them as ghost text): after the callee, after the last argument
        if (this.bareCalls) this.bareCalls.push({ from, to: this.toks[this.p - 1].e });
        return this.span({ k: "Call", callee: head, args, outer: true, line: this.line(tk) }, tk.s);
      }
      // not an outer call: re-parse normally (spaced ( or [ were left for us)
      this.p = save;
    }
    return this.expr();
  }
  canStartOuterArg() {
    const t = this.peek();
    if (t.t === "nl" || t.t === "eof") return false;
    if (t.t === "num" || t.t === "str" || t.t === "char" || t.t === "markup" || t.t === "json" || t.t === "id") return true;
    if (t.t === "kw") return /^(true|false|null|not|function|this|attr|super|match)$/.test(t.v);
    if (t.t === "op") {
      if ((t.v === "(" || t.v === "[") && t.sp) return true;
      if ((t.v === "-" || t.v === "+") && t.sp && !this.peek(1).sp) return true;
    }
    return false;
  }
  // `items which condition` keeps the items for which the condition holds. It binds looser than every
  // other operator and chains left to right: `xs which > 1 which < 9`.
  expr(minPrec) {
    const s0 = this.peek().s;
    let e = this.span(this.infix(this.unary(), minPrec || 0), s0);
    while (!minPrec && this.peek().t === "kw" && this.peek().v === "which") e = this.span(this.which(e), s0);
    // x if condition else y: the lowest precedence, right associative
    if (!minPrec && !this.noTernary && this.kw("if")) {
      const tk = this.next();
      const saved = this.noTernary; this.noTernary = true;
      let cond;
      try { cond = this.expr(); } finally { this.noTernary = saved; }
      if (!this.kw("else")) throw this.err("'x if condition' needs 'else': x if condition else y");
      this.next();
      e = this.span({ k: "Ternary", c: cond, a: e, b: this.expr(), line: this.line(tk) }, s0);
    }
    return e;
  }
  which(items) {
    const tk = this.next(), line = this.line(tk), at = this.peek();
    if (at.t === "nl" || at.t === "eof" || (at.t === "kw" && at.v === "which"))
      throw this.err("'which' expects a condition, such as 'which .age >= 18' or 'which > 10'", at);
    this.whichDepth = (this.whichDepth || 0) + 1;
    let cond;
    try { cond = this.infix(this.unary(), 0); } finally { this.whichDepth--; }
    const params = [{ name: "$which", type: null, def: null }];
    return { k: "Which", e: items, fn: { k: "Lambda", params, ret: null, body: [{ k: "Return", value: cond, line }], line }, line };
  }
  unary() {
    const tk = this.peek();
    if (this.whichDepth > 0) {
      // inside a `which` condition, `.name` reads a member of the item, and a leading operator compares it
      if (tk.t === "op" && tk.v === "." && this.peek(1).t === "id") return this.postfix({ k: "Ident", name: "$which", line: this.line(tk) });
      if ((tk.t === "op" && ["==", "!=", "<", ">", "<=", ">=", "*", "/", "//", "%"].includes(tk.v)) || (tk.t === "kw" && (tk.v === "in" || tk.v === "is")))
        return { k: "Ident", name: "$which", line: this.line(tk) };
    }
    if (tk.t === "op" && (tk.v === "-" || tk.v === "+")) {
      this.next();
      const operand = this.infix(this.unary(), 10);
      return this.span({ k: "Unary", op: tk.v, e: operand, line: this.line(tk) }, tk.s);
    }
    if (tk.t === "kw" && tk.v === "not") { this.next(); return this.span({ k: "Not", e: this.expr(2), line: this.line(tk) }, tk.s); }
    return this.postfix(this.span(this.primary(), tk.s), undefined, tk.s);
  }
  binOp() {
    const t = this.peek();
    if (t.t === "op" && t.v === "??") throw this.err("'??' was renamed to 'otherwise': write 'a otherwise b'");
    if (t.t === "op" && t.v === ":" && this.colonStop) return null;
    if (t.t === "op" && t.v in BIN) return t.v;
    if (t.t === "kw" && (t.v === "and" || t.v === "or" || t.v === "in" || t.v === "is" || t.v === "as" || t.v === "otherwise")) return t.v;
    return null;
  }
  infix(left, minPrec) {
    for (;;) {
      const op = this.binOp();
      if (!op) return left;
      const prec = BIN[op];
      if (prec <= minPrec) return left;
      const tk = this.next(), line = this.line(tk), s0 = left && left.s0 !== undefined ? left.s0 : tk.s;
      if (op === "is" || op === "as") {
        const type = this.type();
        left = this.span({ k: op === "is" ? "Is" : "As", e: left, type, line }, s0, tk.s);
        continue;
      }
      if (prec === 3 || (prec === 4 && op !== "in")) {
        const ops = [op], items = [left, this.expr(prec)];
        while (this.binOp() && BIN[this.binOp()] === prec && this.binOp() !== "in" && this.binOp() !== "is") {
          ops.push(this.next().v); items.push(this.expr(prec));
        }
        left = this.span(ops.length === 1 ? { k: "Bin", op, l: items[0], r: items[1], line } : { k: "Chain", ops, items, line }, s0, tk.s);
        continue;
      }
      if (op === ":" || op === "**") this.usesPrelude = true;
      const right = this.expr(op === "**" ? prec - 1 : prec);
      left = this.span(op === "and" || op === "or" ? { k: "Logic", op, l: left, r: right, line } : { k: "Bin", op, l: left, r: right, line }, s0, tk.s);
    }
  }
  primary() {
    const tk = this.next(), line = this.line(tk);
    switch (tk.t) {
      case "num":
        if (tk.unit) return { k: "Qty", v: typeof tk.v === "object" ? tk.v.d : tk.v, unit: tk.unit, text: this.S.text.slice(tk.s, tk.e), line };
        return { k: "Lit", v: typeof tk.v === "object" ? tk.v.d : tk.v };
      case "str": return this.strNode(tk.v);
      case "char": return { k: "Lit", v: tk.v };
      case "markup": return this.markup(tk.v);
      case "json": return { k: "JsonLit", v: tk.v };
      case "id":
        if (tk.v === "inst" && this.is("id") && this.line(this.peek()) === line) throw this.err(`'inst' was removed: write this.${this.peek().v}`, tk);
        if ((tk.v === "spawn" || (tk.w && tk.v.toLowerCase() === "spawn" && !this.S.names.has(tk.v))) && (this.is("id") || this.kw("function")) && this.line(this.peek()) === line) return this.spawn(line);
        return { k: "Ident", name: tk.v, line };
      case "kw":
        switch (tk.v) {
          case "true": return { k: "Lit", v: true };
          case "false": return { k: "Lit", v: false };
          case "null": return { k: "Lit", v: null };
          case "this": {
            // this.name: a field or bound method of the receiver; `this` alone is the receiver
            if (this.op(".") && this.is("id", undefined, 1)) { this.next(); return { k: "InstField", name: this.name(), line }; }
            return { k: "Self" };
          }
          case "attr": return { k: "Attr", name: this.name(), line };
          case "super": {
            // super.name, super.constructor(...) (the base constructor), super.Base.name
            this.expect("op", ".");
            let name = this.name();
            if (name === "init") throw this.err("constructors are called with super.constructor(...)");
            if (name === "constructor") name = "init";
            let base = null;
            if (this.op(".") && this.is("id", undefined, 1) && (/^[A-Z]/.test(name) || this.peek(1).v === "constructor")) {
              this.next(); base = name; name = this.name(); if (name === "constructor") name = "init";
            }
            return { k: "Super", name, base, line };
          }
          case "function": return this.lambda(line);
          case "match": return this.matchExpr(line);
        }
        break;
      case "op":
        if (tk.v === "(") {
          return this.withColon(false, () => this.withNL(1, () => { const e = this.expr(); this.expect("op", ")"); return { k: "Paren", e }; }));
        }
        if (tk.v === "[") {
          return this.withColon(false, () => this.withNL(1, () => {
            const items = [];
            while (!this.op("]")) { items.push(this.expr()); if (!this.accept("op", ",")) break; }
            this.expect("op", "]");
            return { k: "List", items, line };
          }));
        }
        if (tk.v === "{") {
          // `{a: b}` is a map entry, not the slice a:b
          const key = () => this.withColon(true, () => this.expr());
          return this.withColon(false, () => this.withNL(1, () => {
            if (this.accept("op", "}")) return { k: "EmptyBraces", line };
            const first = key();
            if (this.accept("op", ":")) {
              const entries = [[first, this.expr()]];
              while (this.accept("op", ",")) { if (this.op("}")) break; const k = key(); this.expect("op", ":"); entries.push([k, this.expr()]); }
              this.expect("op", "}");
              return { k: "MapLit", entries, line };
            }
            const items = [first];
            while (this.accept("op", ",")) { if (this.op("}")) break; items.push(this.expr()); }
            this.expect("op", "}");
            return { k: "SetLit", items, line };
          }));
        }
    }
    throw this.err(`expected an expression, got ${this.desc(tk)}`, tk);
  }
  // spawn f(x) / spawn worker / spawn function() ... end: flywheel.js has no threads, so the call
  // runs at once and the task keeps its result (or error) for join()
  spawn(line) {
    let target;
    if (this.kw("function")) { this.next(); target = { k: "Call", callee: this.lambda(line), args: [], line }; }
    else {
      if (this.peek().t === "kw") throw this.err("'spawn' expects a function call or a function, such as 'spawn work(5)'");
      target = this.outerExpr();
      if (/^(Ident|Member|InstField)$/.test(target.k)) target = { k: "Call", callee: target, args: [], line };
      if (target.k !== "Call") throw this.err("'spawn' expects a function call or a function, such as 'spawn work(5)'");
    }
    return { k: "Spawn", fn: { k: "Lambda", params: [], ret: null, body: [{ k: "Return", value: target, line }], line }, line };
  }
  lambda(line) {
    const params = this.params();
    let ret = null;
    if (this.accept("kw", "returns")) ret = this.type();
    if (this.accept("op", "=>")) {
      const e = this.expr();
      return { k: "Lambda", params, ret, body: [{ k: "Return", value: e, line }], line };
    }
    const body = this.wholeBlock();
    return { k: "Lambda", params, ret, body, line };
  }
  postfix(e, head, s0) {
    if (s0 === undefined) s0 = e && e.s0;
    for (;;) {
      if (e && e.s0 === undefined && s0 !== undefined) this.span(e, s0);
      const t = this.peek();
      if (t.t !== "op") return e;
      if (t.v === "." ) {
        const n = this.peek(1);
        if (n.t !== "id" && n.t !== "kw") return e;
        this.next(); this.next();
        e = this.span({ k: "Member", e, name: n.v, line: this.line(n) }, s0, n.s);
        continue;
      }
      if (t.v === "(") {
        if (head && t.sp) return e;
        this.next();
        const args = this.withColon(false, () => this.withNL(1, () => this.callArgs()));
        e = this.span({ k: "Call", callee: e, args, line: this.line(t) }, s0);
        continue;
      }
      if (t.v === "[") {
        if (t.sp && (head || e.k === "Lit")) return e;
        this.next();
        const index = this.withColon(false, () => this.withNL(1, () => { const i = this.subscript(); this.expect("op", "]"); return i; }));
        e = this.span({ k: "Index", e, index, line: this.line(t) }, s0);
        continue;
      }
      if (t.v === "<" && !t.sp && (e.k === "Ident" || e.k === "Member")) {
        const save = this.p;
        try {
          const args = this.typeArgs();
          const n = this.peek();
          if ((n.t === "op" && /^[(),\]}]$/.test(n.v)) || n.t === "nl" || n.t === "eof" || (n.t === "op" && n.v === "." )) {
            e = { k: "TypeApp", e, args, line: this.line(t) };
            continue;
          }
        } catch (err) { if (!(err instanceof CompileError)) throw err; }
        this.p = save;
        return e;
      }
      return e;
    }
  }
  strNode(parts) {
    if (parts.length === 1 && typeof parts[0] === "string") return { k: "Lit", v: parts[0] };
    return { k: "Str", parts: parts.map(p => typeof p === "string" ? p : { e: this.sub(p.toks), spec: p.spec }) };
  }
  sub(toks) {
    const P = new Parser(this.S, toks, false);
    const e = P.expr();
    if (!P.is("eof")) throw P.err(`unexpected ${P.desc(P.peek())}`);
    return e;
  }
  markup(n) {
    if (n.k === "Text") return n;
    if (n.k === "Toks") return { k: "MExpr", e: this.sub(n.toks) };
    if (n.k === "El" && VECTOR_TAG.test(n.tag)) {
      // `<vector2 x=1 y={n}>` is the call vector2(x=1, y=n), and `<vector3 1 2.5 {z}>` gives the
      // components in order: numbers (1, -2, 0.5, 1e3), or {expression}
      const at = { s: n.off }, dims = Number(n.tag[6]), line = this.S.pos(n.off).line;
      let position = 0;
      const args = n.attrs.map(a => {
        if (a.name === "") {
          if (position >= dims) throw this.err(`<${n.tag}> takes at most ${dims} components`, at);
          a = { name: "xyzw"[position++], v: a.v };
        }
        if (a.name.length !== 1 || "xyzw".indexOf(a.name) < 0 || "xyzw".indexOf(a.name) >= dims)
          throw this.err(`${n.tag} has the components ${"xyzw".slice(0, dims)}, not '${a.name}'`, at);
        let e;
        if (a.v && a.v.k === "Toks") e = this.sub(a.v.toks);
        else {
          const text = a.v && a.v.parts.length === 1 && typeof a.v.parts[0] === "string" ? a.v.parts[0] : null;
          if (text === null || !/^[+-]?([0-9]+(\.[0-9]+)?|\.[0-9]+)([eE][+-]?[0-9]+)?$/.test(text))
            throw this.err(`<${n.tag}> component '${a.name}' must be a number or {expression}, such as ${a.name}=3 or ${a.name}=1.5`, at);
          e = { k: "Lit", v: /[.eE]/.test(text) ? Number(text) : BigInt(text) };
        }
        return { k: "Named", name: a.name, e, line };
      });
      if (n.children.length) throw this.err(`<${n.tag}> is a value and holds no children`, at);
      return { k: "Call", callee: { k: "Ident", name: n.tag, line }, args, line };
    }
    const attrs = n.attrs.map(a => ({
      name: a.name,
      v: a.v === null ? null : a.v.k === "Toks" ? this.sub(a.v.toks) : this.strNode(a.v.parts),
    }));
    return { k: "Markup", tag: n.tag, attrs, children: n.children.map(c => this.markup(c)), line: this.S.pos(n.off).line };
  }
}

function parse(text, name) {
  const S = new Source(text, name);
  const toks = tokenizeSource(S);
  const P = new Parser(S, toks, true);
  return P.program();
}
// The calls written without parentheses (`print 123`): [{ from, to }] offsets into `text` where
// `(` and `)` would go. A syntax error ends the list at the statement before it; text that does
// not tokenize (an unfinished string or tag) gives null.
function bareCalls(text) {
  const S = new Source(text, "main.fw");
  let toks;
  try { toks = tokenizeSource(S); } catch (e) { return null; }
  const P = new Parser(S, toks, true);
  P.bareCalls = [];
  try { P.program(); } catch (e) { if (!(e instanceof CompileError)) throw e; }
  const seen = new Map();
  for (const c of P.bareCalls) if (c.to > c.from) seen.set(c.from, c);
  return [...seen.values()].sort((a, b) => a.from - b.from);
}

/* =========================================================================================
 * runtime values
 * ========================================================================================= */
class FwChar { constructor(cp) { this.cp = cp; } toString() { return String.fromCodePoint(this.cp); } }
class Tuple { constructor(items) { this.items = items; } }
// `bool enabled/disabled = true`: the scope entry of `disabled`, which reads `not enabled`
class NegAlias { constructor(target) { this.target = target; } }
// A name brought in by `extend`: a member of the extended class's object, or a static of the class.
class Forward { constructor(owner, name) { this.owner = owner; this.name = name; } }
class Instance { constructor(cls) { this.cls = cls; this.f = new Map(); } }
class EnumVal { constructor(en, member, fields) { this.en = en; this.member = member; this.fields = fields; } }
class ResultVal { constructor(ok, v) { this.ok = ok; this.v = v; } }
class FwFunc {
  constructor(name, params, body, closure, opts) {
    this.name = name; this.params = params; this.body = body; this.closure = closure;
    this.cls = opts && opts.cls || null; this.isMethod = !!(opts && opts.method);
  }
}
class Bound { constructor(fn, self) { this.fn = fn; this.self = self; } }
// An argument left out by name (`f(a, c=1)` skips b): the callee uses the parameter's default
const ABSENT = Symbol("absent");
class Native { constructor(name, fn) { this.name = name; this.fn = fn; } }
class FwClass {
  constructor(name) {
    this.name = name; this.base = null; this.bases = []; this.ifaces = []; this.fields = []; this.methods = new Map();
    this.isInterface = false; this.isEnumMember = false;
    this.statics = new Map(); this.access = new Map(); this.staticAccess = new Map();
  }
}
// thread.task, the value of `spawn call`
const TASK = new FwClass("thread.task");
class FwEnum { constructor(name) { this.name = name; this.members = []; this.byName = new Map(); } }
class EnumMember { constructor(en, name, index, fields) { this.en = en; this.name = name; this.index = index; this.fields = fields; this.value = null; } }
class Module { constructor(name, members) { this.name = name; this.members = members; } }
// The public names of a module written in Flywheel, read from its scope as they are now: a
// global the module changes later reads changed through the module too.
class LiveMembers {
  constructor(vars, hidden) { this.vars = vars; this.hidden = hidden; }
  has(k) { return !this.hidden.has(k) && this.vars.has(k); }
  get(k) { return this.has(k) ? this.vars.get(k) : undefined; }
  set(k, v) { this.vars.set(k, v); return this; }
  *[Symbol.iterator]() { for (const [k, v] of this.vars) if (!this.hidden.has(k)) yield [k, v]; }
  keys() { return [...this].map(([k]) => k)[Symbol.iterator](); }
}
class Component { constructor(name, node, scope, isVoid) { this.name = name; this.node = node; this.scope = scope; this.isVoid = isVoid; } }
class JsonVal { constructor(v) { this.v = v; } }
class Window { constructor(title) { this.title = title; this.tree = null; } }

class FwElement {
  constructor(tag) { this.tag = tag; this.attrs = new Map(); this.children = []; this.parent = null; }
}

class FwMap {
  constructor() { this.m = new Map(); this.frozen = false; }
  get size() { return this.m.size; }
  slot(interp, k, create) {
    if (k instanceof Instance && findMethod(k.cls, "hash")) {
      const h = interp.callMethod(k, "hash", []);
      for (const [sk, ent] of this.m) if (sk.startsWith("h" + h + "#") && interp.eq(ent.k, k)) return sk;
      return create ? "h" + h + "#" + (this.seq = (this.seq || 0) + 1) : null;
    }
    return keyOf(k);
  }
  get(interp, k) { const s = this.slot(interp, k); const ent = s && this.m.get(s); return ent; }
  set(interp, k, v) { if (this.frozen) fail("ValueError", "cannot modify a frozen map"); const s = this.slot(interp, k, true); const ent = this.m.get(s); if (ent) ent.v = v; else this.m.set(s, { k, v }); }
  remove(interp, k) { if (this.frozen) fail("ValueError", "cannot modify a frozen map"); const s = this.slot(interp, k); return s ? this.m.delete(s) : false; }
  has(interp, k) { return !!this.get(interp, k); }
  keys() { return [...this.m.values()].map(e => e.k); }
  values() { return [...this.m.values()].map(e => e.v); }
}
class FwSet {
  constructor() { this.m = new FwMap(); this.frozen = false; }
  get size() { return this.m.size; }
  add(interp, v) { if (this.frozen) fail("ValueError", "cannot modify a frozen set"); if (this.m.has(interp, v)) return false; this.m.set(interp, v, true); return true; }
  has(interp, v) { return this.m.has(interp, v); }
  remove(interp, v) { if (this.frozen) fail("ValueError", "cannot modify a frozen set"); return this.m.remove(interp, v); }
  items() { return this.m.keys(); }
}

function keyOf(v) {
  if (typeof v === "bigint") return "i" + v;
  if (typeof v === "number") return "d" + v;
  if (typeof v === "string") return "s" + v;
  if (typeof v === "boolean") return "b" + v;
  if (v === null) return "n";
  if (v instanceof FwChar) return "c" + v.cp;
  if (v instanceof EnumVal && !v.fields) return "e" + v.en.name + "." + v.member.index;
  if (v instanceof Tuple) return "t[" + v.items.map(keyOf).join(",") + "]";
  if (v instanceof Quantity) return "q" + v.ns.id + ":" + (Number(v.amount) * v.ns.factors[v.unit].value).toPrecision(12);
  if (v instanceof Instance || v instanceof FwElement) { if (!v.__id) v.__id = ++keyOf.seq; return "o" + v.__id; }
  fail("ValueError", "value is not hashable");
}
keyOf.seq = 0;

const I64MIN = -(2n ** 63n), I64MAX = 2n ** 63n - 1n;
const ck = v => { if (v < I64MIN || v > I64MAX) fail("NumericError", "integer overflow"); return v; };
const isNum = v => typeof v === "bigint" || typeof v === "number";
const isSeq = v => Array.isArray(v) || v instanceof Tuple;
const seqItems = v => Array.isArray(v) ? v : v instanceof Tuple ? v.items : null;
const cps = s => Array.from(s);
const strLen = s => { let n = 0; for (const _ of s) n++; return n; };

// The C3 linearization of a class: itself, then its bases, every class before its own bases.
function mro(cls) {
  if (cls._mro) return cls._mro;
  const seqs = cls.bases.map(b => mro(b).slice()).concat([cls.bases.slice()]);
  const out = [cls];
  for (;;) {
    const live = seqs.filter(q => q.length);
    if (!live.length) break;
    const next = live.map(q => q[0]).find(c => !live.some(q => q.indexOf(c) > 0));
    if (!next) throw new FwThrow(new FwError("TypeError", `class ${cls.name} has an inconsistent base class order (no linearization)`));
    out.push(next);
    for (const q of live) if (q[0] === next) q.shift();
  }
  return (cls._mro = out);
}
function findMethod(cls, name) {
  for (const c of mro(cls)) { const m = c.methods.get(name); if (m) return m; }
  return null;
}
// super.name: the implementation after `from` in the linearization of `cls`
function nextMethod(cls, from, name) {
  const order = mro(cls);
  for (let i = order.indexOf(from) + 1; i < order.length; i++) { const m = order[i].methods.get(name); if (m) return m; }
  return null;
}
function isSubclass(cls, target) {
  const seen = new Set();
  const walk = c => {
    if (!c || seen.has(c)) return false;
    seen.add(c);
    if (c === target) return true;
    if (c.bases.some(walk)) return true;
    return c.ifaces.some(walk);
  };
  return walk(cls);
}

/* ---------------------------------------------------------------- number formatting */
function fmtG(x, prec) {
  prec = prec || 15;
  if (Number.isNaN(x)) return "nan";
  if (!Number.isFinite(x)) return x < 0 ? "-inf" : "inf";
  if (x === 0) return Object.is(x, -0) ? "-0" : "0";
  const ex = x.toExponential(prec - 1);
  let [mant, e] = ex.split("e"); const exp = parseInt(e, 10);
  if (exp < -4 || exp >= prec) {
    if (mant.includes(".")) mant = mant.replace(/0+$/, "").replace(/\.$/, "");
    return mant + "e" + (exp < 0 ? "-" : "+") + String(Math.abs(exp)).padStart(2, "0");
  }
  let s = x.toFixed(Math.max(0, prec - 1 - exp));
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return s;
}
function groupDigits(s, sep, every) {
  const neg = s[0] === "-" ? "-" : ""; if (neg) s = s.slice(1);
  let [int, frac] = s.split(".");
  let out = "";
  while (int.length > every) { out = sep + int.slice(-every) + out; int = int.slice(0, -every); }
  return neg + int + out + (frac !== undefined ? "." + frac : "");
}
function applySpec(interp, v, spec) {
  const m = /^(?:(.)?([<>^=]))?([+\- ])?(#)?(0)?(\d+)?([,_])?(?:\.(\d+))?([bcdeEfFgGosxX%])?$/su.exec(spec);
  if (!m) fail("ValueError", `invalid format spec '${spec}'`);
  let [, fill, align, sign, alt, zero, width, group, prec, type] = m;
  if (!align && fill) { align = fill; fill = undefined; }
  width = width ? parseInt(width, 10) : 0;
  prec = prec !== undefined ? parseInt(prec, 10) : null;
  let body, numeric = false, neg = false;
  if (v instanceof EnumVal || v instanceof Instance || v instanceof FwChar || typeof v === "boolean" || v === null) {
    if (v instanceof FwChar && type && type !== "s" && type !== "c") v = BigInt(v.cp);
  }
  if (isNum(v) && type !== "s") {
    numeric = true;
    let x = v;
    const t = type || (typeof x === "bigint" ? "d" : "");
    if ("doxXbc".includes(t) && t) {
      if (typeof x === "number") { if (!Number.isInteger(x)) fail("ValueError", `format '${t}' needs an integer`); x = BigInt(x); }
      if (t === "c") { body = String.fromCodePoint(Number(x)); numeric = false; }
      else {
        neg = x < 0n; if (neg) x = -x;
        const base = { d: 10, o: 8, x: 16, X: 16, b: 2 }[t];
        body = x.toString(base); if (t === "X") body = body.toUpperCase();
        if (group) body = groupDigits(body, group, base === 10 ? 3 : 4);
        if (alt && base !== 10) body = { 8: "0o", 16: t === "X" ? "0X" : "0x", 2: "0b" }[base] + body;
      }
    } else {
      x = Number(x);
      neg = x < 0 || Object.is(x, -0); if (neg) x = -x;
      if (t === "f" || t === "F") body = x.toFixed(prec === null ? 6 : prec);
      else if (t === "e" || t === "E") {
        let s = x.toExponential(prec === null ? 6 : prec);
        s = s.replace(/e([+-])(\d)$/, "e$10$2"); body = t === "E" ? s.toUpperCase() : s;
      } else if (t === "%") body = (x * 100).toFixed(prec === null ? 6 : prec) + "%";
      else if (t === "g" || t === "G") body = fmtG(x, prec === null ? 6 : Math.max(prec, 1));
      else body = prec === null ? (typeof v === "bigint" ? v.toString().replace("-", "") : fmtG(x)) : fmtG(x, Math.max(prec, 1));
      if (group) body = groupDigits(body.replace(/%$/, ""), group, 3) + (body.endsWith("%") ? "%" : "");
    }
    const sg = neg ? "-" : sign === "+" ? "+" : sign === " " ? " " : "";
    if (zero && !align) { fill = "0"; align = "="; }
    if (align === "=") {
      const padN = Math.max(0, width - strLen(sg + body));
      return sg + (fill || " ").repeat(padN) + body;
    }
    body = sg + body;
  } else {
    body = interp.show(v, false);
    if (prec !== null) body = cps(body).slice(0, prec).join("");
  }
  const len = strLen(body);
  if (len >= width) return body;
  const f = fill || " ", n = width - len;
  const a = align || (numeric ? ">" : "<");
  if (a === "<") return body + f.repeat(n);
  if (a === ">") return f.repeat(n) + body;
  const l = Math.floor(n / 2);
  return f.repeat(l) + body + f.repeat(n - l);
}

const escHtml = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const escAttr = escHtml;
function escStr(s, q) {
  let out = "";
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (ch === "\\") out += "\\\\";
    else if (ch === q) out += "\\" + q;
    else if (ch === "\n") out += "\\n";
    else if (ch === "\t") out += "\\t";
    else if (ch === "\r") out += "\\r";
    else if (c < 32 || c === 127) out += "\\u{" + c.toString(16) + "}";
    else out += ch;
  }
  return out;
}

/* =========================================================================================
 * units: `unitns time`, `unit time.min = 60`, `unitconv 1length.m / 1time.s = 1speed.mps`,
 * quantities such as 15s (they keep the unit they were written in), int[time] / float[time]
 * types, and the metric, imperial, and time unit libraries. Units apply to every numeric type;
 * mixing namespaces is checked when the operation runs.
 * ========================================================================================= */
const bgcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
function ratio(num, den) { const g = bgcd(num, den) || 1n; num /= g; den /= g; return { num, den, value: Number(num) / Number(den) }; }
function decimalRatio(text) {
  if (/[eE]/.test(text)) { const x = Number(text); return { num: 0n, den: 0n, value: x, inexact: true }; }
  const [whole, frac = ""] = text.split(".");
  return ratio(BigInt(whole + frac || "0"), 10n ** BigInt(frac.length));
}
function divideRatio(a, b) {
  if (a.inexact || b.inexact) return { value: a.value / b.value, inexact: true };
  return ratio(a.num * b.den, a.den * b.num);
}
class UnitNs {
  constructor(name, module) { this.name = name; this.module = module; this.units = []; this.factors = []; this.id = ++UnitNs.seq; this.visible = true; }
  index(unit) { return this.units.indexOf(unit); }
}
UnitNs.seq = 0;
class Quantity { constructor(ns, amount, unit) { this.ns = ns; this.amount = amount; this.unit = unit; } }
// The unit declarations of the library modules (stdlib/fw/_time.fw, metric.fw, imperial.fw).
const UNIT_LIBRARIES = {
  time: { needs: [], src: `unitns time
unit time.ns = 1/1000000000
unit time.us = 1/1000000
unit time.ms = 1/1000
unit time.s = 1
unit time.min = 60
unit time.h = 3600
unit time.d = 86400
unit time.wk = 604800
` },
  metric: { needs: ["time"], src: `unitns length
unit length.nm = 1/1000000000
unit length.um = 1/1000000
unit length.mm = 1/1000
unit length.cm = 1/100
unit length.dm = 1/10
unit length.m = 1
unit length.km = 1000
unitns area
unit area.mm2 = 1/1000000
unit area.cm2 = 1/10000
unit area.m2 = 1
unit area.ha = 10000
unit area.km2 = 1000000
unitns volume
unit volume.ml = 1/1000
unit volume.cm3 = 1/1000
unit volume.cl = 1/100
unit volume.dl = 1/10
unit volume.l = 1
unit volume.dm3 = 1
unit volume.m3 = 1000
unitns weight
unit weight.mg = 1/1000000
unit weight.g = 1/1000
unit weight.kg = 1
unit weight.t = 1000
unitns speed
unit speed.mps = 1
unit speed.kmph = 5/18
unitconv 1length.m * 1length.m = 1area.m2
unitconv 1area.m2 * 1length.m = 1volume.m3
unitconv 1length.m / 1time.s = 1speed.mps
` },
  imperial: { needs: ["metric", "time"], src: `unitns length
unit length.inch = 1/12
unit length.ft = 1
unit length.yd = 3
unit length.ch = 66
unit length.fur = 660
unit length.mi = 5280
unitns area
unit area.sqin = 1/144
unit area.sqft = 1
unit area.sqyd = 9
unit area.acre = 43560
unit area.sqmi = 27878400
unitns volume
unit volume.floz = 1
unit volume.gi = 5
unit volume.pt = 20
unit volume.qt = 40
unit volume.gal = 160
unit volume.cuin = 16.387064/28.4130625
unit volume.cuft = 28316.846592/28.4130625
unitns weight
unit weight.oz = 1/16
unit weight.lb = 1
unit weight.st = 14
unit weight.cwt = 112
unit weight.ton = 2240
unitns speed
unit speed.fps = 1
unit speed.mph = 22/15
unitconv 1length.ft * 1length.ft = 1area.sqft
unitconv 1area.sqft * 1length.ft = 1volume.cuft
unitconv 1length.ft / 1time.s = 1speed.fps
unitconv 1length.ft = 0.3048metric.length.m
unitconv 1area.sqft = 0.09290304metric.area.m2
unitconv 1volume.floz = 28.4130625metric.volume.ml
unitconv 1weight.lb = 0.45359237metric.weight.kg
unitconv 1speed.fps = 0.3048metric.speed.mps
` },
};

/* =========================================================================================
 * scopes
 * ========================================================================================= */
/* Files, for imports of local modules: Node's fs when it is there, or opts.readFile and
 * opts.isDirectory / opts.listDirectory (a browser can serve its own files this way). */
const nodeFs = (() => { try { return typeof require === "function" ? require("fs") : null; } catch (e) { return null; } })();
const pathJoin = (...parts) => {
  const out = [];
  let absolute = false;
  parts.filter(p => p !== "").forEach((p, i) => {
    if (i === 0 && /^([A-Za-z]:)?[\\/]/.test(p)) absolute = true;
    for (const seg of p.split(/[\\/]+/)) {
      if (seg === "" || seg === ".") continue;
      if (seg === ".." && out.length && out[out.length - 1] !== "..") out.pop();
      else out.push(seg);
    }
  });
  const j = out.join("/");
  return absolute && !/^[A-Za-z]:/.test(j) ? "/" + j : j || ".";
};
const editDistance = (a, b) => {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
};
const pathDir = p => { const i = Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\")); return i < 0 ? "." : i === 0 ? "/" : p.slice(0, i); };
class Scope {
  constructor(parent, frame) { this.vars = new Map(); this.parent = parent; this.frame = frame || (parent && parent.frame) || null; }
  lookup(name) { for (let s = this; s; s = s.parent) if (s.vars.has(name)) return s; return null; }
  get(name) { const s = this.lookup(name); return s ? s.vars.get(name) : undefined; }
  def(name, v) { this.vars.set(name, v); }
}

/* =========================================================================================
 * interpreter
 * ========================================================================================= */
class Interp {
  // Built-in names (Flywheel docs/language.md#built-in-names): facts about the program and the
  // implementation running it, found after every declaration so a program's own name wins.
  // undefined when `e` is not one.
  builtinName(e) {
    const name = e.name;
    if (!/^__\w+__$/.test(name)) return undefined;
    const node = typeof process !== "undefined" && process.versions && process.versions.node && typeof require === "function";
    const file = () => {
      const f = this.opts.file || this.mainName || "main.fw";
      if (!node || f.startsWith("<") || f.includes("://")) return f;
      const path = require("path");
      let full = path.resolve(f);
      try { full = require("fs").realpathSync(full); } catch (err) { /* a file that is gone keeps its path */ }
      return full;
    };
    switch (name) {
      case "__file__": return file();
      case "__dir__": {
        const f = file();
        if (!node) return "";
        if (f.startsWith("<") || f.includes("://")) return process.cwd();
        return require("path").dirname(f);
      }
      case "__line__": return BigInt(e.line || this.line || 0);
      case "__args__": return this.argv.slice();
      case "__version__": return VERSION_NUMBER;
      case "__flywheel__": return LANGUAGE_VERSION;
      case "__impl__": return "js";
      case "__os__":
        if (!node) return "browser";
        return { win32: "windows", darwin: "macos", linux: "linux" }[process.platform] || process.platform;
      case "__arch__":
        if (!node) return "unknown";
        return { x64: "x86_64", arm64: "arm64", ia32: "x86", arm: "arm", riscv64: "riscv64" }[process.arch] || process.arch;
    }
    return undefined;
  }
  constructor(opts) {
    this.opts = opts;
    this.argv = (opts.args || []).slice();
    this.out = opts.print || (s => console.log(s));
    this.errOut = opts.error || (s => console.error(s));
    this.global = new Scope(null, null);
    this.finalizable = new Set();
    this.curCls = null;
    this.components = new Map();
    this.routes = [];
    this.windows = [];
    this.line = 0;
    this.at = null;        // the expression or statement being evaluated (with a source range)
    this.stack = [];       // calls in progress: { name, call } with the node that made each call
    this.color = !!opts.color;
    this.steps = 0;
    this.maxSteps = opts.maxSteps || 0;
    this.rng = mulberry32((Math.random() * 2 ** 32) >>> 0);
    this.readFile = opts.readFile || (nodeFs ? p => { try { return nodeFs.readFileSync(p, "utf8"); } catch (e) { return null; } } : null);
    this.isDirectory = opts.isDirectory || (nodeFs ? p => { try { return nodeFs.statSync(p).isDirectory(); } catch (e) { return false; } } : () => false);
    this.listDirectory = opts.listDirectory || (nodeFs ? p => { try { return nodeFs.readdirSync(p); } catch (e) { return []; } } : () => []);
    this.fileModules = new Map();   // path -> Module, or null while it loads (a cycle)
    this.currentFile = null;        // the module file being loaded
    this.installBuiltins();
  }

  /* ---------------- running */
  run(src, name, repl) {
    let prog;
    try { prog = parse(src, name); }
    catch (e) {
      if (e instanceof CompileError) { this.report(compileReport(e, name || "main.fw", src)); return { status: 1, compileError: e }; }
      throw e;
    }
    return this.exec(prog, repl);
  }
  exec(prog, repl) {
    activeInterp = this;
    this.stack = [];
    try {
      this.indexFunctions(prog);
      this.regs = null;
      this.hoist(prog, this.global);
      for (const st of prog) {
        if (repl && st.k === "Expr" && !(st.e.k === "Call" && st.e.callee.k === "Ident" && st.e.callee.name === "print")) {
          this.line = st.line;
          const v = this.evalExprStmt(st.e, this.global);
          if (v !== null && v !== undefined) this.out(this.show(v, false));
          continue;
        }
        this.execStmt(st, this.global);
        if (this.settle && this.settle.length) this.settleNow();
      }
      this.finalizeAll();
      return { status: 0, value: null };
    } catch (e) {
      if (e instanceof ReturnSig) {
        try { this.finalizeAll(); } catch (f) { if (!(f instanceof FwThrow)) throw f; }
        const v = e.v;
        if (v instanceof FwElement) return { status: 0, value: v };
        if (typeof v === "bigint") return { status: Number(v), value: null };
        return { status: 0, value: v };
      }
      if (e instanceof FwThrow) { this.report(this.runtimeReport(e)); return { status: 1, error: e.value }; }
      if (e instanceof CompileError) { this.report(compileReport(e, this.mainName || "main.fw", this.mainSource)); return { status: 1, compileError: e }; }
      if (e instanceof ExitSig) return { status: e.code, value: null };
      if (e instanceof RangeError && /call stack/i.test(e.message)) { this.errOut("Flywheel runtime error: stack overflow" + docsLine("stack-overflow")); return { status: 1 }; }
      if (e instanceof StepLimit) { this.errOut("Flywheel runtime error: time limit exceeded (flywheel.js stops programs that run too long)" + docsLine("time-limit")); return { status: 1 }; }
      this.errOut(`flywheel.js internal error: ${e && e.message || e}${this.line ? ` (line ${this.line})` : ""}`);
      if (typeof console !== "undefined") console.error(e);
      return { status: 1 };
    }
  }
  // Diagnostics go to opts.diagnostic as plain objects (see formatDiagnostic) when it is given,
  // else to opts.error as text.
  report(r) {
    if (this.opts && this.opts.diagnostic) this.opts.diagnostic(r);
    else this.errOut(formatDiagnostic(r, { color: this.color }));
  }
  // The traceback of a value being thrown, innermost first. Rethrowing the value keeps the
  // traceback of the place it was first thrown.
  traceFor(value) {
    if (value !== null && typeof value === "object" && value === this.tracedValue) return this.tracedTrace;
    const frames = [];
    let at = this.at, omitted = 0, omittedAt = 0;
    const n = this.stack.length + 1;
    for (let i = this.stack.length; i >= 0; i--) {
      const depth = this.stack.length - i, name = i > 0 ? this.stack[i - 1].name : "<module>";
      if (n > TRACE_FRAMES && depth >= TRACE_FRAMES - 16 && i >= 16) { if (!omitted) omittedAt = frames.length; omitted++; }
      else frames.push({ name, at });
      if (i > 0) at = this.stack[i - 1].call;
    }
    const trace = { frames, omitted, omittedAt };
    this.tracedValue = value; this.tracedTrace = trace;
    return trace;
  }
  runtimeReport(e) {
    const v = e.value;
    let type = "", message = this.describeError(v), bare = false, docs = "";
    if (v instanceof FwError && v.type !== "Error") { type = v.type; message = v.message; }
    else if (v instanceof Instance) {
      // the `message` of an error type (`throw BadInput` without one shows only the type) and its `docs`
      const text = v.f.get("message"), link = v.f.get("docs");
      type = v.cls.name;
      message = typeof text === "string" ? text : this.show(v, false);
      bare = message === "";
      if (typeof link === "string") docs = link;
    }
    docs = docs || docsFor(type || "Error", message);
    const t = e.trace || { frames: [], omitted: 0, omittedAt: 0 };
    return { kind: "runtime", type, message, bare, docs, frames: t.frames.map(f => frameOf(f.at, f.name)), omitted: t.omitted, omittedAt: t.omittedAt };
  }
  describeError(v) {
    if (v instanceof FwError) return v.type === "Error" ? v.message : `${v.type}: ${v.message}`;
    if (v instanceof Instance) {
      const text = v.f.get("message");
      return `${v.cls.name}: ${typeof text === "string" ? text || "exception" : this.show(v, false)}`;
    }
    return this.show(v, false);
  }
  // Call a Flywheel function from the host (event handlers); returns an error string or null.
  callFromHost(fn, args) {
    const savedActive = activeInterp, savedStack = this.stack;
    activeInterp = this; this.stack = [];
    try { this.call(fn, args); return null; }
    catch (e) {
      if (e instanceof FwThrow) {
        const r = this.runtimeReport(e);
        if (this.opts && this.opts.diagnostic) { this.opts.diagnostic(r); return null; }
        return formatDiagnostic(r);
      }
      if (e instanceof StepLimit) return "Flywheel runtime error: time limit exceeded" + docsLine("time-limit");
      if (e instanceof ExitSig) return null;
      if (e instanceof RangeError) return "Flywheel runtime error: stack overflow" + docsLine("stack-overflow");
      return `flywheel.js internal error: ${e && e.message || e}`;
    } finally { activeInterp = savedActive; this.stack = savedStack; }
  }

  /* ---------------- declarations */
  hoist(stmts, scope) {
    // `extend` must not take a name the file declares itself, wherever it declares it
    if (stmts.some(st => st.k === "Extend"))
      scope.declared = new Set(stmts.flatMap(st => st.k === "Destructure" ? st.names : [st.name, st.k === "Var" ? st.alias : null]).filter(Boolean));
    for (const st of stmts) {
      switch (st.k) {
        case "Func": scope.def(st.name, new FwFunc(st.name, st.params, st.body, scope)); break;
        case "Interface": { const c = new FwClass(st.name); c.isInterface = true; c.sigs = st.sigs; scope.def(st.name, c); break; }
        case "Class": { const c = new FwClass(st.name); c.decl = st; c.isStruct = !!st.isStruct; scope.def(st.name, c); break; }
        case "Enum": scope.def(st.name, this.makeEnum(st, scope)); break;
        case "Component": this.components.set(st.name, new Component(st.name, st.node, scope, st.isVoid)); break;
        case "Import": this.doImport(st, scope); break;
      }
    }
    const unitDecls = stmts.filter(st => st.k === "UnitNs" || st.k === "UnitDecl" || st.k === "UnitConv");
    if (unitDecls.length) this.declareUnits(unitDecls, null, true);
    for (const st of stmts) {
      if (st.k === "Interface") { const c = scope.get(st.name); c.ifaces = st.bases.map(b => this.typeRef(b, scope)).filter(Boolean); }
      if (st.k === "Class") this.buildClass(scope.get(st.name), st, scope);
    }
    // check each class's layout and method order up front, as the compiler does
    for (const st of stmts) if (st.k === "Class") { const c = scope.get(st.name); mro(c); this.allFields(c); }
  }
  // The public fields, methods, and static members of an extended class and its bases become
  // names of the extending file.
  extend(st, scope) {
    const mod = scope.get(st.alias);
    if (!(mod instanceof Module)) fail("TypeError", "extend needs a class of a Flywheel module");
    const cls = mod.members.get(st.className);
    if (!(cls instanceof FwClass) || cls.isInterface || cls.isStruct || (cls.decl && cls.decl.tparams && cls.decl.tparams.length))
      fail("TypeError", `extend needs a class, and '${st.className}' is not a class that can be constructed without type arguments`);
    const object = this.construct(cls, []);
    this.line = st.line;
    this.at = st;
    const added = new Set();
    const open = mods => !(mods && (mods.has("private") || mods.has("protected")));
    const bind = (name, owner) => {
      if (added.has(name)) return;       // overridden in a subclass
      added.add(name);
      if (scope.vars.has(name) || (scope.declared && scope.declared.has(name))) fail("TypeError", `extend ${st.className} collides with '${name}', which this file already has`);
      scope.def(name, new Forward(owner, name));
      (scope.extended = scope.extended || new Set()).add(name);
    };
    for (const c of mro(cls)) {
      const d = c.decl;
      if (!d) continue;
      for (const f of d.fields) if (open(f.mods)) bind(f.name, object);
      for (const m of d.methods) if (open(m.mods) && !/^(init$|\$|operator\b)/.test(m.name)) bind(m.name, object);
      for (const f of (d.statics || []).concat(d.staticMethods || [])) if (open(f.mods)) bind(f.name, c);
    }
  }
  forwarded(v) { return v instanceof Forward ? this.member(v.owner, v.name) : v; }
  // `self` is `this` inside a method, unless something is named `self`.
  isSelf(e, scope) { return e.k === "Ident" && e.name === "self" && !scope.lookup("self") && !!(scope.frame && scope.frame.self); }
  typeRef(name, scope) {
    const v = name.split(".").reduce((acc, part, i) => i === 0 ? (scope.lookup(part) ? scope.get(part) : this.preludeName(part)) : acc && this.member(acc, part), null);
    return v;
  }
  // The built-in vector2/3/4 and slice types (stdlib/fw/_prelude.fw), loaded when first used.
  // A program's own names hide them.
  preludeName(name) {
    if (!/^(vector[234]|slice|__\w+)$/.test(name)) return undefined;
    if (!this.modules._prelude) this.loadLibrary("_prelude");
    return this.modules._prelude.members.get(name);
  }
  buildClass(c, st, scope) {
    for (const name of st.bases || []) {
      const b = this.typeRef(name, scope);
      if (!(b instanceof FwClass) || b.isInterface) throw new CompileError(`unknown base class '${name}'`, st.line, 1);
      if (c.bases.includes(b)) throw new CompileError(`duplicate base class '${name}'`, st.line, 1);
      c.bases.push(b);
    }
    c.base = c.bases[0] || null;
    c.ifaces = st.ifaces.map(n => { const i = this.typeRef(n, scope); if (!(i instanceof FwClass)) throw new CompileError(`unknown interface '${n}'`, st.line, 1); return i; });
    c.ownFields = st.fields;
    c.scope = scope;
    for (const m of st.methods) c.methods.set(m.name, new FwFunc(m.name, m.params, m.body, scope, { cls: c, method: true }));
    const accessOf = mods => mods && mods.has("private") ? "private" : mods && mods.has("protected") ? "protected" : null;
    for (const x of [...st.fields, ...st.methods]) if (accessOf(x.mods)) c.access.set(x.name, accessOf(x.mods));
    for (const m of st.staticMethods || []) {
      c.statics.set(m.name, new FwFunc(m.name, m.params, m.body, scope, { cls: c }));
      if (accessOf(m.mods)) c.staticAccess.set(m.name, accessOf(m.mods));
    }
    for (const f of st.statics || []) {
      if (accessOf(f.mods)) c.staticAccess.set(f.name, accessOf(f.mods));
      if (f.isConst) (c.constStatics = c.constStatics || new Set()).add(f.name);
    }
  }
  // Base fields first, in base order; a field inherited along two paths appears once.
  allFields(c) {
    if (c._all) return c._all;
    const fs = [], owners = new Map();
    for (const b of c.bases) for (const f of this.allFields(b)) {
      const owner = b._owners.get(f.name);
      if (owners.has(f.name)) {
        if (owners.get(f.name) !== owner) fail("TypeError", `base classes of ${c.name} both declare a field '${f.name}'`);
        continue;
      }
      owners.set(f.name, owner); fs.push(f);
    }
    for (const f of c.ownFields || []) {
      if (owners.has(f.name)) fail("TypeError", `field '${f.name}' is already declared by base class '${owners.get(f.name).name}'`);
      owners.set(f.name, c); fs.push(f);
    }
    c._owners = owners;
    return (c._all = fs);
  }
  // The class declaring a member (field or method) of instances of `cls`.
  declaring(cls, name) {
    this.allFields(cls);
    if (cls._owners.has(name)) return cls._owners.get(name);
    for (const c of mro(cls)) if (c.methods.has(name)) return c;
    return null;
  }
  // Private members are visible in their own class; protected ones also in subclasses.
  checkAccess(cls, name, kind) {
    const owner = this.declaring(cls, name);
    const access = owner && owner.access.get(name);
    if (access) this.checkVisible(owner, name, access, kind);
  }
  checkVisible(owner, name, access, kind) {
    const ctx = this.curCls;
    if (ctx === owner || (access === "protected" && ctx && isSubclass(ctx, owner))) return;
    fail("TypeError", access === "protected" ? `${kind} '${name}' is protected: visible only in ${owner.name} and its subclasses`
      : `${kind} '${name}' is private to class ${owner.name}`);
  }
  staticHolder(cls, name) { for (const c of mro(cls)) if (c.statics.has(name)) return c; return null; }
  makeEnum(st, scope) {
    const en = new FwEnum(st.name);
    st.members.forEach((m, i) => {
      const mem = new EnumMember(en, m.name, i, m.fields);
      if (!m.fields) mem.value = new EnumVal(en, mem, null);
      en.members.push(mem); en.byName.set(m.name, mem);
    });
    en.scope = scope;
    en.hasData = st.members.some(m => m.fields);
    return en;
  }
  doImport(st, scope) {
    if (st.native) throw new FwThrow(new FwError("NativeError", `native imports (import ${st.native === "cxx" ? "c++" : st.native}) are not available in flywheel.js; install Flywheel to ${st.native === "js" ? "build programs with JavaScript modules (flywheel --web)" : st.native === "java" ? "use Java classes (flywheel --jar)" : `compile ${NATIVE_LANGUAGES[st.native]} code`}`));
    const relative = /^[.@]/.test(st.path) && !st.file;
    const file = this.findModuleFile(st);
    if (file) {
      const mod = this.loadFileModule(file);
      if (st.wildcard) { for (const [k, v] of mod.members) scope.def(k, v); return; }
      const name = st.alias || (st.file ? st.path.split(/[\\/]/).pop().replace(/\.(fw|fly)$/, "") : st.path.split(/[.@]/).pop());
      scope.def(name, mod);
      return;
    }
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(st.path)) throw new FwThrow(new FwError("RuntimeError", `importing URLs ('${st.path}') is not available in flywheel.js; install Flywheel to use them`));
    if (st.file || relative) {
      if (!this.readFile || !this.mainFile()) throw new FwThrow(new FwError("RuntimeError", `importing files ('${st.path}') needs files: run flywheel.js in Node, or pass the readFile option`));
      throw new FwThrow(new FwError("RuntimeError", this.missingModule(st)));
    }
    const root = st.path.split(".")[0];
    if (UNIT_LIBRARIES[root] && !st.wildcard) this.loadUnitLibrary(root, st.alias || root, true);
    if (root === "metric" || root === "imperial") { scope.def(st.alias || root, new Module(root, new Map())); return; }
    if (FW_LIBRARIES[root] && !this.modules[root]) this.loadLibrary(root);
    // random.generator is Flywheel code (stdlib/fw/random.fw), beside the native functions
    if (root === "random" && this.modules.random && !this.modules.random.members.has("generator")) {
      const saved = this.modules.random;
      delete this.modules.random;
      this.loadLibrary("random");
      for (const k of ["generator", "Generator"]) saved.members.set(k, this.modules.random.members.get(k));
      this.modules.random = saved;
    }
    const mod = this.modules[root];
    if (!mod) {
      const native = ["net", "thread", "sqlite", "compress", "crypto", "gc", "toml", "yaml", "csv", "url", "log", "args", "bigint", "decimal"];
      if (native.includes(root)) throw new FwThrow(new FwError("RuntimeError", `module '${root}' is not available in flywheel.js; install Flywheel to use it`));
      const hint = this.readFile && this.mainFile() ? (/; did you mean .*$/.exec(this.missingModule(st)) || [""])[0] : "";
      throw new FwThrow(new FwError("RuntimeError", `module '${st.path}' not found (searched ${this.readFile && this.mainFile() ? "local .fw and .fly files, " : ""}library and built-in modules; flywheel.js cannot load installed packages from .flywheel-modules: install Flywheel and Pulley to use them)${hint}`));
    }
    if (st.wildcard && (root === "html" || root === "svg")) { scope.def(root, mod); return; }    // tag sets
    if (st.wildcard) { for (const [k, v] of mod.members) scope.def(k, v); return; }
    scope.def(st.alias || root, mod);
  }

  // The main file, absolute when it was named (opts.file).
  mainFile() { return this.opts.file && /[\\/]/.test(this.opts.file) ? this.opts.file : null; }
  // `import @name`: the nearest directory at or above the main file with a pulley.toml, or the
  // main file's directory.
  projectRoot() {
    const start = pathDir(this.mainFile());
    for (let d = start; ; d = pathDir(d)) {
      if (this.readFile(pathJoin(d, "pulley.toml")) !== null) return d;
      if (pathDir(d) === d) return start;
    }
  }
  // A module in `dir`: rel.fw or rel.fly, or a directory module rel/ holding rel.fw, main.fw, or
  // lib.fw (or the `main` of its pulley.toml).
  moduleIn(dir, rel, directories) {
    for (const ext of [".fw", ".fly"]) { const p = pathJoin(dir, rel + ext); if (this.readFile(p) !== null) return p; }
    const folder = pathJoin(dir, rel);
    if (!directories || !this.isDirectory(folder)) return null;
    const toml = this.readFile(pathJoin(folder, "pulley.toml"));
    const main = toml && /^\s*main\s*=\s*["']([^"']+)["']/m.exec(toml);
    for (const name of [main && main[1], folder.split("/").pop() + ".fw", "main.fw", "lib.fw"])
      if (name && this.readFile(pathJoin(folder, name)) !== null) return pathJoin(folder, name);
    return null;
  }
  // [directory, rest] of a relative name: `.x` (the importing file's directory), `..x.y` (one up
  // per extra dot), `@x.y` (the project root).
  relativeBase(name) {
    if (name[0] === "@") return [this.projectRoot(), name.slice(1)];
    let dots = 0; while (name[dots] === ".") dots++;
    let base = pathDir(this.currentFile || this.mainFile());
    for (let i = 1; i < dots; i++) base = pathDir(base);
    return [base, name.slice(dots)];
  }
  // The file an import names, or null for library and built-in modules.
  findModuleFile(st) {
    const from = this.currentFile || this.mainFile();
    if (!this.readFile || !from || /^[a-z][a-z0-9+.-]*:\/\//i.test(st.path)) return null;
    if (st.file) {
      let spec = st.path;
      const dirs = spec.startsWith("@/") ? [this.projectRoot()] : /^([A-Za-z]:)?[\\/]/.test(spec) ? [""] : [pathDir(from), pathDir(this.mainFile())];
      if (spec.startsWith("@/")) spec = spec.slice(2);
      for (const d of dirs) for (const ext of /\.(fw|fly)$/.test(spec) ? [""] : [".fw", ".fly"]) {
        const p = d ? pathJoin(d, spec + ext) : spec + ext;
        if (this.readFile(p) !== null) return p;
      }
      return null;
    }
    if (/^[.@]/.test(st.path)) {
      const [base, rest] = this.relativeBase(st.path);
      return this.moduleIn(base, rest.replace(/\./g, "/"), true);
    }
    // local modules first, as in the compiler; a directory never takes a library module's name
    const root = st.path.split(".")[0], rel = st.path.replace(/\./g, "/");
    const library = !!(FW_LIBRARIES[root] || UNIT_LIBRARIES[root] || this.modules[root] || root === "metric" || root === "imperial");
    for (const d of new Set([pathDir(from), pathDir(this.mainFile())])) {
      const found = this.moduleIn(d, rel, !library);
      if (found && found !== from) return found;
    }
    return null;
  }
  // "module '.x' not found (...)", with a close spelling when there is one.
  missingModule(st) {
    let base, rest = st.path;
    if (/^[.@]/.test(st.path) && !st.file) [base, rest] = this.relativeBase(st.path);
    else base = pathDir(this.currentFile || this.mainFile());
    const parts = rest.split(st.file ? /[\\/]/ : "."), last = parts.pop(), folder = pathJoin(base, parts.join("/"));
    let best = null, bestDistance = Math.floor(last.length / 3) + 3;
    for (const entry of this.listDirectory(folder)) {
      if (entry[0] === ".") continue;
      const stem = entry.replace(/\.(fw|fly)$/, "");
      if (stem === last || (stem === entry && !this.isDirectory(pathJoin(folder, entry)))) continue;
      const d = editDistance(stem, last);
      if (d < bestDistance) { bestDistance = d; best = stem; }
    }
    const where = st.file ? "" : ` (looked for ${pathJoin(base, rest.replace(/\./g, "/"))}.fw, .fly, and a ${last}/ directory module)`;
    return `module '${st.path}' not found${where}` + (best ? `; did you mean '${st.path.slice(0, st.path.length - last.length)}${best}'?` : "");
  }
  // A module file: run once in its own scope; its public declarations are the module's members.
  loadFileModule(file) {
    if (this.fileModules.has(file)) {
      const m = this.fileModules.get(file);
      if (!m) fail("RuntimeError", `import cycle: ${file} imports itself through ${this.currentFile}`);
      return m;
    }
    this.fileModules.set(file, null);
    const prog = parse(this.readFile(file), file);
    const scope = new Scope(this.global, null);
    const before = new Set(this.components.keys()), saved = this.currentFile, savedLine = this.line;
    const name = file.split("/").pop().replace(/\.(fw|fly)$/, "");
    this.currentFile = file;
    try {
      this.hoist(prog, scope);
      for (const [k, c] of [...this.components]) if (!before.has(k)) this.components.set(name + "." + k, c);
      for (const st of prog) if (st.k !== "Component") this.execStmt(st, scope);
    } finally { this.currentFile = saved; this.line = savedLine; }
    const hidden = new Set(prog.filter(st => st.private).map(st => st.name));
    for (const n of scope.extended || []) hidden.add(n);
    const mod = new Module(name, new LiveMembers(scope.vars, hidden));
    this.fileModules.set(file, mod);
    return mod;
  }

  /* ---------------- statements */
  tick() { if (this.maxSteps && ++this.steps > this.maxSteps) throw new StepLimit(); }
  execBlock(stmts, scope) {
    const s = new Scope(scope);
    let defers = null;
    const prevRegs = this.regs;
    this.regs = 0;       // the `when`s and `computed`s registered in this block, made on demand
    try {
      for (const st of stmts) {
        if (st.k === "Defer") { (defers = defers || []).push(st.body); continue; }
        this.execStmt(st, s);
        if (this.settle && this.settle.length) this.settleNow();
      }
    } finally {
      try {
        if (defers) this.isolated(() => { for (let i = defers.length - 1; i >= 0; i--) this.execBlock(defers[i], s); });
      } finally {
        const regs = this.regs;
        this.regs = prevRegs;
        if (regs) this.unregister(regs);
      }
    }
  }
  execStmt(st, scope) {
    this.line = st.line || this.line;
    if (st.s0 !== undefined) this.at = st;
    this.tick();
    switch (st.k) {
      case "Class": {
        // static fields are initialized where the class is declared
        const c = scope.get(st.name);
        for (const f of st.statics || []) {
          let v = this.evalWithType(f.def, scope, f.type);
          if (f.type) v = this.coerce(v, f.type, scope);
          const prev = this.curCls; this.curCls = c;
          try { this.setMember(c, f.name, v, true); } finally { this.curCls = prev; }
        }
        return;
      }
      case "Extend": this.extend(st, scope); return;
      case "Nop": case "Func": case "Interface": case "Enum": case "Component": case "Import":
      case "UnitNs": case "UnitDecl": case "UnitConv": return;
      case "Expr": this.evalExprStmt(st.e, scope); return;
      case "Var": {
        let v;
        if (st.value) { const prev = this.expectType; this.expectType = st.type; try { v = this.evalWithType(st.value, scope, st.type); } finally { this.expectType = prev; } }
        else v = this.defaultFor(st.type);
        if (st.type) v = this.coerce(v, st.type, scope);
        scope.def(st.name, v);
        if (st.alias) scope.def(st.alias, new NegAlias(st.name));
        if (st.isConst) (scope.consts = scope.consts || new Set()).add(st.name);
        if (st.computed) this.computed(st, scope);
        return;
      }
      case "When": this.when(st, scope); return;
      case "Destructure": {
        const v = this.eval(st.value, scope);
        const items = seqItems(v);
        if (!items) fail("ValueError", "cannot destructure " + this.typeName(v));
        if (items.length !== st.names.length) fail("ValueError", `expected ${st.names.length} values, got ${items.length}`);
        st.names.forEach((n, i) => { if (n !== "_") scope.def(n, items[i]); });
        return;
      }
      case "Assign": this.assign(st, scope); return;
      case "If": {
        for (const b of st.branches) if (this.cond(b.cond, scope)) { this.execBlock(b.body, scope); return; }
        if (st.otherwise) this.execBlock(st.otherwise, scope);
        return;
      }
      case "While":
        while (this.cond(st.cond, scope)) {
          try { this.execBlock(st.body, scope); }
          catch (e) { if (e === BREAK) break; if (e === CONTINUE) continue; throw e; }
        }
        return;
      case "For": this.execFor(st, scope); return;
      case "Match": this.execMatch(st, scope); return;
      case "Try": this.execTry(st, scope); return;
      case "Return": throw new ReturnSig(st.value ? this.eval(st.value, scope) : null);
      case "Break": throw BREAK;
      case "Continue": throw CONTINUE;
      case "Throw": {
        let v = this.eval(st.value, scope);
        if (st.with) {
          const msg = this.eval(st.with, scope);
          if (typeof msg !== "string") fail("CastError", "throw ... with expects a string message");
          if (typeof v === "string") throw new FwThrow(new FwError(v, msg));
          if (v instanceof Native && ERROR_TYPES.includes(v.name) && v.name !== "Error") throw new FwThrow(new FwError(v.name, msg));
          if (v instanceof FwClass) v = this.construct(v, []);
          if (!(v instanceof Instance)) fail("CastError", "throw ... with expects an error type or a string name, then a string message: throw BadInput with \"message\"");
          v.f.set("message", msg);
          throw new FwThrow(v);
        }
        if (v === null) fail("RuntimeError", "cannot throw null");
        throw new FwThrow(v);
      }
      case "Assert": {
        const c = this.eval(st.cond, scope);
        if (typeof c !== "boolean") fail("CastError", `condition must be bool, got ${this.typeName(c)}`);
        if (!c) fail("AssertionError", st.msg ? this.show(this.eval(st.msg, scope), false) : "assertion failed");
        return;
      }
      case "Defer": this.execBlock(st.body, scope); return;
    }
    throw new Error("unknown statement " + st.k);
  }
  evalExprStmt(e, scope) {
    // bare function names and member callables invoke zero-argument functions
    if (e.k === "Ident" || e.k === "Member" || e.k === "InstField") {
      const v = this.eval(e, scope);
      if (v instanceof FwFunc || v instanceof Bound || v instanceof Native) return this.call(v, []);
      if (v instanceof FwClass) fail("RuntimeError", `class reference '${v.name}' on its own does nothing`);
      return v;
    }
    return this.eval(e, scope);
  }
  cond(e, scope) {
    const v = this.eval(e, scope);
    if (typeof v !== "boolean") fail("CastError", `condition must be bool, got ${this.typeName(v)}`);
    return v;
  }
  execFor(st, scope) {
    const it = this.eval(st.iter, scope);
    const two = st.names.length === 2;
    const body = (a, b) => {
      const s = new Scope(scope);
      s.plain = true;    // loop variables are not watched by `when`
      s.def(st.names[0], a); if (two) s.def(st.names[1], b);
      try { this.execBlock(st.body, s); }
      catch (e) { if (e === CONTINUE) return true; if (e === BREAK) return false; throw e; }
      return true;
    };
    if (Array.isArray(it) || it instanceof Tuple) {
      const items = seqItems(it), n = items.length;
      for (let i = 0; i < n; i++) {
        if (i >= items.length) fail("IndexError", "index out of bounds");
        if (!(two ? body(BigInt(i), items[i]) : body(items[i]))) break;
      }
    } else if (typeof it === "string") {
      let i = 0;
      for (const ch of it) { const c = new FwChar(ch.codePointAt(0)); if (!(two ? body(BigInt(i), c) : body(c))) break; i++; }
    } else if (it instanceof FwMap) {
      for (const ent of [...it.m.values()]) if (!(two ? body(ent.k, ent.v) : body(ent.k))) break;
    } else if (it instanceof FwSet) {
      let i = 0;
      for (const v of it.items()) { if (!(two ? body(BigInt(i), v) : body(v))) break; i++; }
    } else if (it instanceof Instance) {
      let src = it;
      if (!findMethod(it.cls, "next") && findMethod(it.cls, "iterator")) src = this.callMethod(it, "iterator", []);
      if (!(src instanceof Instance) || !findMethod(src.cls, "next")) fail("RuntimeError", `${it.cls.name} is not iterable`);
      let i = 0;
      for (;;) { const v = this.callMethod(src, "next", []); if (v === null) break; if (!(two ? body(BigInt(i), v) : body(v))) break; i++; }
    } else if (it instanceof JsonVal && Array.isArray(it.v)) {
      for (const v of it.v) if (!body(new JsonVal(v))) break;
    } else fail("RuntimeError", `cannot iterate over ${this.typeName(it)}`);
  }
  execTry(st, scope) {
    try {
      try { this.execBlock(st.body, scope); }
      catch (e) {
        if (!(e instanceof FwThrow) && !(e instanceof RangeError && false)) throw e;
        const v = e.value;
        for (const c of st.catches) {
          if (this.catchMatches(c.type, v, scope)) {
            const s = new Scope(scope);
            s.plain = true;
            if (c.name) s.def(c.name, v);
            this.execBlock(c.body, s);
            return;
          }
        }
        throw e;
      }
    } finally {
      if (st.fin) this.execBlock(st.fin, scope);
    }
  }
  catchMatches(type, v, scope) {
    if (!type || type === "Error") return true;
    if (v instanceof FwError) return v.type === type;
    if (v instanceof Instance && v.cls.name === type) return true;
    const cls = scope.get(type);
    if (cls instanceof FwClass && v instanceof Instance) return isSubclass(v.cls, cls);
    return false;
  }
  execMatch(st, scope) {
    const v = this.eval(st.subject, scope);
    for (const c of st.cases) {
      for (const pat of c.pats) {
        const s = new Scope(scope);
        s.plain = true;
        if (this.matchPat(pat, v, s) && (!c.guard || this.cond(c.guard, s))) { this.execBlock(c.body, s); return; }
      }
    }
    if (st.otherwise) { this.execBlock(st.otherwise, scope); return; }
    fail("RuntimeError", `no case matched ${this.show(v, true)}`);
  }
  matchPat(p, v, s) {
    switch (p.p) {
      case "Skip": return true;
      case "Bind": s.def(p.name, v); return true;
      case "Value": return this.eq(v, this.eval(p.e, s));
      case "Range": {
        const lo = this.eval(p.lo, s), hi = this.eval(p.hi, s);
        const val = v instanceof FwChar ? BigInt(v.cp) : v;
        const l = lo instanceof FwChar ? BigInt(lo.cp) : lo, h = hi instanceof FwChar ? BigInt(hi.cp) : hi;
        if (!isNum(val)) return false;
        return val >= l && (p.incl ? val <= h : val < h);
      }
      case "Result": if (!(v instanceof ResultVal) || v.ok !== p.ok) return false; s.def(p.bind, v.v); return true;
      case "Type": {
        if (!this.isType(v, p.type, s)) return false;
        s.def(p.bind, v); return true;
      }
      case "Name": {
        // enum member (qualified or unqualified), class/interface type test, or a value
        if (p.e.k === "Ident" && v instanceof EnumVal) {
          const mem = v.en.byName.get(p.e.name);
          if (mem) return v.member === mem;
        }
        let target;
        try { target = this.eval(p.e, s); } catch (e) { throw e; }
        if (target instanceof EnumMember) return v instanceof EnumVal && v.member === target;
        if (target instanceof FwClass) return v instanceof Instance && isSubclass(v.cls, target);
        return this.eq(v, target);
      }
      case "Seq": {
        const items = seqItems(v);
        if (!items || items.length !== p.items.length) return false;
        return p.items.every((ip, i) => this.matchPat(ip, items[i], s));
      }
      case "Destructure": {
        const target = this.eval(p.callee, s);
        if (target instanceof EnumMember) {
          if (!(v instanceof EnumVal) || v.member !== target) return false;
          const vals = [...v.fields.values()];
          if (p.items.length !== vals.length) fail("RuntimeError", `${target.en.name}.${target.name} has ${vals.length} fields`);
          return p.items.every((ip, i) => this.matchPat(ip, vals[i], s));
        }
        fail("RuntimeError", "invalid pattern");
      }
    }
    return false;
  }

  /* ---------------- assignment */
  /* ---------------- reactive variables: `when`, `computed`
   * A variable's watchers live on its scope (scope.w, by name); a field's on the interpreter
   * (fieldWatch, by field name, whatever the object). `when` and `computed` find their
   * dependencies from the names and fields their expression reads, and from what the functions
   * and methods it calls read (top-level variables and fields), as the compiler does. */
  indexFunctions(prog) {
    const funcs = new Map(), methods = new Map();
    const add = (m, f) => { if (!m.has(f.name)) m.set(f.name, []); m.get(f.name).push(f); };
    for (const st of prog) {
      if (st.k === "Func") add(funcs, st);
      else if (st.k === "Class") for (const m of [...(st.methods || []), ...(st.staticMethods || [])]) if (m && m.name) add(methods, m);
    }
    this.fnIndex = { funcs, methods, reads: new Map() };
    this.fieldWatch = this.fieldWatch || new Map();
  }
  scanReads(n, r, locals) {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) { for (const x of n) this.scanReads(x, r, locals); return; }
    if (Object.getPrototypeOf(n) !== Object.prototype) return;     // runtime values cached on nodes
    const local = name => locals && locals.has(name);
    switch (n.k) {
      case "Ident": if (!local(n.name)) r.names.add(n.name); return;
      case "InstField": r.fields.add(n.name); return;
      case "Member": r.fields.add(n.name); this.scanReads(n.e, r, locals); return;
      case "Call": {
        const c = n.callee, idx = this.fnIndex;
        if (c.k === "Ident" && !local(c.name)) {
          if (idx.funcs.has(c.name)) for (const f of idx.funcs.get(c.name)) r.calls.add(f);
          else r.names.add(c.name);       // a function-valued variable
        } else if (c.k === "Member" || c.k === "InstField") {
          if (idx.methods.has(c.name)) for (const f of idx.methods.get(c.name)) r.calls.add(f);
          if (c.k === "Member") this.scanReads(c.e, r, locals);
        } else this.scanReads(c, r, locals);
        this.scanReads(n.args, r, locals);
        return;
      }
      case "Assign": {                     // the target is written: only its object and index are read
        const t = n.target;
        if (t.k === "Member") this.scanReads(t.e, r, locals);
        else if (t.k === "Index") { this.scanReads(t.e, r, locals); this.scanReads(t.index, r, locals); }
        this.scanReads(n.value, r, locals);
        return;
      }
      case "Func": case "Class": return;
    }
    for (const key in n) if (key !== "k" && key !== "line" && key !== "type" && key !== "ret") this.scanReads(n[key], r, locals);
  }
  declaredNames(n, out) {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) { for (const x of n) this.declaredNames(x, out); return; }
    if (Object.getPrototypeOf(n) !== Object.prototype) return;
    if (n.k === "Var") out.add(n.name);
    if ((n.k === "Destructure" || n.k === "For") && n.names) for (const x of n.names) out.add(x);
    if (n.k === "Lambda") for (const p of n.params || []) out.add(p.name);
    if (n.k === "Try") for (const c of n.catches || []) if (c.name) out.add(c.name);
    if (n.p === "Bind") out.add(n.name);
    if (n.p === "Result" && n.bind) out.add(n.bind);
    for (const key in n) if (key !== "k" && key !== "line" && key !== "type" && key !== "ret") this.declaredNames(n[key], out);
  }
  // Everything the called functions read, following their calls in turn.
  calledReads(calls) {
    const out = { names: new Set(), fields: new Set() }, seen = new Set(), work = [...calls];
    while (work.length) {
      const f = work.pop();
      if (seen.has(f)) continue;
      seen.add(f);
      let r = this.fnIndex.reads.get(f);
      if (!r) {
        const locals = new Set((f.params || []).map(p => p.name));
        this.declaredNames(f.body, locals);
        r = { names: new Set(), fields: new Set(), calls: new Set() };
        this.scanReads(f.body, r, locals);
        this.fnIndex.reads.set(f, r);
      }
      for (const x of r.names) out.names.add(x);
      for (const x of r.fields) out.fields.add(x);
      for (const g of r.calls) work.push(g);
    }
    return out;
  }
  // The watcher lists an expression depends on, in order of first use.
  dependencies(e, scope, what) {
    const r = { names: new Set(), fields: new Set(), calls: new Set() };
    this.scanReads(e, r, null);
    const lists = [];
    const add = l => { if (!lists.includes(l)) lists.push(l); };
    const watchable = (s, n) => {
      if (!s || s.plain || (s.consts && s.consts.has(n))) return false;
      if (s === this.global && this.fnIndex.funcs.has(n)) return false;
      const v = s.vars.get(n);
      return !(v instanceof Forward || v instanceof Module || v instanceof FwClass || v instanceof FwEnum || v instanceof Native);
    };
    const varList = (s, n) => {
      s.w = s.w || new Map();
      if (!s.w.has(n)) s.w.set(n, []);
      return s.w.get(n);
    };
    const fieldList = n => { if (!this.fieldWatch.has(n)) this.fieldWatch.set(n, []); return this.fieldWatch.get(n); };
    const target = (s, n) => { const v = s && s.vars.get(n); return v instanceof NegAlias ? v.target : n; };
    for (const n of r.names) { const s = scope.lookup(n), m = target(s, n); if (watchable(s, m)) add(varList(s, m)); }
    for (const f of r.fields) add(fieldList(f));
    const deep = this.calledReads(r.calls);
    for (const n of deep.names) { const s = this.global.vars.has(n) ? this.global : null, m = target(s, n); if (watchable(s, m)) add(varList(s, m)); }
    for (const f of deep.fields) add(fieldList(f));
    if (!lists.length) fail("RuntimeError", `${what} must read a variable or a field, such as \`alive\` in \`when alive do\`; parameters and loop variables are not watched`);
    return lists;
  }
  notifyVar(s, name) {
    const l = s.w && s.w.get(name);
    if (l && l.length) for (const f of l.slice()) f();
  }
  notifyField(name) {
    const l = this.fieldWatch && this.fieldWatch.get(name);
    if (l && l.length) for (const f of l.slice()) f();
  }
  // The scope of the variable an assignment into `xs[i]` or `p.x` changes, for its watchers.
  assignRoot(t, scope) {
    let e = t;
    while ((e.k === "Member" || e.k === "Index") && e.e) e = e.e;
    if (e.k !== "Ident") return null;
    const s = scope.lookup(e.name);
    if (!s) return null;
    if (s.computedNames && s.computedNames.has(e.name)) fail("TypeError", `cannot assign into computed value '${e.name}'; it follows its expression`);
    if (!s.w || !s.w.has(e.name)) return null;
    return { w: s.w, rootName: e.name };
  }
  // Runs `f` outside any deferred-when settling: watchers and bodies are like calls.
  isolated(f) {
    const prev = this.settle;
    this.settle = null;
    try { return f(); } finally { this.settle = prev; }
  }
  settleNow() { for (const f of this.settle.slice()) f(); }
  register(entry) {
    if (this.regs === null || this.regs === undefined) return;   // the top level watches for the whole program
    (this.regs = this.regs || []).push(entry);
  }
  unregister(regs) {
    for (const { deps, watcher, settle } of regs) {
      for (const l of deps) { const i = l.indexOf(watcher); if (i >= 0) l.splice(i, 1); }
      if (settle && this.settle) { const i = this.settle.indexOf(settle); if (i >= 0) this.settle.splice(i, 1); }
    }
  }
  // when cond do body else do otherwise end: body runs on each false -> true change of cond (and
  // at once when it is already true), otherwise on each true -> false change. A deferred when's
  // watchers only mark it pending; it is checked after each statement of the code that follows.
  when(st, scope) {
    const deps = this.dependencies(st.cond, scope, "a 'when' condition");
    let armed = true, pending = false;
    const check = () => this.isolated(() => {
      if (this.cond(st.cond, scope)) {
        if (armed) { armed = false; this.execBlock(st.body, scope); }
      } else if (!armed) {
        armed = true;
        if (st.otherwise) this.execBlock(st.otherwise, scope);
      }
    });
    const watcher = st.deferred ? () => { pending = true; } : check;
    for (const l of deps) l.push(watcher);
    check();
    let settle = null;
    if (st.deferred) {
      settle = () => { if (pending) { pending = false; check(); } };
      (this.settle = this.settle || []).push(settle);
    }
    this.register({ deps, watcher, settle });
  }
  // computed T name = expr: recomputed (and its own watchers run) when what expr reads changes.
  computed(st, scope) {
    const deps = this.dependencies(st.value, scope, "a computed value");
    (scope.computedNames = scope.computedNames || new Set()).add(st.name);
    const update = () => this.isolated(() => {
      let v = this.evalWithType(st.value, scope, st.type);
      if (st.type) v = this.coerce(v, st.type, scope);
      scope.vars.set(st.name, v);
      this.notifyVar(scope, st.name);
    });
    for (const l of deps) l.push(update);
    this.register({ deps, watcher: update, settle: null });
  }
  assign(st, scope) {
    const t = st.target;
    const compute = old => {
      const v = this.eval(st.value, scope);
      if (st.op === "=") return v;
      return this.binary(st.op.slice(0, -1), old, v);
    };
    switch (t.k) {
      case "Ident": {
        const s = scope.lookup(t.name);
        if (!s) fail("RuntimeError", `unknown variable '${t.name}'`);
        const forward = s.vars.get(t.name);
        if (forward instanceof Forward) {
          this.setMember(forward.owner, forward.name, st.op === "=" ? compute() : compute(this.forwarded(forward)));
          this.notifyField(forward.name);
          return;
        }
        if (s.computedNames && s.computedNames.has(t.name)) fail("TypeError", `cannot assign to computed value '${t.name}'; it follows its expression`);
        const old = s.vars.get(t.name);
        if (old instanceof NegAlias) {
          if (st.op !== "=") fail("TypeError", `'${t.name}' is a negated alias of '${old.target}'; assign it with =`);
          s.vars.set(old.target, !compute());
          if (s.w) this.notifyVar(s, old.target);
          return;
        }
        s.vars.set(t.name, st.op === "=" ? compute() : compute(old));
        if (s.w) this.notifyVar(s, t.name);
        return;
      }
      case "InstField": {
        const self = this.self(scope);
        if (self.cls.isStruct) fail("TypeError", `struct methods work on a copy of ${self.cls.name}; return a new value instead of assigning this.${t.name}`);
        if (!self.f.has(t.name) && !this.allFields(self.cls).some(f => f.name === t.name)) fail("RuntimeError", `${self.cls.name} has no field '${t.name}'`);
        this.checkAccess(self.cls, t.name, "field");
        self.f.set(t.name, st.op === "=" ? compute() : compute(self.f.get(t.name)));
        this.notifyField(t.name);
        return;
      }
      case "Member": {
        const root = this.assignRoot(t, scope);
        const obj = this.eval(t.e, scope);
        if (obj instanceof Instance && obj.cls.isStruct) {
          // a struct value never changes: a field write stores a changed copy where it came from
          if (!/^(Ident|Member|Index|InstField)$/.test(t.e.k)) fail("TypeError", "a field of a temporary struct cannot be assigned");
          if (!this.allFields(obj.cls).some(f => f.name === t.name)) fail("RuntimeError", `${obj.cls.name} has no field '${t.name}'`);
          const field = this.allFields(obj.cls).find(f => f.name === t.name);
          const copy = new Instance(obj.cls);
          copy.f = new Map(obj.f);
          copy.f.set(t.name, this.coerce(st.op === "=" ? compute() : compute(obj.f.get(t.name)), field.type));
          this.assign({ target: t.e, op: "=", value: { k: "$Val", v: copy } }, scope);
          return;
        }
        const old = st.op === "=" ? undefined : this.member(obj, t.name);
        this.setMember(obj, t.name, st.op === "=" ? compute() : compute(old));
        this.notifyField(t.name);
        if (root) this.notifyVar(root, root.rootName);
        return;
      }
      case "Index": {
        const root = this.assignRoot(t, scope);
        const obj = this.eval(t.e, scope), idx = this.eval(t.index, scope);
        const old = st.op === "=" ? undefined : this.index(obj, idx);
        this.setIndex(obj, idx, st.op === "=" ? compute() : compute(old));
        if (root) this.notifyVar(root, root.rootName);
        return;
      }
    }
  }
  setMember(obj, name, v, defining) {
    if (obj instanceof Instance) {
      if (!this.allFields(obj.cls).some(f => f.name === name)) fail("RuntimeError", `${obj.cls.name} has no field '${name}'`);
      this.checkAccess(obj.cls, name, "field");
      obj.f.set(name, v); return;
    }
    if (obj instanceof FwClass) {
      const holder = defining ? obj : this.staticHolder(obj, name);
      if (!holder || holder.statics.get(name) instanceof FwFunc) fail("TypeError", `${obj.name} has no static field '${name}'`);
      const access = holder.staticAccess.get(name);
      if (access && !defining) this.checkVisible(holder, name, access, "static member");
      if (!defining && holder.constStatics && holder.constStatics.has(name)) fail("TypeError", `static field '${name}' of ${holder.name} is constant`);
      holder.statics.set(name, v); return;
    }
    if (obj instanceof FwElement) {
      if (name === "text_content") { this.elSetText(obj, v); return; }
      if (name === "id" || name === "class_name") { obj.attrs.set(name === "id" ? "id" : "class", this.show(v, false)); return; }
    }
    fail("RuntimeError", `cannot assign to '${name}' on ${this.typeName(obj)}`);
  }
  setIndex(obj, idx, v) {
    if (Array.isArray(obj) || obj instanceof Tuple) {
      const items = seqItems(obj);
      if (obj.frozen) fail("ValueError", "cannot modify a frozen array");
      const i = this.idxNum(idx, items.length);
      items[i] = v; return;
    }
    if (obj instanceof FwMap) { obj.set(this, idx, v); return; }
    if (obj instanceof Instance) { const m = findMethod(obj.cls, "operator []="); if (m) { this.call(new Bound(m, obj), [idx, v]); return; } }
    fail("RuntimeError", `cannot index-assign ${this.typeName(obj)}`);
  }
  idxNum(idx, len) {
    if (typeof idx !== "bigint") fail("CastError", "index must be int");
    const i = Number(idx);
    if (i < 0 || i >= len) fail("IndexError", "index out of bounds");
    return i;
  }

  /* ---------------- expressions */
  self(scope) {
    const f = scope.frame;
    if (!f || !f.self) fail("RuntimeError", "'this' used outside a method");
    return f.self;
  }
  evalWithType(e, scope, type) {
    if (e.k === "EmptyBraces" && type) return type.name === "set" ? new FwSet() : new FwMap();
    if (e.k === "SetLit" && type && type.name === "map") fail("RuntimeError", "map literal needs key: value pairs");
    if (e.k === "List" && type && type.tuple) return new Tuple(e.items.map(i => this.eval(i, scope)));
    return this.eval(e, scope);
  }
  defaultFor(t) {
    if (!t) return null;
    if (t.opt) return null;
    if (t.arr) return [];
    switch (t.name) {
      case "int": case "i8": case "i16": case "i32": case "i64": case "u8": case "u16": case "u32": case "u64": return 0n;
      case "double": case "float": case "f32": case "f64": return 0;
      case "string": return "";
      case "bool": return false;
      case "char": return new FwChar(0);
      case "map": return new FwMap();
      case "set": return new FwSet();
      case "array": return [];
    }
    return null;
  }
  coerce(v, t, scope) {
    if (!t || v === null) return v;
    if (t.opt) return this.coerce(v, t.opt, scope);
    if (t.unit) {
      const ns = this.typeUnitSpace(t.unit), spelled = `${t.unit.real ? "float" : "int"}[${ns.name}]`;
      if (v instanceof Quantity) {
        if (v.ns !== ns) fail("CastError", `cannot convert ${this.typeName(v)} to ${spelled}: they are in different unit namespaces`);
        return t.unit.real && typeof v.amount === "bigint" ? new Quantity(v.ns, Number(v.amount), v.unit) : v;
      }
      if (isNum(v)) fail("CastError", `cannot use ${this.typeName(v)} as ${spelled}; give the number a unit, such as 5${ns.units[0]}`);
    }
    if (v instanceof Quantity && t.name && UNIT_NUMBERS.has(t.name))
      fail("CastError", `cannot convert ${this.typeName(v)} to ${t.name}; use .value for the number, or \`in\` to change its unit`);
    if ((t.name === "double" || t.name === "float") && typeof v === "bigint") return Number(v);
    if (t.arr && Array.isArray(v) && t.arr.name && (t.arr.name === "double" || t.arr.name === "float")) {
      for (let i = 0; i < v.length; i++) if (typeof v[i] === "bigint") v[i] = Number(v[i]);
    }
    if (t.tuple && Array.isArray(v)) return new Tuple(v.map((x, i) => this.coerce(x, t.tuple[i], scope)));
    if (t.name === "set" && v instanceof FwMap && v.size === 0) return new FwSet();
    return v;
  }
  // A node with a source range is the current location while it evaluates; when it throws, the
  // location stays where the error happened, for the traceback.
  eval(e, scope) {
    if (e.s0 === undefined) return this.evalNode(e, scope);
    const saved = this.at;
    this.at = e;
    const v = this.evalNode(e, scope);
    this.at = saved;
    return v;
  }
  evalNode(e, scope) {
    switch (e.k) {
      case "Lit": return e.v;
      case "Qty": this.line = e.line || this.line; return this.quantityLiteral(e.v, e.unit, null, e.text);
      case "Str": {
        let s = "";
        for (const p of e.parts) {
          if (typeof p === "string") s += p;
          else { const v = this.eval(p.e, scope); s += p.spec !== null ? applySpec(this, v, p.spec) : this.show(v, false); }
        }
        return s;
      }
      case "Ident": {
        const s = scope.lookup(e.name);
        if (s) { const v = s.vars.get(e.name); return v instanceof NegAlias ? !this.forwarded(s.vars.get(v.target)) : this.forwarded(v); }
        if (this.isSelf(e, scope)) return this.self(scope);
        if (this.builtins.has(e.name)) return this.builtins.get(e.name);
        const special = this.builtinName(e);
        if (special !== undefined) return special;
        const built = this.preludeName(e.name);
        if (built !== undefined) return built;
        this.line = e.line || this.line;
        fail("RuntimeError", `unknown name '${e.name}'`);
      }
      case "Paren": return this.eval(e.e, scope);
      case "Self": return this.self(scope);
      case "InstField": {
        const self = this.self(scope);
        this.checkAccess(self.cls, e.name, self.f.has(e.name) ? "field" : "method");
        if (self.f.has(e.name)) return self.f.get(e.name);
        const m = findMethod(self.cls, e.name);
        if (m) return new Bound(m, self);
        fail("RuntimeError", `${self.cls.name} has no member '${e.name}'`);
      }
      case "Attr": {
        const a = scope.frame && scope.frame.attrs;
        if (!a) fail("RuntimeError", "'attr' used outside a component");
        if (a.has(e.name)) return a.get(e.name);
        if (e.name === "style") return "";
        if (e.name === "inner") return new FwElement("");
        fail("RuntimeError", `component <${scope.frame.comp}> needs attribute '${e.name}'`);
      }
      case "Super": {
        // super.name: the next implementation along the linearization of the defining class;
        // super.Base.name picks the base; super.constructor(...) runs a base's constructor
        const f = scope.frame;
        if (!f || !f.cls || !f.cls.bases.length) fail("RuntimeError", "'super' used outside a subclass method");
        let target = f.cls.bases[0], m;
        if (e.base) {
          target = this.typeRef(e.base, scope);
          if (!(target instanceof FwClass) || target === f.cls || !mro(f.cls).includes(target)) fail("TypeError", `'${e.base}' is not a base class of ${f.cls.name}`);
        }
        if (e.name === "init" || e.base) m = findMethod(target, e.name);
        else {
          if (f.self && f.self.f.has(e.name)) return f.self.f.get(e.name);
          m = nextMethod(f.cls, f.cls, e.name);
        }
        if (!m) {
          if (e.name === "init") return new Native("super.constructor", args => { this.generatedInit(target, f.self, args); return null; });
          fail("RuntimeError", `no base class of ${f.cls.name} has a method '${e.name}'`);
        }
        return new Bound(m, f.self);
      }
      case "MatchExpr": {
        const v = this.eval(e.subject, scope);
        for (const c of e.cases)
          for (const pat of c.pats) {
            const s = new Scope(scope);
            s.plain = true;
            if (this.matchPat(pat, v, s) && (!c.guard || this.cond(c.guard, s))) return this.eval(c.value, s);
          }
        if (e.otherwise) return this.eval(e.otherwise.value, scope);
        fail("RuntimeError", `no case matched ${this.show(v, true)}`);
      }
      case "Ternary": {
        const c = this.eval(e.c, scope);
        if (typeof c !== "boolean") fail("TypeError", "the condition of 'x if condition else y' must be bool");
        return this.eval(c ? e.a : e.b, scope);
      }
      case "Spawn": {
        // no threads in flywheel.js: the call runs now; join() returns its result or rethrows
        const fn = this.eval(e.fn, scope);
        let result = null, error = null;
        try { result = this.call(fn, []); } catch (err) { if (err instanceof FwThrow) error = err; else throw err; }
        const task = new Instance(TASK);
        task.f.set("$result", result); task.f.set("$error", error);
        return task;
      }
      case "List": {
        const items = e.items.map(i => this.eval(i, scope));
        return this.homogeneous(items) ? items : new Tuple(items);
      }
      case "MapLit": {
        const m = new FwMap();
        for (const [k, v] of e.entries) m.set(this, this.eval(k, scope), this.eval(v, scope));
        return m;
      }
      case "SetLit": { const s = new FwSet(); for (const i of e.items) s.add(this, this.eval(i, scope)); return s; }
      case "EmptyBraces": return new FwMap();
      case "Unary": {
        const v = this.eval(e.e, scope);
        if (e.op === "+") return v;
        if (typeof v === "bigint") return ck(-v);
        if (typeof v === "number") return -v;
        if (v instanceof Quantity) return new Quantity(v.ns, typeof v.amount === "bigint" ? ck(-v.amount) : -v.amount, v.unit);
        if (v instanceof Instance) { const m = findMethod(v.cls, "operator -()"); if (m) return this.call(new Bound(m, v), []); }
        fail("RuntimeError", `cannot negate ${this.typeName(v)}`);
      }
      case "Not": {
        const v = this.eval(e.e, scope);
        if (typeof v !== "boolean") fail("CastError", "'not' needs a bool");
        return !v;
      }
      case "Logic": {
        const l = this.eval(e.l, scope);
        if (typeof l !== "boolean") fail("CastError", `'${e.op}' needs bools`);
        if (e.op === "and" ? !l : l) return l;
        const r = this.eval(e.r, scope);
        if (typeof r !== "boolean") fail("CastError", `'${e.op}' needs bools`);
        return r;
      }
      case "Bin": {
        if (e.op === "otherwise") { const l = this.eval(e.l, scope); return l !== null ? l : this.eval(e.r, scope); }
        if (e.op === "in") {           // `length in cm`: a quantity converted to another unit
          const l = this.eval(e.l, scope);
          this.line = e.line || this.line;
          if (l instanceof Quantity) {
            const target = this.unitTarget(e.r, scope, l);
            if (target !== null) return target.ns === l.ns ? this.unitConvert(l, target.j) : this.unitAcross(l, target.ns, target.j);
          }
          return this.binary("in", l, this.eval(e.r, scope));
        }
        const l = this.eval(e.l, scope), r = this.eval(e.r, scope);
        this.line = e.line || this.line;
        return this.binary(e.op, l, r);
      }
      case "Chain": {
        let left = this.eval(e.items[0], scope);
        for (let i = 0; i < e.ops.length; i++) {
          const right = this.eval(e.items[i + 1], scope);
          if (!this.binary(e.ops[i], left, right)) return false;
          left = right;
        }
        return true;
      }
      case "Is": return this.isType(this.eval(e.e, scope), e.type, scope);
      case "As": {
        const v = this.eval(e.e, scope);
        const t = e.type.opt || e.type;
        if (t.name && PRIM_TYPES.has(t.name)) return this.convert(t.name, v);
        if (this.isType(v, t, scope)) return v;
        if (e.type.opt) return null;
        fail("CastError", `cannot cast ${this.typeName(v)} to ${this.typeStr(e.type)}`);
      }
      case "Member": {
        if (e.e.k === "Qty") {          // 15time.s: a unit qualified by its namespace
          const ns = this.unitSpace(e.e.unit, null);
          if (ns && ns.index(e.name) >= 0) { this.line = e.line || this.line; return this.quantityLiteral(e.e.v, e.name, ns, e.e.text); }
        }
        const obj = this.eval(e.e, scope);
        this.line = e.line || this.line;
        return this.member(obj, e.name);
      }
      case "$Val": return e.v;
      case "Named": this.line = e.line || this.line; fail("TypeError", `named arguments (${e.name}=...) work in calls of functions, methods, and constructors`);
      case "Slice": {
        // xs[a:b:step] with parts left out: __slice_of(a, b, step, open_start, open_stop)
        const part = (x, d) => x ? this.eval(x, scope) : d;
        const args = [part(e.start, 0n), part(e.stop, 0n), part(e.step, 1n), !e.start, !e.stop];
        this.line = e.line || this.line;
        return this.call(this.preludeName("__slice_of"), args);
      }
      case "Index": {
        const obj = this.eval(e.e, scope);
        if (e.index.k === "Bin" && (e.index.op === ".." || e.index.op === "..<")) {
          const a = this.eval(e.index.l, scope), b = this.eval(e.index.r, scope);
          return this.slice(obj, Number(a), Number(b) + (e.index.op === ".." ? 1 : 0));
        }
        this.line = e.line || this.line;
        return this.index(obj, this.eval(e.index, scope));
      }
      case "Call": {
        this.line = e.line || this.line;
        if (e.args.some(a => a.k === "Named")) {
          // `f(1, step=2)`: the callee's parameter names place the named arguments
          const f = e.callee.k === "Member" ? this.member(this.eval(e.callee.e, scope), e.callee.name) : this.eval(e.callee, scope);
          const positional = [], named = [];
          for (const a of e.args) if (a.k === "Named") named.push([a.name, this.eval(a.e, scope)]); else positional.push(this.eval(a, scope));
          this.line = e.line || this.line;
          return this.call(f, this.bindNamed(f, positional, named));
        }
        if (e.callee.k === "Member") {
          const obj = this.eval(e.callee.e, scope);
          const args = e.args.map(a => this.eval(a, scope));
          return this.callMember(obj, e.callee.name, args);
        }
        const f = this.eval(e.callee, scope);
        const args = e.args.map(a => this.eval(a, scope));
        return this.call(f, args);
      }
      case "TypeApp": {
        const base = this.eval(e.e, scope);
        if (base instanceof Native && base.typed) return new Native(base.name, args => base.typed(e.args, args));
        return base;
      }
      case "Lambda": return new FwFunc("lambda", e.params, e.body, scope);
      case "JsonLit": return new JsonVal(JSON.parse(JSON.stringify(e.v)));
      case "Which": {
        const v = this.eval(e.e, scope);
        const items = seqItems(v) || (v instanceof FwSet ? v.items() : null);
        if (!items) fail("CastError", `'which' filters an array, tuple, or set, not ${this.typeName(v)}`);
        const f = new FwFunc("lambda", e.fn.params, e.fn.body, scope);
        return items.filter(x => {
          const r = this.call(f, [x]);
          if (typeof r !== "boolean") fail("CastError", `'which' condition must be bool, got ${this.typeName(r)}`);
          return r;
        });
      }
      case "Markup": return this.evalMarkup(e, scope);
    }
    throw new Error("cannot evaluate " + e.k);
  }
  homogeneous(items) {
    if (items.length < 2) return true;
    const k = v => typeof v === "bigint" ? "i" : typeof v === "number" ? "d" : typeof v === "string" ? "s" : typeof v === "boolean" ? "b" :
      v === null ? "n" : v instanceof FwChar ? "c" : Array.isArray(v) ? "a" : v instanceof Tuple ? "t" : v instanceof FwMap ? "m" : v instanceof FwSet ? "S" :
      v instanceof FwElement ? "el" : v instanceof EnumVal ? "e:" + v.en.name : v instanceof Instance ? "o" : v instanceof ResultVal ? "r" : "f";
    const first = k(items[0]);
    let nulls = 0;
    for (const v of items) { const kk = k(v); if (kk === "n") { nulls++; continue; } if (kk !== first && first !== "n") return false; }
    if (first === "n") { const nonNull = items.filter(v => v !== null).map(k); return new Set(nonNull).size <= 1; }
    return true;
  }

  /* ---------------- operators */
  binary(op, a, b) {
    if ((a instanceof Quantity || b instanceof Quantity) && /^([+\-*/%]|\/\/|[=!<>]=|[<>])$/.test(op)) return this.unitBinary(op, a, b);
    // `2 * v`: a number on the left of a struct uses the struct's operator, as v * 2
    if ((op === "*" || op === "+") && isNum(a) && b instanceof Instance && b.cls.isStruct) {
      const m = findMethod(b.cls, "operator " + op);
      if (m) return this.call(new Bound(m, b), [a]);
    }
    if (a instanceof Instance && !(op === "==" || op === "!=") ) {
      if (op === ":" && VECTOR_TAG.test(a.cls.name) && a.cls === this.preludeName(a.cls.name))
        fail("CastError", "the cells between two vectors are a range, a..b, not a:b");
      if (op === "..<")
        fail("CastError", `${a.cls.isStruct ? "struct" : "class"} ${a.cls.name} has no '..<' range; '..<' takes integers, and '..' calls operator ..`);
      const name = "operator " + (op === ">" || op === "<=" || op === ">=" ? op : op);
      let m = findMethod(a.cls, name);
      if (m) return this.call(new Bound(m, a), [b]);
      if (op === ">" || op === "<=" || op === ">=") {
        const lt = findMethod(a.cls, "operator <");
        if (lt) {
          if (op === ">") return this.call(new Bound(lt, b), [a]);
          if (op === "<=") return !this.call(new Bound(lt, b), [a]);
          if (op === ">=") return !this.call(new Bound(lt, a), [b]);
        }
      }
      if (op === "..") fail("CastError", `${a.cls.isStruct ? "struct" : "class"} ${a.cls.name} does not define operator ..; declare \`function operator ..(...)\``);
      if (op !== "in") fail("RuntimeError", `${a.cls.name} has no operator ${op}`);
    }
    switch (op) {
      case "**":
        if (typeof a === "bigint" && typeof b === "bigint") {
          if (b < 0n) fail("ValueError", `an integer power needs an exponent of 0 or more; write double(${a}) ** ${b}`);
          let result = 1n, base = a, left = b;
          while (left > 0n) { if (left & 1n) result = ck(result * base); left >>= 1n; if (left > 0n) base = ck(base * base); }
          return result;
        }
        if (!isNum(a) || !isNum(b)) fail("CastError", `operator '**' requires numbers, got ${this.typeName(a)} and ${this.typeName(b)}`);
        return Math.pow(Number(a), Number(b));
      case ":":
        // `a:b` with integers is a slice: a, a+1, ... up to (not including) b
        if (typeof a !== "bigint" || typeof b !== "bigint")
          fail("CastError", `':' makes a slice of two integers, such as 1:5, or calls an operator : that a class or struct declares; got ${this.typeName(a)} and ${this.typeName(b)}`);
        return this.call(this.preludeName("slice"), [a, b]);
      case "==": return this.eq(a, b);
      case "!=": return !this.eq(a, b);
      case "<": return this.cmp(a, b) < 0;
      case "<=": return this.cmp(a, b) <= 0;
      case ">": return this.cmp(a, b) > 0;
      case ">=": return this.cmp(a, b) >= 0;
      case "in": return this.contains(b, a);
      case "..": case "..<": {
        if (typeof a !== "bigint" || typeof b !== "bigint") fail("CastError", "range endpoints must be int");
        const end = op === ".." ? b : b - 1n;
        if (end - a > 10000000n) fail("NumericError", "range too large for flywheel.js");
        const items = [];
        for (let i = a; i <= end; i++) items.push(i);
        return new Tuple(items);
      }
      case "+":
        if (typeof a === "string" || a instanceof FwChar) {
          if (typeof b === "string" || b instanceof FwChar) return String(a) + String(b);
          fail("CastError", `cannot add ${this.typeName(a)} and ${this.typeName(b)}; use string(...) or interpolation`);
        }
        if (Array.isArray(a) && Array.isArray(b)) return a.concat(b);
        return this.arith(op, a, b);
      case "*":
        if ((isSeq(a) || typeof a === "string") && typeof b === "bigint") return this.repeat(a, b);
        if ((isSeq(b) || typeof b === "string") && typeof a === "bigint") return this.repeat(b, a);
        return this.arith(op, a, b);
      default: return this.arith(op, a, b);
    }
  }
  repeat(v, n) {
    if (n < 0n) fail("ValueError", "negative repetition count");
    const k = Number(n);
    if (typeof v === "string") return v.repeat(k);
    const items = seqItems(v), out = [];
    for (let i = 0; i < k; i++) out.push(...items);
    return Array.isArray(v) ? out : new Tuple(out);
  }
  arith(op, a, b) {
    if (!isNum(a) || !isNum(b)) fail("CastError", `operator ${op} needs numbers, got ${this.typeName(a)} and ${this.typeName(b)}`);
    if (typeof a === "bigint" && typeof b === "bigint") {
      switch (op) {
        case "+": return ck(a + b);
        case "-": return ck(a - b);
        case "*": return ck(a * b);
        case "/": if (b === 0n) fail("NumericError", "division by zero"); return Number(a) / Number(b);
        case "//": if (b === 0n) fail("NumericError", "division by zero"); return ck(a / b);
        case "%": if (b === 0n) fail("NumericError", "division by zero"); return a % b;
      }
    }
    const x = Number(a), y = Number(b);
    switch (op) {
      case "+": return x + y;
      case "-": return x - y;
      case "*": return x * y;
      case "/": return x / y;
      case "//": { if (y === 0) fail("NumericError", "division by zero"); const q = Math.trunc(x / y); if (!Number.isFinite(q)) fail("NumericError", "integer overflow"); return ck(BigInt(q)); }
      case "%": return x % y;
    }
    fail("RuntimeError", "unknown operator " + op);
  }
  eq(a, b) {
    if (a === b) return true;
    if (a === null || b === null) return false;
    if (a instanceof Quantity || b instanceof Quantity)
      return a instanceof Quantity && b instanceof Quantity &&
        (a.ns === b.ns || this.unitState().equiv.has(b.ns.id + "=" + a.ns.id)) && this.unitBinary("==", a, b);
    if (isNum(a) && isNum(b)) return a == b;   // eslint-disable-line eqeqeq
    if (a instanceof FwChar && b instanceof FwChar) return a.cp === b.cp;
    if (a instanceof EnumVal && b instanceof EnumVal) {
      if (a.member !== b.member) return false;
      if (!a.fields) return true;
      for (const [k, v] of a.fields) if (!this.deepEq(v, b.fields.get(k))) return false;
      return true;
    }
    if (a instanceof Instance) {
      const m = findMethod(a.cls, "operator ==") || findMethod(a.cls, "equals");
      if (m && b instanceof Instance) return !!this.call(new Bound(m, a), [b]);
      // structs compare field by field
      if (a.cls.isStruct && b instanceof Instance && b.cls === a.cls) return [...a.f].every(([k, v]) => this.deepEq(v, b.f.get(k)));
      return false;
    }
    if (a instanceof Tuple && b instanceof Tuple) return a.items.length === b.items.length && a.items.every((x, i) => this.eq(x, b.items[i]));
    if (a instanceof ResultVal && b instanceof ResultVal) return a.ok === b.ok && this.eq(a.v, b.v);
    if (a instanceof JsonVal && b instanceof JsonVal) return JSON.stringify(a.v) === JSON.stringify(b.v);
    return false;
  }
  deepEq(a, b) {
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => this.deepEq(x, b[i]));
    if (a instanceof Tuple && b instanceof Tuple) return a.items.length === b.items.length && a.items.every((x, i) => this.deepEq(x, b.items[i]));
    return this.eq(a, b);
  }
  cmp(a, b) {
    if (a instanceof Quantity && b instanceof Quantity) return this.unitBinary("<", a, b) ? -1 : this.unitBinary(">", a, b) ? 1 : 0;
    if (isNum(a) && isNum(b)) return a < b ? -1 : a > b ? 1 : 0;
    if (typeof a === "string" && typeof b === "string") { const x = cps(a), y = cps(b); for (let i = 0; i < Math.min(x.length, y.length); i++) { const d = x[i].codePointAt(0) - y[i].codePointAt(0); if (d) return d; } return x.length - y.length; }
    if (a instanceof FwChar && b instanceof FwChar) return a.cp - b.cp;
    if (typeof a === "boolean" && typeof b === "boolean") return (a ? 1 : 0) - (b ? 1 : 0);
    if (a instanceof EnumVal && b instanceof EnumVal) return a.member.index - b.member.index;
    if (a instanceof Instance) {
      const lt = findMethod(a.cls, "operator <");
      if (lt) return this.call(new Bound(lt, a), [b]) ? -1 : this.call(new Bound(lt, b), [a]) ? 1 : 0;
    }
    fail("CastError", `cannot compare ${this.typeName(a)} and ${this.typeName(b)}`);
  }
  contains(coll, x) {
    if (coll instanceof Instance) {
      // `x in object` asks a class or struct with contains(x): `i in 0:10`
      const m = findMethod(coll.cls, "contains");
      if (m) { const r = this.call(new Bound(m, coll), [x]); if (typeof r !== "boolean") fail("TypeError", "contains must return bool for `in`"); return r; }
    }
    if (typeof coll === "string") {
      if (x instanceof FwChar) return coll.includes(String(x));
      if (typeof x === "string") return coll.includes(x);
    }
    if (Array.isArray(coll) || coll instanceof Tuple) return seqItems(coll).some(v => this.eq(v, x));
    if (coll instanceof FwMap) return coll.has(this, x);
    if (coll instanceof FwSet) return coll.has(this, x);
    if (coll instanceof JsonVal && coll.v && typeof coll.v === "object") return typeof x === "string" && x in coll.v;
    fail("CastError", `'in' is not supported for ${this.typeName(coll)}`);
  }
  isType(v, t, scope) {
    if (t.opt) return v === null || this.isType(v, t.opt, scope);
    if (v === null) return false;
    if (t.arr) return Array.isArray(v);
    if (t.tuple) return v instanceof Tuple;
    if (t.fn) return v instanceof FwFunc || v instanceof Bound || v instanceof Native;
    switch (t.name) {
      case "int": case "i8": case "i16": case "i32": case "i64": case "u8": case "u16": case "u32": case "u64": return typeof v === "bigint";
      case "double": case "float": case "f32": case "f64": return typeof v === "number";
      case "string": return typeof v === "string";
      case "bool": return typeof v === "boolean";
      case "char": return v instanceof FwChar;
      case "element": case "fragment": return v instanceof FwElement;
      case "array": return Array.isArray(v);
      case "tuple": return v instanceof Tuple;
      case "map": return v instanceof FwMap;
      case "set": return v instanceof FwSet;
      case "Result": return v instanceof ResultVal;
    }
    if (ERROR_TYPES.includes(t.name)) return v instanceof FwError && (t.name === "Error" || v.type === t.name);
    const target = this.typeRef(t.name, scope);
    if (target instanceof FwClass) return v instanceof Instance && isSubclass(v.cls, target);
    if (target instanceof EnumMember) return v instanceof EnumVal && v.member === target;
    if (target instanceof FwEnum) return v instanceof EnumVal && v.en === target;
    fail("RuntimeError", `unknown type '${t.name}'`);
  }

  /* ---------------- indexing and members */
  index(obj, idx) {
    if (idx instanceof Instance && (Array.isArray(obj) || typeof obj === "string") && idx.cls === this.preludeName("slice"))
      return this.call(this.preludeName(typeof obj === "string" ? "__slice_string" : "__slice_array"), [obj, idx]);
    if (Array.isArray(obj)) return obj[this.idxNum(idx, obj.length)];
    if (obj instanceof Tuple) return obj.items[this.idxNum(idx, obj.items.length)];
    if (typeof obj === "string") {
      const chars = cps(obj);
      return new FwChar(chars[this.idxNum(idx, chars.length)].codePointAt(0));
    }
    if (obj instanceof FwMap) {
      const ent = obj.get(this, idx);
      if (!ent) fail("KeyError", "map key not found");
      return ent.v;
    }
    if (obj instanceof Instance) {
      const m = findMethod(obj.cls, "operator []");
      if (m) return this.call(new Bound(m, obj), [idx]);
    }
    if (obj instanceof JsonVal) {
      const v = obj.v;
      if (typeof idx === "string") { if (v && typeof v === "object" && !Array.isArray(v) && idx in v) return new JsonVal(v[idx]); fail("JsonError", `missing key "${idx}"`); }
      if (typeof idx === "bigint" && Array.isArray(v)) return new JsonVal(v[this.idxNum(idx, v.length)]);
      fail("JsonError", "invalid JSON index");
    }
    if (obj === null) fail("CastError", "indexing a null value");
    fail("RuntimeError", `cannot index ${this.typeName(obj)}`);
  }
  slice(obj, a, b) {
    const norm = (i, n) => i < 0 ? Math.max(0, n + i) : Math.min(i, n);
    if (typeof obj === "string") { const c = cps(obj); const n = c.length; return c.slice(norm(a, n), b === undefined ? n : norm(b, n)).join(""); }
    const items = seqItems(obj);
    if (!items) fail("RuntimeError", `cannot slice ${this.typeName(obj)}`);
    const n = items.length, r = items.slice(norm(a, n), b === undefined ? n : norm(b, n));
    return obj instanceof Tuple ? new Tuple(r) : r;
  }
  member(obj, name) {
    if (obj === null) fail("CastError", `member '${name}' of a null value`);
    if (obj instanceof Quantity) {
      if (name === "value") return obj.amount;
      fail("RuntimeError", `${this.typeName(obj)} has no member '${name}'`);
    }
    if (obj instanceof Instance) {
      this.checkAccess(obj.cls, name, obj.f.has(name) ? "field" : "method");
      if (obj.f.has(name)) return obj.f.get(name);
      const m = findMethod(obj.cls, name);
      if (m) return new Bound(m, obj);
      fail("RuntimeError", `${obj.cls.name} has no member '${name}'`);
    }
    if (obj instanceof FwClass) {
      const holder = this.staticHolder(obj, name);
      if (holder) {
        const access = holder.staticAccess.get(name);
        if (access) this.checkVisible(holder, name, access, "static member");
        return holder.statics.get(name);
      }
    }
    if (obj instanceof Module) {
      if (obj.members.has(name)) return obj.members.get(name);
      fail("RuntimeError", `module ${obj.name} has no member '${name}'${obj.name === "web" || obj.name === "desktop" ? " in flywheel.js" : ""}`);
    }
    if (obj instanceof FwEnum) {
      const mem = obj.byName.get(name);
      if (mem) return mem.value || mem;
      if (name === "values") return new Native("values", () => obj.members.filter(m => m.value).map(m => m.value));
      if (name === "from_name") return new Native("from_name", ([n]) => { const m = obj.byName.get(n); return m && m.value || null; });
      fail("RuntimeError", `${obj.name} has no member '${name}'`);
    }
    if (obj instanceof EnumVal) {
      if (name === "name") return obj.member.name;
      if (name === "value") return BigInt(obj.member.index);
      if (obj.fields && obj.fields.has(name)) return obj.fields.get(name);
    }
    if (obj instanceof FwClass) {
      if (name === "from_json") return new Native("from_json", ([text]) => this.jsonDecodeClass(obj, text));
    }
    if (obj instanceof FwError) {
      if (name === "message") return obj.message;
      if (name === "name" || name === "type") return obj.type;
    }
    if (obj instanceof ResultVal) {
      if (name === "is_ok") return obj.ok;
      if (name === "is_error") return !obj.ok;
    }
    const props = this.props(obj, name);
    if (props !== undefined) return props;
    const m = this.methodOf(obj, name);
    if (m) return new Native(name, args => m(args));
    fail("RuntimeError", `${this.typeName(obj)} has no member '${name}'`);
  }
  callMember(obj, name, args) {
    if (obj instanceof Instance && obj.cls === TASK) {
      if (name === "join") { const err = obj.f.get("$error"); if (err) throw err; return obj.f.get("$result"); }
      if (name === "done") return true;
    }
    if (obj instanceof Instance) {
      this.checkAccess(obj.cls, name, obj.f.has(name) ? "field" : "method");
      if (obj.f.has(name)) return this.call(obj.f.get(name), args);
      const m = findMethod(obj.cls, name);
      if (m) return this.call(new Bound(m, obj), args);
      fail("RuntimeError", `${obj.cls.name} has no method '${name}'`);
    }
    if (obj instanceof ResultVal || obj instanceof EnumVal || obj instanceof FwClass || obj instanceof FwEnum || obj instanceof Module || obj instanceof FwError) {
      if (obj instanceof ResultVal) {
        if (name === "is_ok") return obj.ok;
        if (name === "is_error") return !obj.ok;
        if (name === "unwrap") { if (!obj.ok) fail("ResultError", "unwrap on an error result"); return obj.v; }
        if (name === "error") { if (obj.ok) fail("ResultError", "error() on an ok result"); return obj.v; }
        if (name === "unwrap_or") return obj.ok ? obj.v : args[0];
      }
      return this.call(this.member(obj, name), args);
    }
    if (name === "call" && (obj instanceof FwFunc || obj instanceof Bound || obj instanceof Native)) return this.call(obj, args);
    const m = this.methodOf(obj, name);
    if (m) return m(args);
    const p = this.props(obj, name);
    if (p !== undefined) return this.call(p, args);
    fail("RuntimeError", `${this.typeName(obj)} has no method '${name}'`);
  }

  /* ---------------- calls */
  // Named arguments moved to their parameters' positions; a parameter left out before a later
  // given one is ABSENT, which the callee treats as not passed.
  bindNamed(f, positional, named) {
    let params, what;
    if (f instanceof Bound || f instanceof FwFunc) {
      const fn = f instanceof Bound ? f.fn : f;
      params = fn.params; what = fn.cls && fn.name !== "lambda" ? `${fn.cls.name}.${fn.name}` : fn.name;
    } else if (f instanceof FwClass) {
      const init = findMethod(f, "init");
      params = init ? init.params : this.allFields(f).map(x => ({ name: x.name, def: x.def || true })); what = f.name;
    } else fail("TypeError", "named arguments (name=value) work in calls of functions, methods, and constructors");
    if (positional.length > params.length) fail("TypeError", `too many arguments to ${what}`);
    const out = positional.slice(), given = positional.map(() => true);
    for (const [name, v] of named) {
      const at = params.findIndex(p => p.name === name);
      if (at < 0) fail("TypeError", `${what} has no parameter '${name}'${params.length ? ` (it takes ${params.map(p => p.name).join(", ")})` : ""}`);
      if (given[at]) fail("TypeError", `argument '${name}' is given twice`);
      given[at] = true; out[at] = v;
    }
    for (let i = 0; i < out.length; i++) if (!given[i]) {
      if (!params[i].def && !(f instanceof FwClass)) fail("TypeError", `missing argument '${params[i].name}' to ${what}`);
      out[i] = ABSENT;
    }
    return out;
  }
  call(f, args) {
    this.tick();
    if (f instanceof Bound) return this.invoke(f.fn, args, f.self);
    if (f instanceof FwFunc) return this.invoke(f, args, null);
    if (f instanceof Native) return f.fn(args);
    if (f instanceof FwClass) return this.construct(f, args);
    if (f instanceof EnumMember) {
      if (!f.fields) return f.value;
      const fields = new Map();
      f.fields.forEach((p, i) => {
        let v = i < args.length ? args[i] : p.def ? this.eval(p.def, f.en.scope) : fail("RuntimeError", `${f.en.name}.${f.name} needs '${p.name}'`);
        fields.set(p.name, this.coerce(v, p.type));
      });
      if (args.length > f.fields.length) fail("RuntimeError", `too many arguments for ${f.en.name}.${f.name}`);
      return new EnumVal(f.en, f, fields);
    }
    if (f === null || f === undefined) fail("CastError", "calling a null value");
    fail("RuntimeError", `${this.typeName(f)} is not callable`);
  }
  invoke(fn, args, self) {
    const frame = { self: self || (fn.isMethod ? null : null), cls: fn.cls, attrs: null };
    if (!self && fn.closure && fn.closure.frame) { frame.self = fn.closure.frame.self; frame.cls = fn.cls || fn.closure.frame.cls; frame.attrs = fn.closure.frame.attrs; frame.comp = fn.closure.frame.comp; }
    const s = new Scope(fn.closure, frame);
    s.plain = true;      // parameters are not watched by `when`
    const ps = fn.params;
    if (args.length > ps.length) fail("RuntimeError", `${fn.name} takes ${ps.length} argument${ps.length === 1 ? "" : "s"}, got ${args.length}`);
    for (let i = 0; i < ps.length; i++) {
      let v;
      if (i < args.length && args[i] !== ABSENT) v = args[i];
      else if (ps[i].def) v = this.eval(ps[i].def, fn.closure);
      else fail("RuntimeError", `${fn.name} is missing argument '${ps[i].name}'`);
      s.def(ps[i].name, this.coerce(v, ps[i].type));
    }
    const prevCls = this.curCls, prevSettle = this.settle, depth = this.stack.length;
    this.curCls = frame.cls;
    this.settle = null;  // a deferred `when` is checked between the statements after it, not inside calls
    this.stack.push({ name: fn.cls && fn.name !== "lambda" ? `${fn.cls.name}.${fn.name === "init" ? "constructor" : fn.name}` : fn.name, call: this.at });
    try { this.execBlock(fn.body, s); }
    catch (e) { if (e instanceof ReturnSig) return e.v; throw e; }
    finally { this.curCls = prevCls; this.settle = prevSettle; this.stack.length = depth; }
    return null;
  }
  // Destructors of the instances still alive run as the program ends (JavaScript cannot see
  // when an object becomes unreachable), most derived class first.
  finalizeAll() {
    for (const o of this.finalizable) {
      this.finalizable.delete(o);
      for (const c of mro(o.cls)) {
        const d = c.methods.get("$destroy");
        if (!d) continue;
        try { this.call(new Bound(d, o), []); }
        catch (e) { if (e instanceof FwThrow) this.errOut(`Flywheel: error in the destructor of ${o.cls.name}: ${this.describeError(e.value)}`); else throw e; }
      }
    }
  }
  callMethod(obj, name, args) { return this.callMember(obj, name, args); }
  construct(cls, args) {
    if (cls.isInterface) fail("RuntimeError", `interface ${cls.name} cannot be constructed`);
    const o = new Instance(cls);
    if (mro(cls).some(c => c.methods.has("$destroy"))) this.finalizable.add(o);
    const fields = this.allFields(cls);
    for (const f of fields) if (f.def) o.f.set(f.name, this.coerce(this.eval(f.def, cls.scope), f.type));
    const init = findMethod(cls, "init");
    if (init) {
      this.call(new Bound(init, o), args);
      for (const f of fields) if (!o.f.has(f.name)) o.f.set(f.name, this.defaultFor(f.type));
    } else this.generatedInit(cls, o, args);
    return o;
  }
  generatedInit(cls, o, args) {
    const fields = this.allFields(cls);
    if (args.length > fields.length) fail("RuntimeError", `${cls.name} takes at most ${fields.length} arguments, got ${args.length}`);
    fields.forEach((f, i) => {
      if (i < args.length && args[i] !== ABSENT) o.f.set(f.name, this.coerce(args[i], f.type));
      else if (!o.f.has(f.name)) {
        if (f.def) o.f.set(f.name, this.coerce(this.eval(f.def, cls.scope), f.type));
        else fail("RuntimeError", `${cls.name}(...) is missing required field '${f.name}'`);
      }
    });
  }

  /* ---------------- markup */
  evalMarkup(e, scope) {
    const comp = e.tag && this.components.get(e.tag);
    if (comp) {
      if (comp.isVoid && e.children.length) fail("RuntimeError", `void component <${comp.name}> cannot have children`);
      const attrs = new Map();
      for (const a of e.attrs) attrs.set(a.name, a.v === null ? true : this.eval(a.v, scope));
      const inner = new FwElement("");
      for (const c of e.children) this.appendChild(inner, c, scope);
      attrs.set("inner", inner);
      if (!attrs.has("style")) attrs.set("style", "");
      const s = new Scope(comp.scope, { self: null, cls: null, attrs, comp: comp.name });
      return this.evalMarkup(comp.node, s);
    }
    if (e.tag && /^[A-Z]/.test(e.tag)) fail("RuntimeError", `unknown component <${e.tag}>`);
    const el = new FwElement(e.tag);
    for (const a of e.attrs) {
      if (a.v === null) { el.attrs.set(a.name, BOOL_ATTRS.has(a.name) ? true : ""); continue; }
      const v = this.eval(a.v, scope);
      if (v === false || v === null) continue;
      el.attrs.set(a.name, v);
    }
    for (const c of e.children) this.appendChild(el, c, scope);
    return el;
  }
  appendChild(el, c, scope) {
    if (c.k === "Text") { el.children.push(c.v); return; }
    if (c.k === "Markup") { const ch = this.evalMarkup(c, scope); ch.parent = el; el.children.push(ch); return; }
    this.insertValue(el, this.eval(c.e, scope));
  }
  insertValue(el, v) {
    if (v === null || v === undefined) return;
    if (v instanceof FwElement) { v.parent = el; el.children.push(v); return; }
    if (Array.isArray(v) || v instanceof Tuple) { for (const x of seqItems(v)) this.insertValue(el, x); return; }
    el.children.push(this.show(v, false));
  }
  render(el, hooks) {
    if (typeof el === "string") return escHtml(el);
    const inner = el.children.map(c => typeof c === "string" ? (el.tag === "style" || el.tag === "script" ? c : escHtml(c)) : this.render(c, hooks)).join("");
    if (!el.tag) return inner;
    let attrs = "";
    for (const [k, v] of el.attrs) {
      if (v instanceof FwFunc || v instanceof Bound || v instanceof Native) { if (hooks) attrs += hooks(el, k, v); continue; }
      if (v === true) attrs += ` ${k}=""`;
      else if (v === false || v === null) continue;
      else attrs += ` ${k}="${escAttr(this.show(v, false))}"`;
    }
    if (hooks && el.attrs.has("id") === false && hooks.tagId) attrs += hooks.tagId(el);
    if (VOID_TAGS.has(el.tag)) return `<${el.tag}${attrs}>`;
    return `<${el.tag}${attrs}>${inner}</${el.tag}>`;
  }
  elText(el) { return el.children.map(c => typeof c === "string" ? c : this.elText(c)).join(""); }
  elSetText(el, v) { if (VOID_TAGS.has(el.tag)) fail("RuntimeError", `<${el.tag}> cannot have children`); el.children = [this.show(v, false)]; }
  namedChildren(el) {
    const out = [];
    for (const c of el.children) if (c instanceof FwElement) { if (c.tag) out.push(c); else out.push(...this.namedChildren(c)); }
    return out;
  }
  namedParent(el) { let p = el.parent; while (p && !p.tag) p = p.parent; return p; }
  descendants(el, out) {
    for (const c of el.children) if (c instanceof FwElement) { if (c.tag) out.push(c); this.descendants(c, out); }
    return out;
  }
  query(el, sel, all) {
    const groups = parseSelector(sel);
    const res = this.descendants(el, []).filter(n => groups.some(g => matchComplex(this, n, g, g.length - 1)));
    return all ? res : res[0] || null;
  }

  /* ---------------- showing values */
  show(v, nested, seen) {
    if (v === null || v === undefined) return "null";
    switch (typeof v) {
      case "string": return nested ? '"' + escStr(v, '"') + '"' : v;
      case "bigint": return v.toString();
      case "number": return fmtG(v);
      case "boolean": return v ? "true" : "false";
    }
    if (v instanceof FwChar) return nested ? "'" + escStr(String(v), "'") + "'" : String(v);
    if (v instanceof Quantity) return this.show(v.amount, false) + v.ns.units[v.unit];
    if (v instanceof FwElement) return this.render(v);
    if (v instanceof FwError) return v.message;
    if (v instanceof JsonVal) return JSON.stringify(v.v);
    if (v instanceof EnumVal) {
      if (!v.fields) return v.en.hasData ? `${v.en.name}.${v.member.name}` : v.member.name;
      return `${v.en.name}.${v.member.name}(${[...v.fields].map(([k, x]) => `${k}=${this.show(x, true)}`).join(", ")})`;
    }
    if (v instanceof FwFunc) return `function ${v.name}`;
    if (v instanceof Bound) return `function ${v.self.cls.name}.${v.fn.name}`;
    if (v instanceof Native) return `function ${v.name}`;
    if (v instanceof FwClass) return v.name;
    if (v instanceof FwEnum) return v.name;
    if (v instanceof EnumMember) return `${v.en.name}.${v.name}`;
    if (v instanceof Module) return `module ${v.name}`;
    seen = seen || new Set();
    if (seen.has(v)) return "<cycle>";
    seen.add(v);
    try {
      if (Array.isArray(v)) return "[" + v.map(x => this.show(x, true, seen)).join(", ") + "]";
      if (v instanceof Tuple) return "(" + v.items.map(x => this.show(x, true, seen)).join(", ") + (v.items.length === 1 ? ",)" : ")");
      if (v instanceof FwMap) return "{" + [...v.m.values()].map(e => this.show(e.k, true, seen) + ": " + this.show(e.v, true, seen)).join(", ") + "}";
      if (v instanceof FwSet) return "{" + v.items().map(x => this.show(x, true, seen)).join(", ") + "}";
      if (v instanceof ResultVal) return `Result.${v.ok ? "ok" : "error"}(${this.show(v.v, true, seen)})`;
      if (v instanceof Instance) {
        // inside collections too, as the compiler and Flywheel Lite print them
        const ts = findMethod(v.cls, "to_string");
        if (ts && !ts.params.length) return this.call(new Bound(ts, v), []);
        return `${v.cls.name}(${this.allFields(v.cls).map(f => `${f.name}=${this.show(v.f.get(f.name), true, seen)}`).join(", ")})`;
      }
      if (v instanceof Window) return "desktop.window";
    } finally { seen.delete(v); }
    return String(v);
  }
  typeName(v) {
    if (v === null || v === undefined) return "null";
    switch (typeof v) { case "bigint": return "int"; case "number": return "double"; case "string": return "string"; case "boolean": return "bool"; }
    if (v instanceof FwChar) return "char";
    if (v instanceof Quantity) return `${typeof v.amount === "bigint" ? "int" : "float"}[${v.ns.name}]`;
    if (Array.isArray(v)) return (v.length ? this.typeName(v[0]) : "int") + "[]";
    if (v instanceof Tuple) return "[" + v.items.map(x => this.typeName(x)).join(", ") + "]";
    if (v instanceof FwMap) { const e = [...v.m.values()][0]; return e ? `map<${this.typeName(e.k)},${this.typeName(e.v)}>` : "map"; }
    if (v instanceof FwSet) { const e = v.items()[0]; return e !== undefined ? `set<${this.typeName(e)}>` : "set"; }
    if (v instanceof Instance) return v.cls.name;
    if (v instanceof EnumVal) return v.fields ? `${v.en.name}.${v.member.name}` : v.en.name;
    if (v instanceof FwElement) return v.tag ? "element" : "fragment";
    if (v instanceof ResultVal) return "Result";
    if (v instanceof FwError) return "Error";
    if (v instanceof JsonVal) return "json.value";
    if (v instanceof FwFunc || v instanceof Bound || v instanceof Native) return "function";
    if (v instanceof FwClass) return "class " + v.name;
    if (v instanceof Module) return "module";
    return "value";
  }
  typeStr(t) {
    if (t.opt) return this.typeStr(t.opt) + "?";
    if (t.arr) return this.typeStr(t.arr) + "[]";
    if (t.tuple) return "[" + t.tuple.map(x => this.typeStr(x)).join(", ") + "]";
    if (t.fn) return "function";
    return t.name + (t.args ? "<" + t.args.map(x => this.typeStr(x)).join(", ") + ">" : "");
  }

  /* ---------------- conversions */
  convert(name, v) {
    switch (name) {
      case "int": case "i8": case "i16": case "i32": case "i64": case "u8": case "u16": case "u32": case "u64": {
        if (typeof v === "bigint") return v;
        if (typeof v === "number") { if (!Number.isFinite(v) || Math.abs(v) >= 9223372036854775808) fail("NumericError", "floating to integer cast out of range"); return BigInt(Math.trunc(v)); }
        if (typeof v === "boolean") return v ? 1n : 0n;
        if (v instanceof FwChar) return BigInt(v.cp);
        if (v instanceof EnumVal) return BigInt(v.member.index);
        if (typeof v === "string") { const t = v.trim(); if (!/^[+-]?\d+$/.test(t)) fail("NumericError", "invalid or out-of-range integer string"); const b = BigInt(t); if (b < I64MIN || b > I64MAX) fail("NumericError", "invalid or out-of-range integer string"); return b; }
        if (v === null) fail("CastError", "cannot convert null to int");
        if (isSeq(v) && seqItems(v).length === 1) return this.convert(name, seqItems(v)[0]);
        break;
      }
      case "double": case "float": case "f32": case "f64": {
        if (typeof v === "number") return v;
        if (typeof v === "bigint") return Number(v);
        if (typeof v === "boolean") return v ? 1 : 0;
        if (typeof v === "string") { const t = v.trim(); if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$|^[+-]?(inf|nan)$/i.test(t)) fail("NumericError", "invalid or out-of-range real string"); return /inf/i.test(t) ? (t[0] === "-" ? -Infinity : Infinity) : /nan/i.test(t) ? NaN : Number(t); }
        if (v === null) fail("CastError", "cannot convert null to double");
        if (isSeq(v) && seqItems(v).length === 1) return this.convert(name, seqItems(v)[0]);
        break;
      }
      case "string": return this.show(v, false);
      case "bool": {
        if (typeof v === "boolean") return v;
        if (isNum(v)) return v != 0;     // eslint-disable-line eqeqeq
        if (v === null) return false;
        if (typeof v === "string") { if (v === "true" || v === "1") return true; if (v === "false" || v === "0") return false; fail("ValueError", `invalid bool: "${v}"`); }
        if (isSeq(v)) return seqItems(v).length > 0;
        if (v instanceof FwMap || v instanceof FwSet) return v.size > 0;
        return true;
      }
      case "char": {
        if (v instanceof FwChar) return v;
        if (typeof v === "bigint") return new FwChar(Number(v));
        if (typeof v === "string" && strLen(v) === 1) return new FwChar(v.codePointAt(0));
        break;
      }
    }
    fail("CastError", `cannot convert ${this.typeName(v)} to ${name}`);
  }
  castTo(t, v) {
    if (!t) return v;
    if (t.arr || t.name === "array") {
      const et = t.arr || (t.args && t.args[0]);
      const items = this.toItems(v);
      return et ? items.map(x => this.castTo(et, x)) : items;
    }
    if (t.name === "tuple") { const et = t.args && t.args[0]; return new Tuple(this.toItems(v).map(x => et ? this.castTo(et, x) : x)); }
    if (t.tuple) { const items = this.toItems(v); return new Tuple(items.map((x, i) => this.castTo(t.tuple[i], x))); }
    if (t.name === "set") { const s = new FwSet(); for (const x of this.toItems(v, true)) s.add(this, t.args ? this.castTo(t.args[0], x) : x); return s; }
    if (t.name === "map") {
      if (v instanceof FwMap && !t.args) return v;
      const m = new FwMap();
      const pairs = v instanceof FwMap ? [...v.m.values()].map(e => [e.k, e.v]) : this.toItems(v).map(p => { const it = seqItems(p); if (!it || it.length !== 2) fail("CastError", "map entries must be pairs"); return it; });
      for (const [k, x] of pairs) m.set(this, t.args ? this.castTo(t.args[0], k) : k, t.args ? this.castTo(t.args[1], x) : x);
      return m;
    }
    if (t.opt) return v === null ? null : this.castTo(t.opt, v);
    if (t.name && PRIM_TYPES.has(t.name)) return this.convert(t.name, v);
    return v;
  }
  toItems(v, chars) {
    if (Array.isArray(v)) return v.slice();
    if (v instanceof Tuple) return v.items.slice();
    if (v instanceof FwSet) return v.items();
    if (v instanceof FwMap) return chars ? v.keys() : [...v.m.values()].map(e => new Tuple([e.k, e.v]));
    if (typeof v === "string" && chars) return cps(v).map(c => new FwChar(c.codePointAt(0)));
    return [v];
  }

  jsonDecodeClass(cls, text) {
    let data;
    try { data = typeof text === "string" ? JSON.parse(text) : text instanceof JsonVal ? text.v : text; }
    catch (e) { fail("JsonError", "invalid JSON: " + e.message); }
    return this.fromJson(cls, data);
  }
  fromJson(cls, data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) fail("JsonError", `expected an object for ${cls.name}`);
    const o = new Instance(cls);
    for (const f of this.allFields(cls)) {
      if (f.name in data) o.f.set(f.name, this.jsonToValue(data[f.name], f.type, cls.scope));
      else if (f.def) o.f.set(f.name, this.eval(f.def, cls.scope));
      else if (f.type && f.type.opt) o.f.set(f.name, null);
      else fail("JsonError", `missing field "${f.name}" for ${cls.name}`);
    }
    return o;
  }
  jsonToValue(x, t, scope) {
    if (x === null) return null;
    if (!t) return new JsonVal(x);
    if (t.opt) return this.jsonToValue(x, t.opt, scope);
    if (t.arr) return x.map(i => this.jsonToValue(i, t.arr, scope));
    switch (t.name) {
      case "int": return BigInt(Math.trunc(x));
      case "double": case "float": return Number(x);
      case "string": return String(x);
      case "bool": return !!x;
    }
    const c = this.typeRef(t.name, scope);
    if (c instanceof FwClass) return this.fromJson(c, x);
    if (c instanceof FwEnum) { const m = c.byName.get(x); if (!m) fail("JsonError", `unknown ${c.name} member "${x}"`); return m.value; }
    return new JsonVal(x);
  }
  toJson(v, seen) {
    seen = seen || new Set();
    if (v === null) return null;
    if (typeof v === "bigint") return Number(v);
    if (typeof v === "number" || typeof v === "boolean" || typeof v === "string") return v;
    if (v instanceof FwChar) return String(v);
    if (v instanceof EnumVal) return v.fields ? Object.fromEntries([["member", v.member.name], ...[...v.fields].map(([k, x]) => [k, this.toJson(x, seen)])]) : v.member.name;
    if (v instanceof JsonVal) return v.v;
    if (v instanceof FwElement) return this.render(v);
    if (v instanceof FwError) return { type: v.type, message: v.message };
    if (seen.has(v)) fail("JsonError", "cannot encode a cycle");
    seen.add(v);
    try {
      if (Array.isArray(v) || v instanceof Tuple) return seqItems(v).map(x => this.toJson(x, seen));
      if (v instanceof FwSet) return v.items().map(x => this.toJson(x, seen));
      if (v instanceof FwMap) return Object.fromEntries([...v.m.values()].map(e => [typeof e.k === "string" ? e.k : this.show(e.k, false), this.toJson(e.v, seen)]));
      if (v instanceof ResultVal) return v.ok ? { ok: this.toJson(v.v, seen) } : { error: this.toJson(v.v, seen) };
      if (v instanceof Instance) return Object.fromEntries(this.allFields(v.cls).map(f => [f.name, this.toJson(v.f.get(f.name), seen)]));
    } finally { seen.delete(v); }
    fail("JsonError", `cannot encode ${this.typeName(v)}`);
  }
}
/* ---------------- units (see the units section above) */
Interp.prototype.unitState = function () {
  if (!this._units) this._units = { spaces: [], relations: new Map(), libs: new Map(), equiv: new Map() };
  return this._units;
};
Interp.prototype.declareUnits = function (stmts, module, visible) {
  const U = this.unitState(), own = [];
  const err = (msg, st) => new CompileError(msg, (st && st.line) || this.line || 1, 1);
  for (const st of stmts) if (st.k === "UnitNs") {
    if (own.some(n => n.name === st.name)) throw err(`duplicate unit namespace '${st.name}'`, st);
    const ns = new UnitNs(st.name, module); ns.visible = visible; own.push(ns);
  }
  for (const st of stmts) if (st.k === "UnitDecl") {
    const ns = own.find(n => n.name === st.ns);
    if (!ns) throw err(`unknown unit namespace '${st.ns}'; declare it first: unitns ${st.ns}`, st);
    if (ns.index(st.unit) >= 0) throw err(`duplicate unit '${st.ns}.${st.unit}'`, st);
    const parts = st.factor.split("/");
    let f = decimalRatio(parts[0]);
    if (parts[1]) f = divideRatio(f, decimalRatio(parts[1]));
    if (!(f.value > 0) || !isFinite(f.value)) throw err("a unit's factor must be a positive number", st);
    ns.units.push(st.unit); ns.factors.push(f);
  }
  for (const ns of own) if (!ns.units.length) throw err(`unit namespace '${ns.name}' has no units; add one, such as unit ${ns.name}.base = 1`);
  U.spaces.push(...own);
  // `unitconv 1length.ft = 0.3048metric.length.m`: two namespaces that measure the same thing
  for (const st of stmts) if (st.k === "UnitConv" && st.op === "=") {
    const [a, b] = [st.a, st.b].map(x => {
      const dot = x.ns.indexOf(".");
      const ns = dot < 0 ? own.find(n => n.name === x.ns) || U.spaces.filter(n => n.name === x.ns && n.module !== module).pop()
        : U.spaces.filter(n => n.module === x.ns.slice(0, dot) && n.name === x.ns.slice(dot + 1)).pop();
      if (!ns) throw err(`unknown unit namespace '${x.ns}'; declare it with unitns or import a module that declares it`, st);
      const u = ns.index(x.unit);
      if (u < 0) throw err(`unit namespace '${ns.name}' has no unit '${x.unit}'`, st);
      if (!(x.amount > 0)) throw err("unitconv amounts must be positive", st);
      return { ns, base: x.amount * ns.factors[u].value };
    });
    if (a.ns === b.ns) throw err("unitconv = relates two different namespaces", st);
    if (!own.includes(a.ns) && !own.includes(b.ns)) throw err("unitconv relates namespaces of other modules; relate them in a module that declares one of them", st);
    if (U.equiv.has(a.ns.id + "=" + b.ns.id)) throw err(`unitconv already relates ${st.a.ns} and ${st.b.ns}`, st);
    // b's base = a's base * k; the other way divides by k, as the compiler's methods do
    const k = b.base / a.base;
    U.equiv.set(a.ns.id + "=" + b.ns.id, x => x * k);
    U.equiv.set(b.ns.id + "=" + a.ns.id, x => x / k);
  }
  for (const st of stmts) if (st.k === "UnitConv" && st.op !== "=") {
    const [a, b, c] = [st.a, st.b, st.c].map(x => {
      const ns = own.find(n => n.name === x.ns) || U.spaces.filter(n => n.name === x.ns && (n.visible || n.module !== null)).pop();
      if (!ns) throw err(`unknown unit namespace '${x.ns}'; declare it with unitns or import a module that declares it`, st);
      const u = ns.index(x.unit);
      if (u < 0) throw err(`unit namespace '${ns.name}' has no unit '${x.unit}'`, st);
      if (!(x.amount > 0)) throw err("unitconv amounts must be positive", st);
      return { ns, u, base: x.amount * ns.factors[u].value };
    });
    const k = st.op === "/" ? c.base / (a.base / b.base) : c.base / (a.base * b.base);
    const add = (l, op, r, res, unit, kk, declared) => {
      const key = l.id + op + r.id, old = U.relations.get(key);
      if (old && old.declared && declared) throw err(`unitconv already relates ${l.name} ${op} ${r.name}`, st);
      if (old && !declared) return;
      U.relations.set(key, { ns: res, unit, k: kk, declared });
    };
    add(a.ns, st.op, b.ns, c.ns, c.u, k, true);
    if (st.op === "/") {
      add(c.ns, "*", b.ns, a.ns, a.u, 1 / k); add(b.ns, "*", c.ns, a.ns, a.u, 1 / k); add(a.ns, "/", c.ns, b.ns, b.u, k);
    } else {
      add(b.ns, "*", a.ns, c.ns, c.u, k); add(c.ns, "/", b.ns, a.ns, a.u, 1 / k); add(c.ns, "/", a.ns, b.ns, b.u, 1 / k);
    }
  }
  return own;
};
// Library modules written in Flywheel (FW_LIBRARIES): run once in their own scope, their public
// declarations become the module's members and their components are reached as <name.tag>.
const LEGACY_TYPE_NAMES = [["bigint", "BigInt"], ["generator", "Generator"], ["decimal", "Decimal"], ["rounding", "Rounding"],
  ["url", "Url"], ["level", "Level"], ["spec", "Spec"], ["usage", "Usage"], ["parsed", "Parsed"], ["parser", "Parser"],
  ["node", "Node"], ["mat4", "Mat4"], ["quat", "Quat"]];
Interp.prototype.loadLibrary = function (name) {
  const prog = parse(FW_LIBRARIES[name], name + ".fw");
  const scope = new Scope(this.global, null);
  const before = new Set(this.components.keys());
  this.hoist(prog, scope);
  for (const [k, c] of [...this.components]) if (!before.has(k)) { this.components.delete(k); this.components.set(name + "." + k, c); }
  const saved = this.line;
  for (const st of prog) if (st.k !== "Component") this.execStmt(st, scope);
  this.line = saved;
  // the capitalized names library types had before Flywheel 2.35 (random.Generator, vecmath.Mat4)
  for (const [lower, upper] of LEGACY_TYPE_NAMES) if (scope.vars.has(lower) && !scope.vars.has(upper)) scope.vars.set(upper, scope.vars.get(lower));
  const hidden = new Set(prog.filter(st => st.private || st.isPrivate || (st.mods && st.mods.private)).map(st => st.name));
  hidden.delete(undefined);
  this.modules[name] = new Module(name, new LiveMembers(scope.vars, hidden));
};
// `import metric` / `imperial` / `time`: their namespaces become visible under the import's name.
Interp.prototype.loadUnitLibrary = function (name, alias, visible) {
  const U = this.unitState();
  let spaces = U.libs.get(name);
  if (!spaces) {
    for (const need of UNIT_LIBRARIES[name].needs) this.loadUnitLibrary(need, need, false);
    spaces = this.declareUnits(parse(UNIT_LIBRARIES[name].src, name + ".fw"), alias, visible);
    U.libs.set(name, spaces);
  } else if (visible) for (const ns of spaces) { ns.visible = true; ns.module = alias; }
};
// The visible namespace named `name` (qualified by `module`); the program's own come first.
Interp.prototype.unitSpace = function (name, module) {
  const all = this.unitState().spaces.filter(n => n.visible && n.name === name && (!module || n.module === module));
  const own = all.filter(n => n.module === null);
  const found = own.length ? own : all;
  if (found.length > 1)
    fail("CastError", `unit namespace '${name}' is ambiguous: modules ${found[0].module} and ${found[1].module} both declare it; qualify it, such as float[${found[0].module}.${name}]`);
  return found[0] || null;
};
Interp.prototype.typeUnitSpace = function (u) {
  const ns = this.unitSpace(u.ns, u.module);
  if (!ns) fail("CastError", `unknown unit namespace '${u.ns}'; declare it with unitns ${u.ns} or import a module that declares it`);
  return ns;
};
Interp.prototype.expectedUnit = function () {
  let t = this.expectType;
  while (t && (t.opt || t.arr)) t = t.opt || t.arr;
  if (!t || !t.unit) return null;
  return { ns: this.typeUnitSpace(t.unit), real: t.unit.real };
};
// 100m, 0.32km: the namespace comes from the declared type or the only visible one with the unit.
Interp.prototype.quantityLiteral = function (amount, unit, ns, text) {
  const wanted = this.expectedUnit();
  if (!ns && wanted && wanted.ns.index(unit) >= 0) ns = wanted.ns;
  if (!ns) {
    const spaces = this.unitState().spaces;
    let found = spaces.filter(n => n.visible && n.index(unit) >= 0);
    const own = found.filter(n => n.module === null);
    if (own.length) found = own;
    if (!found.length) {
      const hidden = spaces.find(n => n.index(unit) >= 0);
      fail("CastError", `unknown unit '${unit}' after ${String(text).replace(/[A-Za-z_].*$/, "")}` +
        (hidden ? `; import ${hidden.module}, which declares it` : spaces.length ? "" : "; declare units with unitns and unit, such as `unitns length` and `unit length.m = 1`, or import a unit library such as metric"));
    }
    if (found.length > 1) fail("CastError", `unit '${unit}' is ambiguous: ${found[0].name} and ${found[1].name} both have it`);
    ns = found[0];
  }
  const real = typeof amount === "number" || (wanted && wanted.ns === ns && wanted.real);
  return new Quantity(ns, real ? Number(amount) : amount, ns.index(unit));
};
Interp.prototype.unitRatio = function (q, j) {
  const r = divideRatio(q.ns.factors[q.unit], q.ns.factors[j]);
  return r;
};
Interp.prototype.unitReal = function (q, j) {
  if (q.unit === j) return Number(q.amount);
  const r = this.unitRatio(q, j);
  return r.inexact ? Number(q.amount) * r.value : Number(q.amount) * Number(r.num) / Number(r.den);
};
Interp.prototype.unitWhole = function (q, j) {
  if (q.unit === j) return true;
  const r = this.unitRatio(q, j);
  return !r.inexact && r.den === 1n;
};
Interp.prototype.unitExact = function (q, j) {
  if (q.unit === j) return q.amount;
  if (!this.unitWhole(q, j))
    fail("ValueError", `${this.show(q)} is not a whole number of ${q.ns.units[j]}; use float[${q.ns.name}]`);
  return ck(q.amount * this.unitRatio(q, j).num);
};
Interp.prototype.unitConvert = function (q, j) { return new Quantity(q.ns, this.unitReal(q, j), j); };
// `q` in namespace `ns`, unit `j`, through a `unitconv A = B`; null when none relates them.
Interp.prototype.unitAcross = function (q, ns, j) {
  const across = this.unitState().equiv.get(q.ns.id + "=" + ns.id);
  if (across === undefined) return null;
  return new Quantity(ns, across(Number(q.amount) * q.ns.factors[q.unit].value) / ns.factors[j].value, j);
};
// `x in cm`, `x in time.min`: the unit index, or null when the right side is an ordinary value.
Interp.prototype.unitTarget = function (r, scope, q) {
  let name = null, nsName = null;
  if (r.k === "Ident" && !scope.lookup(r.name)) name = r.name;
  else if (r.k === "Member" && r.e.k === "Ident") {
    const v = scope.lookup(r.e.name) ? scope.get(r.e.name) : undefined;
    if (v === undefined || v instanceof Module) { name = r.name; nsName = r.e.name; }
  }
  if (name === null) return null;
  if (nsName === null || nsName === q.ns.name) {
    const j = q.ns.index(name);
    if (j >= 0) return { ns: q.ns, j };
  }
  const candidates = this.unitState().spaces.filter(n => n.visible && n !== q.ns && n.index(name) >= 0 && (!nsName || n.name === nsName));
  const related = candidates.find(n => this.unitState().equiv.has(q.ns.id + "=" + n.id));
  if (related) return { ns: related, j: related.index(name) };     // 1m in ft
  const other = candidates[0];
  if (other) fail("CastError", `cannot convert ${this.typeName(q)} to ${name}: ${name} is a unit of ${other.name}`);
  if (nsName) fail("CastError", `unit namespace '${nsName}' has no unit '${name}'`);
  return null;
};
Interp.prototype.unitBinary = function (op, a, b) {
  const qa = a instanceof Quantity, qb = b instanceof Quantity;
  if (!qa && !qb) return undefined;
  const comparison = ["==", "!=", "<", "<=", ">", ">="].includes(op);
  const verdict = c => op === "==" ? c === 0 : op === "!=" ? c !== 0 : op === "<" ? c < 0 : op === "<=" ? c <= 0 : op === ">" ? c > 0 : c >= 0;
  const both = `${this.typeName(a)} and ${this.typeName(b)}`;
  if (qa && qb) {
    // 1m + 1ft: the second value in the first one's unit, through `unitconv A = B`
    if (a.ns !== b.ns && (op === "+" || op === "-" || op === "/" || comparison)) {
      const converted = this.unitAcross(b, a.ns, a.unit);
      if (converted) return this.unitBinary(op, new Quantity(a.ns, Number(a.amount), a.unit), converted);
    }
    if (a.ns === b.ns && (op === "+" || op === "-" || op === "%" || op === "/" || comparison)) {
      const j = a.ns.factors[a.unit].value <= b.ns.factors[b.unit].value ? a.unit : b.unit;
      if (op === "/") return this.unitReal(a, j) / this.unitReal(b, j);
      const ints = typeof a.amount === "bigint" && typeof b.amount === "bigint";
      if (op === "%") {       // the remainder in the finer unit, with the dividend's sign
        if (ints) { const x = this.unitExact(a, j), y = this.unitExact(b, j); if (y === 0n) fail("NumericError", "integer division by zero"); return new Quantity(a.ns, x % y, j); }
        return new Quantity(a.ns, this.unitReal(a, j) % this.unitReal(b, j), j);
      }
      if (op === "+" || op === "-") {
        if (ints) { const x = this.unitExact(a, j), y = this.unitExact(b, j); return new Quantity(a.ns, ck(op === "+" ? x + y : x - y), j); }
        const x = this.unitReal(a, j), y = this.unitReal(b, j);
        return new Quantity(a.ns, op === "+" ? x + y : x - y, j);
      }
      let x, y;
      if (ints && this.unitWhole(a, j) && this.unitWhole(b, j)) { x = this.unitExact(a, j); y = this.unitExact(b, j); }
      else { x = this.unitReal(a, j); y = this.unitReal(b, j); }
      return verdict(x < y ? -1 : x > y ? 1 : 0);
    }
    if (op === "==" || op === "!=") return op === "!=";
    if (op === "*" || op === "/") {
      const R = this.unitState().relations;
      let rel = R.get(a.ns.id + op + b.ns.id), x = a, y = b;
      if (!rel && op === "*" && (rel = R.get(b.ns.id + "*" + a.ns.id))) { x = b; y = a; }
      if (!rel) fail("CastError", `no unitconv relates ${a.ns.name} ${op} ${b.ns.name}; declare one, such as unitconv 1${a.ns.name}.${a.ns.units[0]} ${op} 1${b.ns.name}.${b.ns.units[0]} = 1other.unit`);
      const bx = Number(x.amount) * x.ns.factors[x.unit].value, by = Number(y.amount) * y.ns.factors[y.unit].value;
      return new Quantity(rel.ns, (op === "*" ? bx * by : bx / by) * rel.k / rel.ns.factors[rel.unit].value, rel.unit);
    }
    if (a.ns !== b.ns) fail("CastError", `cannot use ${op} on ${both}: they are in different unit namespaces`);
    fail("CastError", `operator ${op} is not defined for quantities; use + - * / % and comparisons`);
  }
  const q = qa ? a : b, n = qa ? b : a;
  if (!isNum(n)) {
    if (op === "==" || op === "!=") return op === "!=";
    fail("CastError", `cannot use ${op} on ${both}`);
  }
  if (op === "*") {
    if (typeof q.amount === "bigint" && typeof n === "bigint") return new Quantity(q.ns, ck(q.amount * n), q.unit);
    return new Quantity(q.ns, Number(q.amount) * Number(n), q.unit);
  }
  if (qa && op === "/") return new Quantity(q.ns, Number(q.amount) / Number(n), q.unit);
  if (qa && op === "//") {
    if (typeof q.amount !== "bigint" || typeof n !== "bigint") fail("CastError", `// divides an int quantity by an int; use / for ${both}`);
    return new Quantity(q.ns, this.arith("//", q.amount, n), q.unit);
  }
  if (op === "+" || op === "-" || comparison)
    fail("CastError", `cannot use ${op} on ${both}; give the number a unit, such as ${typeof n === "number" ? "1.5" : "5"}${q.ns.units[0]}`);
  fail("CastError", `cannot use ${op} on ${both}`);
};

class ExitSig { constructor(code) { this.code = code; } }
class StepLimit {}

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* =========================================================================================
 * CSS selectors (subset used by query / query_all / matches / closest)
 * ========================================================================================= */
function parseSelector(sel) {
  const groups = [];
  let i = 0;
  const s = sel.trim();
  if (!s) fail("SelectorError", "empty selector");
  let cur = [], comb = " ";
  const ws = () => { let had = false; while (/\s/.test(s[i] || "")) { i++; had = true; } return had; };
  const ident = () => { const m = /^-?[A-Za-z_][\w-]*/.exec(s.slice(i)); if (!m) fail("SelectorError", `invalid selector '${sel}'`); i += m[0].length; return m[0]; };
  while (i <= s.length) {
    const comp = { tag: null, ids: [], classes: [], attrs: [], pseudos: [] };
    let any = false;
    for (;;) {
      const c = s[i];
      if (c === "*") { i++; comp.tag = "*"; any = true; }
      else if (c && /[A-Za-z_]/.test(c) && !any) { comp.tag = ident().toLowerCase(); any = true; }
      else if (c === "#") { i++; comp.ids.push(ident()); any = true; }
      else if (c === ".") { i++; comp.classes.push(ident()); any = true; }
      else if (c === "[") {
        const j = s.indexOf("]", i); if (j < 0) fail("SelectorError", `invalid selector '${sel}'`);
        const m = /^\s*([\w-]+)\s*(?:([~^$*|]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]+)))?\s*$/.exec(s.slice(i + 1, j));
        if (!m) fail("SelectorError", `invalid attribute selector in '${sel}'`);
        comp.attrs.push({ name: m[1].toLowerCase(), op: m[2], v: m[3] ?? m[4] ?? m[5] }); i = j + 1; any = true;
      } else if (c === ":") {
        i++; const name = ident(); let arg = null;
        if (s[i] === "(") { let d = 1, j = i + 1; while (j < s.length && d) { if (s[j] === "(") d++; if (s[j] === ")") d--; j++; } arg = s.slice(i + 1, j - 1); i = j; }
        const ok = ["first-child", "last-child", "only-child", "nth-child", "nth-last-child", "first-of-type", "last-of-type", "only-of-type", "nth-of-type", "empty", "not", "checked", "disabled", "enabled"];
        if (!ok.includes(name)) fail("SelectorError", `unsupported pseudo-class ':${name}'`);
        comp.pseudos.push({ name, arg: name === "not" ? parseSelector(arg) : arg }); any = true;
      } else break;
    }
    if (!any) fail("SelectorError", `invalid selector '${sel}'`);
    cur.push({ comb, comp });
    const hadWs = ws();
    if (i >= s.length) { groups.push(cur); break; }
    const c = s[i];
    if (c === ",") { i++; ws(); groups.push(cur); cur = []; comb = " "; continue; }
    if (c === ">" || c === "+" || c === "~") { comb = c; i++; ws(); continue; }
    if (hadWs) { comb = " "; continue; }
    fail("SelectorError", `invalid selector '${sel}'`);
  }
  return groups;
}
function nth(arg, pos) {
  const a = arg.replace(/\s/g, "").toLowerCase();
  if (a === "odd") return pos % 2 === 1;
  if (a === "even") return pos % 2 === 0;
  const m = /^([+-]?\d*)n([+-]\d+)?$/.exec(a);
  if (!m) return pos === parseInt(a, 10);
  const A = m[1] === "" || m[1] === "+" ? 1 : m[1] === "-" ? -1 : parseInt(m[1], 10), B = m[2] ? parseInt(m[2], 10) : 0;
  if (A === 0) return pos === B;
  const n = (pos - B) / A;
  return Number.isInteger(n) && n >= 0;
}
function matchCompound(I, el, c) {
  if (c.tag && c.tag !== "*" && el.tag.toLowerCase() !== c.tag) return false;
  const attr = n => { const v = el.attrs.get(n); return v === undefined || v === false || v === null ? null : v === true ? "" : I.show(v, false); };
  for (const id of c.ids) if (attr("id") !== id) return false;
  const classes = (attr("class") || "").split(/\s+/);
  for (const cl of c.classes) if (!classes.includes(cl)) return false;
  for (const a of c.attrs) {
    const v = attr(a.name);
    if (v === null) return false;
    if (!a.op) continue;
    const ok = { "=": v === a.v, "~=": v.split(/\s+/).includes(a.v), "^=": v.startsWith(a.v), "$=": v.endsWith(a.v), "*=": v.includes(a.v), "|=": v === a.v || v.startsWith(a.v + "-") }[a.op];
    if (!ok) return false;
  }
  for (const p of c.pseudos) {
    const parent = I.namedParent(el);
    const sibs = parent ? I.namedChildren(parent) : [el];
    const idx = sibs.indexOf(el), same = sibs.filter(x => x.tag === el.tag), tidx = same.indexOf(el);
    let ok;
    switch (p.name) {
      case "first-child": ok = idx === 0; break;
      case "last-child": ok = idx === sibs.length - 1; break;
      case "only-child": ok = sibs.length === 1; break;
      case "nth-child": ok = nth(p.arg, idx + 1); break;
      case "nth-last-child": ok = nth(p.arg, sibs.length - idx); break;
      case "first-of-type": ok = tidx === 0; break;
      case "last-of-type": ok = tidx === same.length - 1; break;
      case "only-of-type": ok = same.length === 1; break;
      case "nth-of-type": ok = nth(p.arg, tidx + 1); break;
      case "empty": ok = el.children.length === 0; break;
      case "not": ok = !p.arg.some(g => matchComplex(I, el, g, g.length - 1)); break;
      case "checked": ok = attr("checked") !== null || attr("selected") !== null; break;
      case "disabled": ok = attr("disabled") !== null; break;
      case "enabled": ok = attr("disabled") === null; break;
    }
    if (!ok) return false;
  }
  return true;
}
function matchComplex(I, el, parts, k) {
  if (!matchCompound(I, el, parts[k].comp)) return false;
  if (k === 0) return true;
  const comb = parts[k].comb;
  if (comb === " ") { for (let p = I.namedParent(el); p; p = I.namedParent(p)) if (matchComplex(I, p, parts, k - 1)) return true; return false; }
  if (comb === ">") { const p = I.namedParent(el); return !!p && matchComplex(I, p, parts, k - 1); }
  const parent = I.namedParent(el); if (!parent) return false;
  const sibs = I.namedChildren(parent), idx = sibs.indexOf(el);
  if (comb === "+") return idx > 0 && matchComplex(I, sibs[idx - 1], parts, k - 1);
  for (let j = idx - 1; j >= 0; j--) if (matchComplex(I, sibs[j], parts, k - 1)) return true;
  return false;
}

/* =========================================================================================
 * builtins, methods of built-in values, and modules
 * ========================================================================================= */
Interp.prototype.installBuiltins = function () {
  const I = this, B = new Map();
  const N = (name, fn, typed) => { const n = new Native(name, fn); if (typed) n.typed = typed; B.set(name, n); return n; };
  N("print", args => { I.out(args.map(a => I.show(a, false)).join(" ")); return null; });
  N("input", args => { if (args.length) I.out(I.show(args[0], false)); return I.stdin && I.stdin.length ? I.stdin.shift() : null; });
  N("len", ([v]) => { const p = I.props(v, "length"); if (p === undefined) fail("RuntimeError", `len() of ${I.typeName(v)}`); return p; });
  N("typeof", ([v]) => I.typeName(v));
  // type(x) names a value's type (a quantity's number type); unit(x) and unitns(x) a quantity's unit and namespace
  N("type", ([v]) => v instanceof Quantity ? (typeof v.amount === "bigint" ? "int" : "float") : I.typeName(v));
  N("unit", ([v]) => { if (!(v instanceof Quantity)) fail("CastError", `unit(x) needs a quantity such as 15s, got ${I.typeName(v)}`); return v.ns.units[v.unit]; });
  N("unitns", ([v]) => { if (!(v instanceof Quantity)) fail("CastError", `unitns(x) needs a quantity such as 15s, got ${I.typeName(v)}`); return v.ns.name; });
  for (const t of ["int", "double", "float", "string", "bool", "char", "i8", "i16", "i32", "i64", "u8", "u16", "u32", "u64"]) N(t, ([v]) => I.convert(t, v));
  N("array", ([v]) => v === undefined ? [] : I.toItems(v), (targs, [v]) => v === undefined ? [] : I.castTo({ name: "array", args: targs }, v));
  N("tuple", ([v]) => v === undefined ? new Tuple([]) : new Tuple(I.toItems(v)), (targs, [v]) => I.castTo({ name: "tuple", args: targs }, v === undefined ? [] : v));
  N("set", ([v]) => { const s = new FwSet(); if (v !== undefined) for (const x of I.toItems(v, true)) s.add(I, x); return s; }, (targs, [v]) => I.castTo({ name: "set", args: targs }, v === undefined ? [] : v));
  N("map", ([v]) => v === undefined ? new FwMap() : I.castTo({ name: "map" }, v), (targs, [v]) => I.castTo({ name: "map", args: targs }, v === undefined ? [] : v));
  N("weak", ([v]) => v);
  // deep_copy: everything a value reaches, keeping its shape (shared references and cycles
  // stay shared and cyclic in the copy). Strings, quantities, functions, classes, modules,
  // elements, and instances of classes with a destructor are shared, as in the compiler.
  N("deep_copy", ([v]) => {
    const seen = new Map();
    const copy = x => {
      if (x === null || typeof x !== "object") return x;
      if (seen.has(x)) return seen.get(x);
      if (Array.isArray(x)) {
        const out = []; seen.set(x, out);
        for (const item of x) out.push(copy(item));
        if (x.frozen) out.frozen = true;
        return out;
      }
      if (x instanceof Tuple) { const out = new Tuple([]); seen.set(x, out); for (const item of x.items) out.items.push(copy(item)); return out; }
      if (x instanceof FwMap) {
        const out = new FwMap(); seen.set(x, out);
        for (const [slot, ent] of x.m) out.m.set(slot, { k: copy(ent.k), v: copy(ent.v) });
        out.seq = x.seq; out.frozen = x.frozen;
        return out;
      }
      if (x instanceof FwSet) {
        const out = new FwSet(); seen.set(x, out);
        for (const [slot, ent] of x.m.m) out.m.m.set(slot, { k: copy(ent.k), v: ent.v });
        out.m.seq = x.m.seq; out.frozen = x.frozen;
        return out;
      }
      if (x instanceof Instance) {
        if (mro(x.cls).some(c => c.methods.has("$destroy"))) return x;
        const out = new Instance(x.cls); seen.set(x, out);
        for (const [k, fv] of x.f) out.f.set(k, copy(fv));
        return out;
      }
      if (x instanceof ResultVal) { const out = new ResultVal(x.ok, null); seen.set(x, out); out.v = copy(x.v); return out; }
      if (x instanceof JsonVal) {
        const tree = t => Array.isArray(t) ? t.map(tree) : t && typeof t === "object" ? Object.fromEntries(Object.entries(t).map(([k, e]) => [k, tree(e)])) : t;
        const out = new JsonVal(tree(x.v)); seen.set(x, out); return out;
      }
      return x;
    };
    return copy(v === undefined ? null : v);
  });
  B.set("Result", new Module("Result", new Map([
    ["ok", new Native("Result.ok", ([v]) => new ResultVal(true, v === undefined ? null : v))],
    ["error", new Native("Result.error", ([v]) => new ResultVal(false, v === undefined ? null : v))],
  ])));
  for (const t of ERROR_TYPES) N(t, ([m]) => new FwError(t, m === undefined ? "" : I.show(m, false)));
  this.builtins = B;
  this.modules = makeModules(this);
};

const str = (I, v) => I.show(v, false);
Interp.prototype.props = function (v, name) {
  const I = this;
  if (typeof v === "string") { if (name === "length" || name === "len") return BigInt(strLen(v)); return undefined; }
  if (Array.isArray(v)) { if (name === "length") return BigInt(v.length); return undefined; }
  if (v instanceof Tuple) { if (name === "length") return BigInt(v.items.length); return undefined; }
  if (v instanceof FwMap || v instanceof FwSet) { if (name === "length") return BigInt(v.size); return undefined; }
  if (v instanceof JsonVal) { if (name === "length") return BigInt(Array.isArray(v.v) ? v.v.length : v.v && typeof v.v === "object" ? Object.keys(v.v).length : 0); return undefined; }
  if (v instanceof FwElement) {
    switch (name) {
      case "tag": return v.tag;
      case "text_content": return I.elText(v);
      case "inner_html": return v.children.map(c => typeof c === "string" ? escHtml(c) : I.render(c)).join("");
      case "outer_html": return I.render(v);
      case "id": return v.attrs.has("id") ? str(I, v.attrs.get("id")) : "";
      case "class_name": return v.attrs.has("class") ? str(I, v.attrs.get("class")) : "";
      case "children": return I.namedChildren(v);
      case "attributes": { const m = new FwMap(); for (const [k, x] of v.attrs) if (!(x instanceof FwFunc || x instanceof Bound || x instanceof Native)) m.set(I, k, x === true ? "" : str(I, x)); return m; }
      case "parent": return v.parent || null;
      case "next_sibling": case "previous_sibling": {
        const p = I.namedParent(v); if (!p) return null;
        const sibs = I.namedChildren(p), i = sibs.indexOf(v);
        return sibs[name === "next_sibling" ? i + 1 : i - 1] || null;
      }
    }
    return undefined;
  }
  if (v instanceof Window) { if (name === "title") return v.title; return undefined; }
  return undefined;
};
Interp.prototype.methodOf = function (v, name) {
  const I = this;
  const fn = f => typeof f === "function" ? f : null;
  const callF = (f, ...a) => I.call(f, a);
  const bool = (f, ...a) => { const r = I.call(f, a); if (typeof r !== "boolean") fail("CastError", "callback must return bool"); return r; };
  if (typeof v === "string") {
    const s = v;
    const sub = x => x instanceof FwChar ? String(x) : x;
    return fn({
      upper: () => s.toUpperCase(), lower: () => s.toLowerCase(),
      trim: () => s.trim(), trim_start: () => s.trimStart(), trim_end: () => s.trimEnd(),
      split: ([sep]) => sep === undefined ? s.split(/\s+/).filter(Boolean) : s.split(sub(sep)),
      lines: () => s.split(/\r\n|\r|\n/).filter((x, i, a) => !(i === a.length - 1 && x === "")),
      chars: () => cps(s).map(c => new FwChar(c.codePointAt(0))),
      find: ([x]) => { const i = s.indexOf(sub(x)); return BigInt(i < 0 ? -1 : strLen(s.slice(0, i))); },
      find_last: ([x]) => { const i = s.lastIndexOf(sub(x)); return BigInt(i < 0 ? -1 : strLen(s.slice(0, i))); },
      contains: ([x]) => s.includes(sub(x)), starts_with: ([x]) => s.startsWith(sub(x)), ends_with: ([x]) => s.endsWith(sub(x)),
      count: ([x]) => { x = sub(x); if (!x) return BigInt(strLen(s) + 1); return BigInt(s.split(x).length - 1); },
      replace: ([a, b]) => s.split(sub(a)).join(sub(b)),
      pad_start: ([w, f]) => { const n = Number(w) - strLen(s); return n > 0 ? (sub(f) || " ").repeat(n).slice(0, n) + s : s; },
      pad_end: ([w, f]) => { const n = Number(w) - strLen(s); return n > 0 ? s + (sub(f) || " ").repeat(n).slice(0, n) : s; },
      reverse: () => cps(s).reverse().join(""), repeat: ([n]) => s.repeat(Number(n)), is_empty: () => s.length === 0,
      slice: ([a, b]) => I.slice(s, Number(a), b === undefined ? undefined : Number(b)),
      join: ([seq]) => I.toItems(seq).map(x => str(I, x)).join(s),
      to_string: () => s,
    }[name]);
  }
  if (Array.isArray(v) || v instanceof Tuple) {
    const items = seqItems(v), isArr = Array.isArray(v);
    const mut = f => (...a) => { if (!isArr) fail("RuntimeError", `tuples do not support ${name}`); if (v.frozen) fail("ValueError", "cannot modify a frozen array"); return f(...a); };
    const m = {
      slice: ([a, b]) => I.slice(v, Number(a), b === undefined ? undefined : Number(b)),
      index_of: ([x]) => BigInt(items.findIndex(y => I.eq(y, x))),
      contains: ([x]) => items.some(y => I.eq(y, x)),
      copy: () => isArr ? items.slice() : new Tuple(items.slice()),
      join: ([sep]) => items.map(x => str(I, x)).join(sep === undefined ? "" : sep),
      map: ([f]) => items.map(x => callF(f, x)),
      filter: ([f]) => items.filter(x => bool(f, x)),
      reduce: ([init, f]) => items.reduce((acc, x) => callF(f, acc, x), init),
      any: ([f]) => items.some(x => bool(f, x)),
      all: ([f]) => items.every(x => bool(f, x)),
      each: ([f]) => { items.forEach(x => callF(f, x)); return null; },
      push: mut(([x]) => { items.push(x); return null; }),
      pop: mut(() => { if (!items.length) fail("IndexError", "pop from an empty array"); return items.pop(); }),
      insert: mut(([i, x]) => { const k = Number(i); if (k < 0 || k > items.length) fail("IndexError", "index out of bounds"); items.splice(k, 0, x); return null; }),
      remove_at: mut(([i]) => items.splice(I.idxNum(i, items.length), 1)[0]),
      remove: mut(([x]) => { const k = items.findIndex(y => I.eq(y, x)); if (k < 0) return false; items.splice(k, 1); return true; }),
      clear: mut(() => { items.length = 0; return null; }),
      extend: mut(([o]) => { items.push(...I.toItems(o)); return null; }),
      reverse: mut(() => { items.reverse(); return null; }),
      sort: mut(([less]) => {
        const sorted = items.map((x, i) => [x, i]).sort((a, b) => {
          if (less) { if (bool(less, a[0], b[0])) return -1; if (bool(less, b[0], a[0])) return 1; return a[1] - b[1]; }
          return I.cmp(a[0], b[0]) || a[1] - b[1];
        });
        sorted.forEach(([x], i) => { items[i] = x; });
        return null;
      }),
      freeze: () => { v.frozen = true; return v; },
      is_frozen: () => !!v.frozen,
      to_string: () => I.show(v, false),
    };
    return fn(m[name]);
  }
  if (v instanceof FwMap) return fn({
    keys: () => v.keys(), values: () => v.values(),
    remove: ([k]) => v.remove(I, k), contains: ([k]) => v.has(I, k), has: ([k]) => v.has(I, k),
    get: ([k, d]) => { const e = v.get(I, k); return e ? e.v : d === undefined ? null : d; },
    clear: () => { if (v.frozen) fail("ValueError", "cannot modify a frozen map"); v.m.clear(); return null; },
    items: () => [...v.m.values()].map(e => new Tuple([e.k, e.v])),
    copy: () => { const m = new FwMap(); for (const e of v.m.values()) m.set(I, e.k, e.v); return m; },
    freeze: () => { v.frozen = true; return v; }, is_frozen: () => v.frozen,
  }[name]);
  if (v instanceof FwSet) {
    const mk = arr => { const s = new FwSet(); arr.forEach(x => s.add(I, x)); return s; };
    return fn({
      add: ([x]) => v.add(I, x), remove: ([x]) => v.remove(I, x), contains: ([x]) => v.has(I, x),
      clear: () => { if (v.frozen) fail("ValueError", "cannot modify a frozen set"); v.m.m.clear(); return null; },
      items: () => v.items(),
      union: ([o]) => mk([...v.items(), ...o.items()]),
      intersection: ([o]) => mk(v.items().filter(x => o.has(I, x))),
      difference: ([o]) => mk(v.items().filter(x => !o.has(I, x))),
      is_subset: ([o]) => v.items().every(x => o.has(I, x)),
      copy: () => mk(v.items()), freeze: () => { v.frozen = true; v.m.frozen = true; return v; }, is_frozen: () => v.frozen,
    }[name]);
  }
  if (v instanceof FwElement) {
    const named = () => { if (!v.tag) fail("RuntimeError", "fragments have no attributes"); };
    const tokens = () => (v.attrs.has("class") ? str(I, v.attrs.get("class")) : "").split(/\s+/).filter(Boolean);
    const setTokens = t => { if (t.length) v.attrs.set("class", t.join(" ")); else v.attrs.delete("class"); };
    const checkTok = t => { if (!t || /\s/.test(t)) fail("ValueError", "invalid class token"); };
    return fn({
      query: ([s]) => I.query(v, s, false), query_all: ([s]) => I.query(v, s, true),
      get_by_id: ([id]) => I.descendants(v, []).find(n => n.attrs.get("id") === id) || null,
      matches: ([s]) => parseSelector(s).some(g => matchComplex(I, v, g, g.length - 1)),
      closest: ([s]) => { const gs = parseSelector(s); for (let n = v; n; n = I.namedParent(n)) if (n.tag && gs.some(g => matchComplex(I, n, g, g.length - 1))) return n; return null; },
      get_text: () => I.elText(v), set_text: ([t]) => { I.elSetText(v, t); return null; },
      render: () => I.render(v),
      get_attribute: ([n]) => v.attrs.has(n) ? (v.attrs.get(n) === true ? "" : str(I, v.attrs.get(n))) : null,
      has_attribute: ([n]) => v.attrs.has(n),
      set_attribute: ([n, x]) => { named(); v.attrs.set(n, str(I, x)); return null; },
      remove_attribute: ([n]) => v.attrs.delete(n),
      append: ([x]) => { if (VOID_TAGS.has(v.tag)) fail("RuntimeError", `<${v.tag}> cannot have children`); I.insertValue(v, x); return null; },
      prepend: ([x]) => { const tmp = new FwElement(""); I.insertValue(tmp, x); tmp.children.forEach(c => { if (c instanceof FwElement) c.parent = v; }); v.children.unshift(...tmp.children); return null; },
      remove_child: ([n]) => { const rm = el => { const i = el.children.indexOf(n); if (i >= 0) { el.children.splice(i, 1); n.parent = null; return true; } return el.children.some(c => c instanceof FwElement && !c.tag && rm(c)); }; return rm(v); },
      clear: () => { v.children = []; return null; },
      clone: ([deep]) => cloneEl(v, deep !== false),
      has_class: ([t]) => tokens().includes(t),
      add_class: ([t]) => { named(); checkTok(t); const ts = tokens(); if (ts.includes(t)) return false; ts.push(t); setTokens(ts); return true; },
      remove_class: ([t]) => { named(); const ts = tokens(); const i = ts.indexOf(t); if (i < 0) return false; ts.splice(i, 1); setTokens(ts); return true; },
      toggle_class: ([t]) => { named(); checkTok(t); const ts = tokens(); const i = ts.indexOf(t); if (i < 0) ts.push(t); else ts.splice(i, 1); setTokens(ts); return i < 0; },
      attributes: () => I.props(v, "attributes"), children: () => I.namedChildren(v),
    }[name]);
  }
  if (v instanceof JsonVal) return fn({ to_string: () => JSON.stringify(v.v) }[name]);
  if (v instanceof FwChar) return fn({ upper: () => new FwChar(String(v).toUpperCase().codePointAt(0)), lower: () => new FwChar(String(v).toLowerCase().codePointAt(0)), is_digit: () => /\d/.test(String(v)), is_letter: () => /\p{L}/u.test(String(v)), is_space: () => /\s/.test(String(v)) }[name]);
  if (v instanceof Window) return fn({
    load: ([t]) => { v.tree = t; I.onWindow && I.onWindow(v); return null; },
    run: () => { I.onWindow && I.onWindow(v); I.windows.includes(v) || I.windows.push(v); return null; },
    set_title: ([t]) => { v.title = t; I.onWindow && I.onWindow(v); return null; },
    eval: () => null, bind: () => fail("DesktopError", "JavaScript bindings are not available in flywheel.js"),
    close: () => null,
  }[name]);
  return null;
};
function cloneEl(el, deep) {
  const c = new FwElement(el.tag);
  for (const [k, v] of el.attrs) c.attrs.set(k, v);
  if (deep) c.children = el.children.map(x => { if (typeof x === "string") return x; const y = cloneEl(x, true); y.parent = c; return y; });
  return c;
}

function makeModules(I) {
  const mod = (name, obj) => new Module(name, new Map(Object.entries(obj).map(([k, v]) => [k, typeof v === "function" ? new Native(name + "." + k, v) : v])));
  const num = x => Number(x);
  // math.min, max and clamp take quantities of one namespace too (math.min(3s, 500ms) is 500ms)
  const quantities = (name, vals) => {
    if (!vals.some(v => v instanceof Quantity)) return false;
    for (const v of vals) {
      if (!(v instanceof Quantity)) fail("TypeError", `math.${name} cannot mix ${I.typeName(vals[0])} and ${I.typeName(v)}; give every value a unit`);
      if (v.ns !== vals[0].ns) fail("TypeError", `math.${name} needs quantities of one namespace, not ${I.typeName(vals[0])} and ${I.typeName(v)}`);
    }
    return true;
  };
  const keepType = (vals, f) => vals.every(x => typeof x === "bigint") ? f(vals) : Number(f(vals.map(Number)));
  const math = mod("math", {
    PI: Math.PI, TAU: Math.PI * 2, E: Math.E, INF: Infinity, NAN: NaN,
    sqrt: ([x]) => Math.sqrt(num(x)), sin: ([x]) => Math.sin(num(x)), cos: ([x]) => Math.cos(num(x)), tan: ([x]) => Math.tan(num(x)),
    asin: ([x]) => Math.asin(num(x)), acos: ([x]) => Math.acos(num(x)), atan: ([x]) => Math.atan(num(x)),
    atan2: ([y, x]) => Math.atan2(num(y), num(x)), hypot: ([x, y]) => Math.hypot(num(x), num(y)),
    exp: ([x]) => Math.exp(num(x)), cbrt: ([x]) => Math.cbrt(num(x)), log: ([x, b]) => b === undefined ? Math.log(num(x)) : Math.log(num(x)) / Math.log(num(b)),
    log10: ([x]) => Math.log10(num(x)), log2: ([x]) => Math.log2(num(x)), pow: ([a, b]) => Math.pow(num(a), num(b)),
    floor: ([x]) => Math.floor(num(x)), ceil: ([x]) => Math.ceil(num(x)), trunc: ([x]) => Math.trunc(num(x)),
    round: ([x]) => { const v = num(x); return Math.sign(v) * Math.round(Math.abs(v)); },
    is_nan: ([x]) => Number.isNaN(num(x)), is_finite: ([x]) => Number.isFinite(num(x)),
    abs: ([x]) => x instanceof Quantity ? new Quantity(x.ns, x.amount < 0 ? -x.amount : x.amount, x.unit)
      : typeof x === "bigint" ? ck(x < 0n ? -x : x) : Math.abs(x),
    min: args => quantities("min", args) ? args.reduce((m, x) => I.cmp(x, m) < 0 ? x : m) : keepType(args, a => a.reduce((m, x) => x < m ? x : m)),
    max: args => quantities("max", args) ? args.reduce((m, x) => I.cmp(x, m) > 0 ? x : m) : keepType(args, a => a.reduce((m, x) => x > m ? x : m)),
    clamp: ([x, lo, hi]) => quantities("clamp", [x, lo, hi]) ? (I.cmp(x, lo) < 0 ? lo : I.cmp(x, hi) > 0 ? hi : x)
      : keepType([x, lo, hi], ([a, b, c]) => a < b ? b : a > c ? c : a),
    random: () => I.rng(),
    random_int: ([lo, hi]) => lo + BigInt(Math.floor(I.rng() * Number(hi - lo + 1n))),
    seed: ([n]) => { I.rng = mulberry32(Number(BigInt.asUintN(32, n))); return null; },
    gcd: ([a, b]) => { if (typeof a !== "bigint" || typeof b !== "bigint") fail("TypeError", "math.gcd requires integer arguments"); a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return ck(a); },
    lcm: ([a, b]) => {
      if (typeof a !== "bigint" || typeof b !== "bigint") fail("TypeError", "math.lcm requires integer arguments");
      if (a === 0n || b === 0n) return 0n;
      let x = a < 0n ? -a : a, y = b < 0n ? -b : b, g = x, h = y; while (h) [g, h] = [h, g % h];
      const r = x / g * y; if (r > I64MAX) fail("NumericError", "integer overflow in math.lcm"); return r;
    },
    factorial: ([n]) => {
      if (typeof n !== "bigint") fail("TypeError", "math.factorial requires an integer");
      if (n < 0n) fail("ValueError", "math.factorial requires a non-negative integer");
      if (n > 20n) fail("NumericError", "integer overflow in math.factorial");
      let r = 1n; for (let i = 2n; i <= n; i++) r *= i; return r;
    },
    sign: ([x]) => typeof x === "bigint" ? (x > 0n ? 1n : x < 0n ? -1n : 0n) : (x > 0 ? 1 : x < 0 ? -1 : x),
  });
  // random: the compiler's stdlib/fw/random.fw, on the same generator as math.random
  const rint = (lo, hi) => lo + BigInt(Math.floor(I.rng() * Number(hi - lo + 1n)));
  const shuffleInPlace = items => {
    for (let i = items.length - 1; i > 0; i--) { const j = Number(rint(0n, BigInt(i))); [items[i], items[j]] = [items[j], items[i]]; }
    return items;
  };
  // hot: hot reload belongs to the compiler (flywheel --hot); here it never reloads
  const hot = mod("hot", { reload: () => false, enabled: () => false });
  const random = mod("random", {
    seed: ([n]) => { I.rng = mulberry32(Number(BigInt.asUintN(32, n))); return null; },
    random: () => I.rng(),
    integer: ([lo, hi]) => { if (lo > hi) fail("ValueError", "random.integer requires low <= high"); return rint(lo, hi); },
    below: ([n]) => { if (n <= 0n) fail("ValueError", "random.below requires a positive bound"); return rint(0n, n - 1n); },
    uniform: ([lo, hi]) => { if (lo > hi) fail("ValueError", "random.uniform requires low <= high"); return lo + (hi - lo) * I.rng(); },
    chance: ([p = 0.5]) => { if (p < 0 || p > 1) fail("ValueError", "random.chance requires a probability from 0 to 1"); return I.rng() < p; },
    normal: ([mean = 0, sd = 1]) => {
      if (sd < 0) fail("ValueError", "random.normal requires stddev >= 0");
      const u = 1 - I.rng(), v = I.rng();
      return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
    choice: ([items]) => { if (!items.length) fail("IndexError", "random.choice of an empty array"); return items[Number(rint(0n, BigInt(items.length - 1)))]; },
    weighted: ([items, weights]) => {
      if (!items.length || items.length !== weights.length) fail("ValueError", "random.weighted needs one weight per item and at least one item");
      let total = 0;
      for (const w of weights) { if (w < 0 || !Number.isFinite(w)) fail("ValueError", "random.weighted requires finite, non-negative weights"); total += w; }
      if (total <= 0) fail("ValueError", "random.weighted requires a positive total weight");
      let target = I.rng() * total, last = 0;
      for (let i = 0; i < weights.length; i++) if (weights[i] > 0) { last = i; if (target < weights[i]) return items[i]; target -= weights[i]; }
      return items[last];
    },
    shuffle: ([items]) => { shuffleInPlace(items); return null; },
    shuffled: ([items]) => shuffleInPlace(items.slice()),
    sample: ([items, count]) => {
      if (count < 0n || count > BigInt(items.length)) fail("ValueError", "random.sample count must be from 0 to the array length");
      const pool = items.slice(), out = [];
      for (let i = 0; i < Number(count); i++) { const j = Number(rint(BigInt(i), BigInt(pool.length - 1))); [pool[i], pool[j]] = [pool[j], pool[i]]; out.push(pool[i]); }
      return out;
    },
  });
  const collections = mod("collections", {
    range: ([a, b]) => { let lo = 0n, hi = a; if (b !== undefined) { lo = a; hi = b; } const out = []; if (hi - lo > 10000000n) fail("NumericError", "range too large"); for (let i = lo; i < hi; i++) out.push(i); return out; },
  });
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const pad = (n, w) => String(n).padStart(w || 2, "0");
  const strftime = (secs, pat, local) => {
    const d = new Date(num(secs) * 1000);
    const g = local ? { Y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), H: d.getHours(), M: d.getMinutes(), S: d.getSeconds(), w: d.getDay() }
      : { Y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), H: d.getUTCHours(), M: d.getUTCMinutes(), S: d.getUTCSeconds(), w: d.getUTCDay() };
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    return pat.replace(/%([YmdHMSaAbBjyZ%])/g, (_, c) => ({ Y: g.Y, m: pad(g.m), d: pad(g.d), H: pad(g.H), M: pad(g.M), S: pad(g.S), a: days[g.w].slice(0, 3), A: days[g.w], b: months[g.m - 1].slice(0, 3), B: months[g.m - 1], y: pad(g.Y % 100), Z: local ? "" : "UTC", j: pad(Math.floor((d - new Date(Date.UTC(g.Y, 0, 1))) / 864e5) + 1, 3), "%": "%" }[c]));
  };
  // a duration in seconds: a number, or a time quantity (500ms, delay) converted to seconds
  const seconds = (v, what) => {
    if (!(v instanceof Quantity)) return num(v);
    if (v.ns.name !== "time" || v.ns.index("s") < 0) fail("TypeError", `${what} expects seconds or a time quantity, not ${I.typeName(v)}`);
    return I.unitReal(v, v.ns.index("s"));
  };
  const clock = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  const wait = secs => { const end = clock() + Math.min(Math.max(secs, 0), 2) * 1000; while (clock() < end) { /* busy wait (capped) */ } return null; };
  const time = mod("time", {
    now: () => Date.now() / 1000,
    monotonic: () => ((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0) / 1000,
    sleep: ([s]) => wait(seconds(s, "time.sleep")), delay: ([s]) => wait(seconds(s, "time.delay")),
    sleep_ms: ([ms]) => wait(ms instanceof Quantity ? seconds(ms, "time.sleep_ms") : num(ms) / 1000),
    millis: () => BigInt(Math.floor(((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0))),
    elapsed: ([start]) => ((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0) / 1000 - num(start),
    unix: () => BigInt(Math.floor(Date.now() / 1000)),
    today: () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; },
    clock: () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; },
    timestamp: () => new Date().toISOString().replace(/\.\d+Z$/, "Z"),
    format: ([s, p]) => strftime(s, p || "%Y-%m-%dT%H:%M:%SZ", false),
    format_local: ([s, p]) => strftime(s, p || "%Y-%m-%d %H:%M:%S", true),
    from_date: ([y, mo, d, h, mi, s]) => Date.UTC(num(y), num(mo) - 1, num(d), num(h || 0n), num(mi || 0n), 0) / 1000 + num(s || 0),
  });
  const re = (p, flags) => { try { return new RegExp(p, "u" + (flags || "")); } catch (e) { fail("RegexError", e.message); } };
  const regex = mod("regex", {
    matches: ([p, t]) => re("^(?:" + p + ")$").test(t), contains: ([p, t]) => re(p).test(t),
    find: ([p, t]) => { const m = re(p).exec(t); return m ? m[0] : null; },
    find_all: ([p, t]) => [...t.matchAll(re(p, "g"))].map(m => m[0]),
    groups: ([p, t]) => { const m = re(p).exec(t); return m ? m.slice(1).map(x => x ?? "") : null; },
    replace: ([p, t, r]) => t.replace(re(p, "g"), r),
    split: ([p, t]) => t.split(re(p)),
  });
  const json = mod("json", {
    parse: ([t]) => { try { return new JsonVal(JSON.parse(t)); } catch (e) { fail("JsonError", "invalid JSON: " + e.message); } },
    encode: ([v, indent]) => JSON.stringify(I.toJson(v), null, indent ? Number(indent) : undefined),
    stringify: ([v]) => JSON.stringify(sortKeys(v instanceof JsonVal ? v.v : I.toJson(v))),
    loads: ([t]) => { try { return new JsonVal(JSON.parse(t)); } catch (e) { fail("JsonError", "invalid JSON: " + e.message); } },
    dumps: ([v, indent]) => JSON.stringify(I.toJson(v), null, indent ? Number(indent) : undefined),
    load: ([path]) => {
      const text = hostFile(I, "read", path);
      try { return new JsonVal(JSON.parse(text)); } catch (e) { fail("JsonError", "invalid JSON: " + e.message); }
    },
    dump: ([v, path, indent]) => { hostFile(I, "write", path, JSON.stringify(I.toJson(v), null, indent ? Number(indent) : undefined)); return null; },
    get: ([v, k]) => I.index(v, k), at: ([v, i]) => I.index(v, i),
    has: ([v, k]) => !!(v.v && typeof v.v === "object" && k in v.v),
    length: ([v]) => I.props(v, "length"),
    keys: ([v]) => Object.keys(v.v || {}),
    items: ([v]) => (Array.isArray(v.v) ? v.v : Object.values(v.v || {})).map(x => new JsonVal(x)),
    is_null: ([v]) => v.v === null,
    kind: ([v]) => v.v === null ? "null" : Array.isArray(v.v) ? "array" : typeof v.v === "object" ? "object" : typeof v.v,
    as_string: ([v]) => { if (typeof v.v !== "string") fail("JsonError", "not a string"); return v.v; },
    as_int: ([v]) => { if (typeof v.v !== "number") fail("JsonError", "not a number"); return BigInt(Math.trunc(v.v)); },
    as_double: ([v]) => { if (typeof v.v !== "number") fail("JsonError", "not a number"); return v.v; },
    as_bool: ([v]) => { if (typeof v.v !== "boolean") fail("JsonError", "not a bool"); return v.v; },
  });
  const decode = (t, text) => {
    let data;
    try { data = text instanceof JsonVal ? text.v : JSON.parse(text); } catch (e) { fail("JsonError", "invalid JSON: " + e.message); }
    return t ? I.jsonToValue(data, t, I.global) : new JsonVal(data);
  };
  const dec = new Native("json.decode", ([text]) => decode(I.expectType, text));
  dec.typed = (targs, [text]) => decode(targs[0], text);
  json.members.set("decode", dec);
  const b64 = s => typeof btoa === "function" ? btoa(String.fromCharCode(...new TextEncoder().encode(s))) : Buffer.from(s).toString("base64");
  const unb64 = s => { try { return new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0))); } catch (e) { fail("ValueError", "invalid base64"); } };
  const utf8 = s => new TextEncoder().encode(s);
  const fromBytes = b => { try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch (e) { return String.fromCharCode(...b); } };
  const encoding = mod("encoding", {
    base64_encode: ([s]) => b64(s), base64_decode: ([s]) => unb64(s),
    base64url_encode: ([s]) => b64(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
    base64url_decode: ([s]) => unb64(s.replace(/-/g, "+").replace(/_/g, "/")),
    hex_encode: ([s]) => [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, "0")).join(""),
    hex_decode: ([s]) => new TextDecoder().decode(Uint8Array.from(s.match(/../g) || [], h => parseInt(h, 16))),
    url_encode: ([s]) => encodeURIComponent(s), url_decode: ([s]) => decodeURIComponent(s.replace(/\+/g, " ")),
    // byte helpers: a string's bytes are its UTF-8 encoding; results that are not valid UTF-8 keep
    // each byte as one character (Latin-1), as a JavaScript string cannot hold raw bytes
    byte_length: ([s]) => BigInt(utf8(s).length),
    byte_at: ([s, i]) => { const b = utf8(s); let k = Number(i); if (k < 0) k += b.length; if (k < 0 || k >= b.length) fail("IndexError", `byte index ${i} out of range`); return BigInt(b[k]); },
    byte_slice: ([s, a, z]) => { const b = utf8(s), n = b.length; const at = v => { v = Number(v); v = v < 0 ? v + n : v; return Math.max(0, Math.min(n, v)); }; return fromBytes(b.slice(at(a), z === undefined ? n : at(z))); },
    byte: ([n]) => { const v = Number(n); if (!(v >= 0 && v <= 255)) fail("ValueError", "a byte is 0 to 255"); return String.fromCharCode(v); },
    xor: ([s, k]) => { const b = utf8(s), key = utf8(k); if (!key.length) fail("ValueError", "encoding.xor needs a non-empty key"); return fromBytes(b.map((x, i) => x ^ key[i % key.length])); },
  });
  const uuid = mod("uuid", {
    v4: () => { const b = new Uint8Array(16); (typeof crypto !== "undefined" ? crypto : require("crypto").webcrypto).getRandomValues(b); b[6] = b[6] & 0x0f | 0x40; b[8] = b[8] & 0x3f | 0x80; const h = [...b].map(x => x.toString(16).padStart(2, "0")).join(""); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; },
  });
  const testing = mod("testing", {
    assert: ([c, m]) => { if (c !== true) fail("AssertionError", m || "assertion failed"); return null; },
    assert_equal: ([a, b, m]) => { if (!I.eq(a, b)) fail("AssertionError", m || `expected ${I.show(b, true)}, got ${I.show(a, true)}`); return null; },
    fail: ([m]) => fail("AssertionError", m || "failed"),
  });
  const html = mod("html", {
    render: ([t]) => I.render(t),
    query: ([t, s]) => I.query(t, s, false), query_all: ([t, s]) => I.query(t, s, true),
    get_by_id: ([t, id]) => I.descendants(t, []).find(n => n.attrs.get("id") === id) || null,
    parse: ([t]) => parseHtml(I, t),
  });
  const response = (body, status, type) => { const r = new Instance(RESPONSE); r.f.set("status", status === undefined ? 200n : status); r.f.set("body", body); r.f.set("headers", (() => { const m = new FwMap(); m.set(I, "content-type", type); return m; })()); return r; };
  const web = mod("web", {
    serve: ([route, handler, port]) => { I.routes.push({ route, handler }); return `http://127.0.0.1:${port === undefined ? 8000 : port}${route}`; },
    route: ([method, route, handler, port]) => { if (method === "GET" || method === "*") I.routes.push({ route, handler }); return `http://127.0.0.1:${port === undefined ? 8000 : port}${route}`; },
    html: ([b, s]) => response(b instanceof FwElement ? I.render(b) : str(I, b), s, "text/html; charset=utf-8"),
    text: ([b, s]) => response(str(I, b), s, "text/plain; charset=utf-8"),
    json: ([b, s]) => response(b instanceof JsonVal ? JSON.stringify(b.v) : str(I, b), s, "application/json"),
    redirect: ([u, s]) => response("", s === undefined ? 302n : s, "text/plain"),
    wait: () => null, workers: () => null, static: () => fail("NetworkError", "web.static is not available in flywheel.js"),
    get: () => fail("HttpError", "network requests are not available in flywheel.js"),
    post: () => fail("HttpError", "network requests are not available in flywheel.js"),
    fetch: () => fail("HttpError", "network requests are not available in flywheel.js"),
  });
  const RESPONSE = new FwClass("web.response");
  RESPONSE.ownFields = ["status", "body", "headers"].map(name => ({ name }));
  const desktop = mod("desktop", {
    window: ([title]) => { const w = new Window(title === undefined ? "Flywheel" : title); return w; },
  });
  const os = mod("os", { args: () => I.argv.slice(), env: () => "", exit: ([c]) => { throw new ExitSig(Number(c || 0n)); } });
  // io: text without a newline goes to opts.write, else process.stdout under Node with no opts.print,
  // else it is collected into lines for opts.print
  let partial = "";
  const node = typeof process !== "undefined" && process.stdout && typeof process.stdout.write === "function";
  const write = (text, error) => {
    if (I.opts.write) return I.opts.write(text, error);
    if (!I.opts.print && node) { (error ? process.stderr : process.stdout).write(text); return; }
    if (error) { console.error(text); return; }
    const lines = (partial + text).split("\n");
    partial = lines.pop();
    for (const line of lines) I.out(line);
  };
  const io = mod("io", {
    write: ([t]) => { write(I.show(t, false)); return null; },
    write_line: ([t]) => { write(I.show(t === undefined ? "" : t, false) + "\n"); return null; },
    write_error: ([t]) => { write(I.show(t, false), true); return null; },
    flush: () => { if (partial && !I.opts.write && (I.opts.print || !node)) { I.out(partial); partial = ""; } return null; },
    read_line: () => I.stdin && I.stdin.length ? I.stdin.shift() : null,
    read_all: () => { const rest = I.stdin ? I.stdin.join("\n") : ""; if (I.stdin) I.stdin.length = 0; return rest; },
  });
  // Runs another file in a fresh interpreter and returns its top-level return value as json.value.
  const runFile = (file, args, quiet) => {
    const code = hostFile(I, "read", file, undefined, "ProcessError");
    const child = new Interp(Object.assign({}, I.opts, { args: (args || []).map(String), stdin: undefined }));
    const t = Date.now();
    const r = child.run(code, String(file).split(/[\/\\]/).pop());
    if (r.status !== 0 && !(r.value !== undefined && r.value !== null)) fail("ProcessError", `${file} exited with status ${r.status}`);
    r.ms = Date.now() - t;
    r.interp = child;
    return r;
  };
  const retJson = r => r.value === null || r.value === undefined ? new JsonVal(null) : r.value instanceof FwElement ? new JsonVal(r.interp.render(r.value)) : new JsonVal(I.toJson(r.value));
  const flywheel = mod("flywheel", {
    run: ([file, args]) => retJson(runFile(file, args)),
    debug: ([file, args]) => {
      const r = runFile(file, args), j = retJson(r);
      I.errOut(`[debug] ${r.value === null || r.value === undefined ? "no return value" : "returned " + JSON.stringify(j.v)} in ${r.ms} ms`);
      return j;
    },
    export: ([file, output, args]) => {
      const r = runFile(file, args);
      if (r.value === null || r.value === undefined) fail("ProcessError", `${file} returned no value`);
      const text = typeof r.value === "string" ? r.value : r.value instanceof FwElement ? r.interp.render(r.value) : JSON.stringify(I.toJson(r.value));
      hostFile(I, "write", output, text);
      return retJson(r);
    },
    desktop: () => fail("ProcessError", "flywheel.desktop is not available in flywheel.js; use the playground's app pane or install Flywheel"),
    serve: () => fail("ProcessError", "flywheel.serve is not available in flywheel.js; install Flywheel to serve pages"),
  });
  // whole-file text, under Node only (the browser has no files)
  const fsmod = mod("fs", {
    read: ([p]) => hostFile(I, "read", str(I, p)),
    write: ([p, t]) => { hostFile(I, "write", str(I, p), str(I, t)); return null; },
    exists: ([p]) => { try { hostFile(I, "read", str(I, p)); return true; } catch (e) { if (e instanceof FwThrow) return false; throw e; } },
  });
  return { math, random, collections, time, regex, json, encoding, uuid, testing, html, svg: html, web, desktop, os, io, flywheel, fs: fsmod, hot };
}
// Lenient HTML reader for html.parse: lower-cased names, implicit closes, raw text elements.
function parseHtml(I, text) {
  const root = new FwElement(""), stack = [root];
  const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", copy: "\u00a9", reg: "\u00ae", mdash: "\u2014", ndash: "\u2013", hellip: "\u2026", laquo: "\u00ab", raquo: "\u00bb", trade: "\u2122" };
  const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : named[e.toLowerCase()] ?? m);
  const closesP = new Set("address article aside blockquote div dl fieldset footer form h1 h2 h3 h4 h5 h6 header hr main nav ol p pre section table ul".split(" "));
  const implicit = { li: ["li"], dt: ["dt", "dd"], dd: ["dt", "dd"], tr: ["tr", "td", "th"], td: ["td", "th"], th: ["td", "th"], option: ["option"], p: ["p"] };
  const top = () => stack[stack.length - 1];
  const add = n => { const p = top(); if (n instanceof FwElement) n.parent = p; p.children.push(n); };
  const dropWs = new Set(["html", "head", "table", "tbody", "thead", "tr", "ul", "ol", "dl", "select"]);
  let i = 0;
  while (i < text.length) {
    if (text.startsWith("<!--", i)) { const e = text.indexOf("-->", i + 4); i = e < 0 ? text.length : e + 3; continue; }
    if (text[i] === "<" && (text[i + 1] === "!" || text[i + 1] === "?")) { const e = text.indexOf(">", i); i = e < 0 ? text.length : e + 1; continue; }
    if (text[i] === "<" && text[i + 1] === "/") {
      const m = /^<\/([a-zA-Z][\w:-]*)\s*>/.exec(text.slice(i));
      if (m) {
        const name = m[1].toLowerCase();
        for (let k = stack.length - 1; k > 0; k--) if (stack[k].tag === name) { stack.length = k; break; }
        i += m[0].length; continue;
      }
    }
    if (text[i] === "<" && /[a-zA-Z]/.test(text[i + 1] || "")) {
      const m = /^<([a-zA-Z][\w:-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/.exec(text.slice(i));
      if (m) {
        const tag = m[1].toLowerCase(), el = new FwElement(tag);
        for (const a of m[2].matchAll(/([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) el.attrs.set(a[1].toLowerCase(), decode(a[2] ?? a[3] ?? a[4] ?? ""));
        if (implicit[tag]) while (stack.length > 1 && implicit[tag].includes(top().tag)) stack.pop();
        if (closesP.has(tag)) while (stack.length > 1 && top().tag === "p") stack.pop();
        add(el); i += m[0].length;
        if (VOID_TAGS.has(tag) || m[3]) continue;
        if (["script", "style", "textarea", "title"].includes(tag)) {
          const e = text.toLowerCase().indexOf("</" + tag, i);
          const raw = text.slice(i, e < 0 ? text.length : e);
          if (raw) el.children.push(tag === "textarea" || tag === "title" ? decode(raw) : raw);
          i = e < 0 ? text.length : text.indexOf(">", e) + 1; continue;
        }
        stack.push(el); continue;
      }
    }
    const next = text.indexOf("<", i + 1);
    const chunk = text.slice(i, next < 0 ? text.length : next);
    if (!(dropWs.has(top().tag) && /^\s*$/.test(chunk))) add(decode(chunk));
    i = next < 0 ? text.length : next;
  }
  return root;
}
// File access for json.load / json.dump / flywheel.* : only where Node's fs exists.
function hostFile(I, mode, path, text, errType) {
  let fs = null;
  try { if (typeof process !== "undefined" && process.versions && process.versions.node && typeof require === "function") fs = require("fs"); } catch (e) { fs = null; }
  const type = errType || "FileError";
  if (!fs) fail(type, `files are not available in the browser (flywheel.js): '${path}'`);
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(path)) fail(type, `URLs are not available in flywheel.js: '${path}'`);
  try { return mode === "read" ? fs.readFileSync(path, "utf8") : (fs.writeFileSync(path, text), null); }
  catch (e) { fail(type, `${mode === "read" ? "cannot read" : "cannot write"} '${path}': ${e.code || e.message}`); }
}
function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])]));
  return v;
}

// Articles about errors (https://flywheel.polymorphia.dev/#/errors): name, then messages, a line each.
const ERROR_DOCS = [
/* BEGIN ERROR DOCS */
  "unterminated-string\nunterminated string\nunterminated string*\nunterminated escape",
  "unterminated-interpolation\nunterminated interpolation\nunterminated interpolation*\nunterminated expression",
  "empty-interpolation\nempty interpolation\ninvalid interpolation expression",
  "literal-brace\nliteral '}' must be doubled or set off by whitespace\nliteral '}' must be doubled or set off by whitespace*",
  "string-escape\nunknown string escape\nunknown string escape '*'\ninvalid escape '*'\nincomplete escape\nincomplete escape*",
  "unicode-escape\nexpected \\u{HEX}\nexpected \\u{HEX}*\nincomplete Unicode escape\nincomplete Unicode escape*\ninvalid Unicode escape\ninvalid Unicode escape*\ninvalid escape '\\u'\ninvalid escape '\\u'*",
  "char-literal\ncharacter literals hold exactly one character, such as 'a'\ncharacter literals hold exactly one character, such as 'a'*\ncharacter literals cannot interpolate\nunterminated char literal",
  "invalid-character\ninvalid character\nunexpected character '*'",
  "invalid-utf8\nsource is not valid UTF-8\ninvalid Unicode scalar\ninvalid Unicode scalar*",
  "line-continuation\n'\\' continues a line only at the end of the line\nexpected end of statement, got '\\'",
  "number-literal\nexpected exponent digits\nfloating literal out of range\nmisplaced '_' in number '*'",
  "integer-too-large\ninteger literal exceeds u64 range\ninteger literal * is too large\ninteger literal too large",
  "unclosed-delimiter\nunclosed delimiter\nexpected ')', got end of file\nexpected ']', got end of file\nexpected '}', got end of file",
  "unmatched-delimiter\nunmatched closing delimiter\nexpected end of statement, got ')'\nexpected end of statement, got ']'\nexpected end of statement, got '}'",
  "expected-end-of-statement\nexpected end of statement, got '*'\nexpected end of statement, got *",
  "expected-token\nexpected '*', got '*'\nexpected *, got *\nnot a call\nnot a call*\nexpected '*' to close *",
  "expected-do\nexpected do*\nexpected 'do', got *\n*; assignments need 'do' ... 'end' or { ... }\nexpected a condition*",
  "expected-expression\nexpected expression, got '*'\nexpected an expression, got *\nunexpected *",
  "keyword-as-value\nunexpected keyword '*' in expression\n*, not '*'",
  "expected-name\nexpected identifier\nexpected identifier*\nexpected a name, got *\nexpected '=' after variable name\nexpected a decorator name before 'function' or 'class'*",
  "expected-type\nexpected type\nexpected type*\nexpected a type\nunterminated type parameters",
  "parameter-order\nexpected a parameter name after the type '*' (parameters are written *type name*)",
  "invalid-assignment-target\ninvalid assignment target",
  "dot-assign\n'.=' expects a member after it, such as 'name .= upper()'\n'.=' expects a member after it, such as 'name .= upper()'*",
  "for-parentheses\nuse 'for item in items do'; parentheses are not allowed around the binding\nuse 'for item in items do'; parentheses are not allowed around the binding*",
  "nested-call-parentheses\nnested calls require parentheses around their arguments\nnested calls require parentheses around their arguments*",
  "otherwise-renamed\n'*' was renamed to 'otherwise': write 'a otherwise b'*",
  "conditional-needs-else\n'x if condition' needs 'else': x if condition else y\n'x if condition' needs 'else': x if condition else y*",
  "try-needs-catch\ntry requires catch or finally\ntry requires catch or finally*",
  "catch-name\ncatch expects a plain error name such as \"ValueError\"\ncatch expects a plain error name such as \"ValueError\"*\na catch name must be a plain string\nexpected a plain string",
  "catch-all-last\ncatch-all must be the last catch clause\ncatch-all must be the last catch clause*",
  "throw-with\n'with' expects a message, such as throw BadInput with \"the input is bad\"\n'with' expects a message, such as throw BadInput with \"the input is bad\"*\nexpected 'with' before the message, such as throw \"Name\" with \"message\"\nexpected 'with' before the message, such as throw \"Name\" with \"message\"*\nthrow ... with expects a string message, got *\nthrow ... with expects a string message\nthrow ... with expects an error type or a string name, then a string message*\nthrow ... with expects an error type or a string name",
  "throw-needs-message-field\nthrow ... with needs an error type with a message field; declare one with *\nthrow ... with needs the message field of * to be a string",
  "throw-error-needs-type\nthrow Error with ... needs a specific type; use throw \"Name\" with \"message\" or declare one with *",
  "throw-null\nthrow requires a non-null value\ncannot throw null\nnull and functions cannot be thrown\nthrow needs a non-empty error name\ncatch cannot use void",
  "error-has-message\nerror types already have a message field\nerror types already have a message field*",
  "error-docs\ndocs expects a link in quotes, such as docs \"https://example.com/errors/bad-input\"\ndocs expects a link in quotes, such as docs \"https://example.com/errors/bad-input\"*\nan error type with docs already has a docs field\nan error type with docs already has a docs field*",
  "defer-place\ndefer must be inside a function or block\ndefer must be inside a function or block*\ndefer requires a statement\ndefer requires a statement*",
  "loop-only\n'*' outside a loop\n* requires a loop",
  "inst-removed\n'inst' was removed: write this.*",
  "one-declaration\n'*' declares one variable at a time",
  "slice-brackets-only\na slice with parts left out (xs[a:], xs[:b]) is written only inside brackets\na slice with parts left out (xs[a:], xs[:b]) is written only inside brackets*",
  "expected-index\nexpected an index\nexpected an index*",
  "unreachable\nunreachable statement",
  "unsupported-syntax\nunsupported statement\nunsupported statement '*'\nunsupported expression\nunsupported expression '*'\ninvalid * expression\ninvalid constant tuple index division\nan unexpected *\nthe arguments of *\nnot implemented yet (local modules are not supported)",
  "too-large-for-lite\narray literal too large\nassignment target too deep\nblock too large to jump over\ncomparison chain is too long\ncomparison chain is too long*\nloop body too large\nloops nested too deeply\nstring has too many parts\ntoo many arguments\ntoo many captured variables in one closure\ntoo many constants in one function\ntoo many local variables in one function\ntry statements nested too deeply\ntoo many nested try blocks\ntoo many names*\ntoo many parameters for named arguments",
  "internal-error\ninternal error in generated code: * (line *)\ninternal error in generated unit code: * at line *\ninternal: the prelude has no '*'\ninternal: the prelude is not loaded\nthe prelude (slice) is not loaded\ninvalid bytecode\ninvalid value kind\nnull collection\nnull length\nnegative object size\ninvalid pattern\nflywheel.js internal error: *",
  "undeclared-name\nundeclared identifier '*'\nundeclared identifier '*' (declare it with var or a type)\nundeclared identifier '*'; declarations require var, const, or a type\nassignment to undeclared identifier '*'; use var or an explicit type\nunknown name '*'\nunknown variable '*'",
  "unknown-function\nunknown function '*'\nunknown or unimplemented callable '*'",
  "duplicate-declaration\nduplicate declaration '*'\nduplicate declaration or import '*'\nduplicate function '*'\nduplicate class\nduplicate component\nduplicate component*\n'*' is already declared in this scope\n'*' is declared more than once",
  "const-assign\ncannot assign to const '*'\ncannot assign to constant '*'\nstatic field '*' of * is constant\n'*' declarations cannot be const",
  "computed-assign\ncannot assign into computed value '*'; it follows its expression\ncannot assign to computed value '*'; it follows its expression\na computed value needs an expression: computed T name = expression",
  "when-watch\n* must read a variable or a field, such as `alive` in `when alive do`; parameters and loop variables are not watched",
  "negated-alias\n'*' is a negated alias of '*'; assign it with =\na negated alias needs a different name\na negated alias needs a different name*\nnegated aliases (name/negated) are only for bool*\nnegated aliases need the bool type: *",
  "call-argument-count\n* expects * argument(s)\n* expects  argument(s)\n* expects  arguments\n* expects * arguments\n* expects  to *\n* expects  to\n* expects one key\n* expects a value and an optional base\n* expects an optional bool deep flag\n* expects * to * argument*\n* expects * argument*, got *\n* expects no arguments\nfunction value expects * argument(s)\n* expects one argument\n* expects one value\n* expects at least two values\n* expects end or start,end\n* expects exactly one argument\n* takes one value\n* takes * argument*, got *\n* takes at most * argument*, got *\n* expects * arguments and an optional host\ngc.threshold expects *\n* got * argument*\nwrong number of arguments*\ntoo many arguments to *\ntoo many arguments for *\ntoo many constructor arguments for *",
  "missing-argument\nmissing argument '*'\nmissing argument '*' to *\n* is missing argument '*'\n*.* needs '*'",
  "named-arguments\nnamed arguments (*=...) work in calls of functions, methods, and constructors\n* does not take named arguments\nJava methods have no argument names\n* has no parameter '*'\n* has no parameter '*'*\nnamed arguments (name=value) work in calls of functions, methods, and constructors\n* has no parameter '*')",
  "argument-twice\nargument '*' is given twice",
  "positional-after-named\npositional arguments come before named ones (name=value)\npositional arguments come before named ones (name=value)*",
  "required-after-default\nrequired parameters cannot follow default parameters",
  "not-callable\nvalue of type * is not callable\n* is not callable\ncalled a null function value\ncalling a null value\nthe result of a call",
  "function-value-type\nfunction '*' does not match type *\nconstructor * does not match type *\n* takes * parameter(s)\n* takes the wrong number of parameters\n* expects a function\n* expects a function taking *\nmap expects a function returning a value\nreduce function must return its accumulator type",
  "lambda-parameters\nlambda parameters cannot have defaults\nlambda parameters cannot have defaults*\nlambda parameters cannot be void\nfunction parameters cannot be void",
  "lambda-capture\nlambdas cannot capture '*' because it is a constructor or function reference; use the name directly\ncannot assign to captured variable '*'; lambdas capture copies, so share state through an object or collection",
  "method-value\nmethods cannot be used as function values yet; wrap the call in a lambda\nmethods of struct * cannot be used as function values; wrap the call in a lambda\nmethod requires a receiver\nmodule namespace requires a member name",
  "missing-return\nnon-void function '*' must return on all paths\nnon-void lambda must return on all paths\ninferred non-void function must return on all paths\nnon-void function must return a value\ncannot mix value and bare returns\ninconsistent inferred return types",
  "void-return\nvoid function cannot return a value\nconstructors cannot return a value\n*s cannot return a value",
  "recursive-return-type\nrecursive functions require an explicit 'returns T'",
  "return-place\nreturn is only valid inside a function or at the top level of the main file\nreturn null requires an explicit nullable return type",
  "top-level-return\na top-level return cannot return *\na top-level return of * needs `flywheel --desktop` or `flywheel --serve`; running and `--build` expect an int exit status\ntop-level return expects an int exit status*\nflywheel * expects the program to `return` an element or fragment at top level",
  "decorators\ndecorators apply to functions and classes\ndecorators apply to functions and classes*\ndecorators apply to top-level functions and classes\ndecorators apply to top-level functions and classes*\ngeneric functions cannot be decorated",
  "visibility-place\nvisibility requires a declaration\nvisibility requires a declaration*\nvisibility applies to declarations, not imports\nvisibility applies to declarations, not imports*",
  "argument-no-value\nthis argument has no value\nthem in a module that declares one of them\nprint expects at least one value\ndeclaration needs a concrete non-void type\nthis conversion needs a value\nmatch requires a value",
  "implicit-conversion\ncannot implicitly convert * to *; use an explicit checked cast\ncannot convert * to *\nargument * of * must be *, not *\n* expects *, got *\nexpected string\nexpected *\n*: cannot convert a sequence of * items to a number\ncannot use * as *",
  "error-value\nerror constructor expects a message string\n'*' is not an error type\ntesting.expect_error expects an error type and a function*\ntesting.expect_error needs a function without parameters\ntesting.assert_equal expects actual, expected, and an optional message\ntesting.assert expects *",
  "null-to-non-null\ncannot implicitly convert * to *; check for null, use 'otherwise', or cast explicitly\ncannot assign null to non-nullable *\noperator '*' requires non-null operands; check for null or use 'otherwise'",
  "null-value\ncannot cast null to a non-null type\ncannot cast null to a non-null type (*)\ncannot cast null to *\ncannot use * of null\nmember '*' of a null value\nindexing a null value\ncannot convert null to *\ncannot destructure null\npush to null\nweak reference is null\nDOM operation requires a non-null element or fragment",
  "otherwise-not-nullable\n'otherwise' requires a nullable left operand, not *",
  "type-not-nullable\ntype '*' cannot be nullable\n'?' requires a non-void, non-nullable type",
  "condition-bool\nif condition must be bool (no implicit truthiness)\nwhile condition must be bool\ncondition must be bool, got *\nconditions must be bool, got *\nboolean operators require bool operands\n'not' requires bool (no implicit truthiness)\n'not' needs a bool*\n'and' needs bool operands\n'or' needs bool operands\nthe condition of 'x if condition else y' must be bool*\ncase guard must be bool\nassert requires bool\n'*' needs bools\na bool",
  "callback-bool\ncallback must return bool\nfilter functions must return bool\npredicates must return bool\nsort comparators must return bool\ncomparison operators must return bool\nequality methods must return bool\n*.* must return bool\n*.equals must return bool\n*.contains must return bool for `in`\ncontains must return bool for `in`\nsort expects a function(*, *) returns bool\na function returning bool\n* expects a function returning bool",
  "numeric-operands\noperator '*' requires compatible numeric operands\noperator '*' requires numbers, got * and *\noperator * needs numbers, got * and *\noperator '**' requires numbers, got * and *\nunsupported operand types for *: * and *\nunsupported numeric operator '*'\nunary operator requires a number\ncannot negate *\ncannot add * and *; use string(...) or interpolation\nunknown operator *\nunknown operator '*'\n* requires numeric arguments\n* requires a number\n* requires integer arguments\n* requires an integer\n* expects a number\n* expects an int\n* expects ints\n* needs arguments with a lossless common numeric type\nno lossless common numeric type; use an explicit cast\nthe operator *",
  "char-arithmetic\noperator '*' is not defined for char; convert with int(c) first\nchar() converts an integer code point or a one-character string\nchar() requires a string holding exactly one character\ncannot convert to char\noperator * needs numbers, got char and *\noperator * needs numbers, got * and char\nunsupported operand types for *: char and *\nunsupported operand types for *: * and char",
  "incompatible-comparison\nincompatible equality operands\ncannot compare * and *\ncannot compare * with *\nenums support only == and != with the same enum type\noperator '==' requires compatible numeric operands\noperator '!=' requires compatible numeric operands\noperator '<' requires compatible numeric operands\noperator '<=' requires compatible numeric operands\noperator '>' requires compatible numeric operands\noperator '>=' requires compatible numeric operands",
  "cast-unrelated\ncannot cast * to unrelated type *\n'as' casts between classes and interfaces; use *(value) for other conversions\nunsupported cast source *\npattern type * does not match *\n* can never match *\ntype pattern * requires a class or interface value\nthe conversion *",
  "cast-failed\ncannot cast * to *\nmap cast requires *\nmap casts require *\nmap conversion needs [key, value] pairs\nmap entries must be pairs\nmap literal needs key: value pairs\ncannot convert this value to a map\ntuple cast length mismatch\nscalar cast requires a single-item sequence\ncollection casts expect at most one value\ncast nesting exceeds 128\ncast expects exactly one argument\nnumeric cast requires a number or numeric string\nexpected * items, got *\nexpected a tuple of * items, got *",
  "bool-text\nboolean string must be true, false, 1, or 0\ncannot cast \"*\" to bool\ninvalid bool: \"*\"",
  "branch-types\nthe branches of 'x if condition else y' have different types, * and *\n'x if condition else y' needs a value of a concrete type\n'x if condition else y' needs instances, not class references; call the class to construct one\nthe cases of a match expression have different types*\na match expression needs a value in every case\na match expression with a null case needs the nullable type*",
  "generic-arguments\ngeneric class * needs type arguments, such as *<int>\ngeneric function * needs type arguments to be used as a value, such as *<int>\ncannot infer type parameter * of *; write *<...>(...)\n* expects * type argument(s)\n* needs a type argument, such as *<int>\ntype arguments cannot be void\n*<T> requires one *type\ngeneric collection/Result requires two types",
  "generic-constraint\ntype argument * for * of * does not satisfy '*'\nconstraint * on * must be a class, an interface, numeric, comparable, or hashable",
  "generic-limits\ngeneric instantiation of * is too deeply nested\ngeneric structs are not supported; declare one struct per field type, or use a generic class\nstatic methods of generic classes and generic static methods are not supported",
  "unknown-type\nunknown or unsupported type '*'\nunknown type '*'\nthe initialized global *",
  "used-before-initialized\n'*' is used before it is initialized\nclass * used before its definition\nfield '*' of * is read before it is assigned",
  "format-value\ncannot format value of type *\nformatting nesting exceeds 256\n* *.to_string must return string\n*.to_string must return string\nthe function *",
  "assertion-failed\nassertion failed\nassertion failed: *\nexpected *, but nothing was raised\n*: expected *, got *",
  "class-reference\n'*' is a class reference, not an instance; call it with () to construct one\n'*' is a class reference; call it with () to construct an instance\nclass reference '*' on its own does nothing\na class reference on its own does nothing; call *() to construct\n'*' cannot be used as a constructor\n'*' is a Java class; call it with () to construct an object\ncannot use class as *",
  "unknown-member\ntype '*' has no field '*'\ntype * has no method '*'\nunknown field '*' on *\n* has no field '*'\n* has no member '*'\n* has no method '*'\n* has no static field '*'\nno method '*'\nunknown string method '*'\nunknown set method '*'\n* has no fields; use it as a value",
  "library-object-member\nsqlite.database has execute, query, last_insert_id, and close\nthread.channel has send, receive, try_receive, and close\nthread.mutex has lock, unlock, and try_lock\nthread.task has join and done\nnet.listener has accept, port, address, and close\nnet.socket has send, receive, *\nnet.udp_socket has send_to, *\nio.file has read_line, read_all, lines, write, and close\nhot has reload and enabled\nunknown desktop.window method '*'\nmodule 'desktop' has no member '*'; use desktop.window or desktop.Window\nenum * supports values() and from_name(text)\nenum values have .name and .value\nweak references support get() and alive()\nResult inspection expects no arguments\nquantity has no *",
  "private-member\n'*' is private in module '*'\n'*' is private to module '*'\n* '*' is private to class *\n* '*' is protected: visible only in * and its subclasses",
  "readonly-field\nfield '*' is readonly; it can be set only in the constructor of *\nreadonly applies to fields\nreadonly applies to fields*\ncannot assign to '*' on *\ncannot assign to '*' imported from another module\ncannot assign to '*.*'\ncannot assign to member '*' of *\ncannot assign to *.*\ncannot assign to '*'",
  "this-outside\n'this' is valid only in an instance method\n'this' is only valid inside methods\n'this' used outside a method\noperators cannot be static\noperators cannot be static*",
  "super-use\n'super' is valid only in a method\n'super' used outside a subclass method\nsuper used outside a subclass method\n'super' must be followed by a member, such as super.constructor(...) or super.speak()\n'super' requires a base class; * has none\nsuper.* must be called, such as super.*()\nsuper calls take positional arguments only\nconstructors are called with super.constructor(...)\nconstructors are called with super.constructor(...)*\ntoo many arguments to super.constructor for *\nmissing super.constructor argument for field '*'\nsuper.constructor arguments cannot read 'this'\nsuper.X.* needs a base class X\nbase class * has no method '*'\nno base class of * has a method '*'\nno base class of * has a member '*'\n'*' is not a base class of *",
  "constructor-declaration\nconstructors are declared with constructor(...) ... end, not function init\nconstructors are declared with constructor(...) ... end, not function init*",
  "constructor-fields\nthe constructor must assign required field '*'\nthe constructor must assign required field '*' of *\nthe constructor can return before assigning required field '*'\nthe constructor reads 'this' before assigning required field '*'\nthe constructor uses 'this' before assigning required field '*'\nclass * adds required field '*', so it must define a constructor",
  "missing-field\nmissing required constructor field '*'\nmissing field '*' of struct *\n*(...) is missing required field '*'\n* requires field '*'\ntoo many fields for struct *",
  "destructor-rules\na destructor takes no parameters\na destructor takes no parameters*\ndestructors cannot have access modifiers\ndestructors cannot have access modifiers*",
  "member-modifiers\n'*' applies to class members\n'*' does not apply to *s\n'readonly' does not apply to *s\n'static' does not apply to *s\na member has one access modifier\na member has one access modifier*\nduplicate 'static'\nduplicate 'static'*\ninterface members cannot have modifiers\ninterface members cannot have modifiers*",
  "static-initial-value\nstatic fields need an initial value, such as static int count = 0\nstatic fields need an initial value, such as static int count = 0*",
  "instance-method-on-class\n* is an instance method; call it on an object\nconstructor reference '*' has no instance methods; construct an instance with () first",
  "duplicate-member\nclass * already has a *\nduplicate field '*'\nduplicate static member '*'\nfield '*' is already declared by base class '*'\nbase classes of * both declare a field '*'",
  "override-signature\nmethod '*' overrides * with a different signature\nmethod '*' * different signature*",
  "inheritance-base\nunknown base class '*'\n'*' is not a class; use implements for interfaces\n* can only extend a class\nduplicate base class '*'\ninheritance cycle through '*'\nclass * has an inconsistent base class order (no linearization)",
  "interface-missing-method\nclass * must implement *.*\n'*' is not an interface\nunknown interface '*'\n* can only implement interfaces",
  "interface-members\ninterfaces cannot declare *s\ninterfaces declare only function signatures\ninterfaces declare only function signatures*",
  "interface-construct\ninterface * cannot be constructed",
  "operator-missing\nclass * does not define operator *; declare `function operator *(...)`\nstruct * does not define operator *; declare `function operator *(...)`\n* * does not define operator ..; declare *\nclass * does not define unary minus; declare `function operator -()`\nclass * does not support index assignment; declare *\nclass * cannot be indexed; declare *\n* cannot be sliced; declare `function operator [](slice part)`\n* has no '..<' range; '..<' takes integers, and '..' calls*\nclass *operator ..\nstruct *operator ..\nthe cells between two vectors are a range, a..b, not a:b\n':' makes a slice of two integers, such as 1:5, or calls an operator : that a class or struct declares; got * and *\n* has no operator *",
  "operator-overload\noperator '*' cannot be overloaded",
  "struct-limits\n'*' is a struct; structs cannot be extended\nstructs cannot extend classes or implement interfaces; use a class for that\nstructs cannot declare *\nstructs have no *\nstruct fields are public and assignable; 'readonly' applies to class fields\nstruct field '*' has type *; struct fields are numbers, *\nstruct * contains itself; *\nstruct * cannot be used here\nstruct * does not have the layout of * *",
  "struct-method-copy\na method of struct * works on a copy, so it cannot change '*'; return a new * instead\nstruct methods work on a copy of *; return a new value instead of assigning this.*",
  "temporary-field\ncannot assign to a field of a temporary *; store the struct in a variable, change it, and put it back\na field of a temporary struct cannot be assigned\ncannot assign a field of a temporary or constant *",
  "narrowed-assign\ncannot assign to '*' while it is narrowed by 'is'; use a new variable",
  "weak-reference\nweak expects one reference\nweak<T> requires a non-null reference type such as a class or element\nweak<T> requires one type\nweak expects a reference value*",
  "enum-members\nenum requires at least one member\nenum requires at least one member*\nduplicate enum member '*'\nenum * has no member '*'\nan enum member name",
  "enum-construct\nenum * is constructed through a member, such as *(...)\nenum * cannot be constructed; use one of its members",
  "match-exhaustive\nmatch is not exhaustive (missing *); add an else branch\nno case matched *\nno case matches *",
  "match-cases\nmatch requires at least one case\nmatch requires at least one case*\nexpected the next case or 'end', got '*'",
  "match-expression\na match expression ends with 'else => value'\na match expression ends with 'else => value'*\na match expression's cases are 'case pattern => value'; use a match statement for 'do' blocks\na match expression's cases are 'case pattern => value'; use a match statement for 'do' blocks*",
  "match-pattern\n* has * field(s); the pattern lists *\n*.* has * fields\na tuple of * elements never matches a pattern of *\nan array pattern needs a tuple or array, not *\nnull pattern requires a nullable value\na destructuring pattern cannot match null\n'*' is bound twice in one pattern\npattern has more fields than the value\npattern\npattern*\nMatchError",
  "destructuring\ncannot destructure a tuple of * elements into * names\ncannot destructure * element(s) into * name(s)\ndestructuring needs a tuple or array, not *\ncannot destructure *\nexpected * values, got *",
  "result-type\nResult.ok/error requires an expected Result<T,E> type\nuse Result.ok(value) or Result.error(value)",
  "result-variant\nunwrap of Result.error(*)\nunwrap on an error result\nerror() of an ok Result\nerror() on an ok result\n*called unwrap*\nattempted to unwrap the wrong Result variant",
  "division-by-zero\ninteger division by zero\ndivision by zero",
  "integer-overflow\ninteger overflow\ninteger overflow (*)\ninteger division overflow\ninteger division result out of range\ninteger overflow in math.*\nabs of the minimum integer overflows\ninvalid sleep duration",
  "number-out-of-range\ninteger cast out of range\ninteger cast out of range: * does not fit *\nfloating cast out of range\nfloating cast out of range (*)\nfloating to integer cast out of range\nfloating to integer cast out of range (*)\ninteger out of range '*'\nbigint * does not fit in int\n*is not a Unicode scalar value\ninteger is not a Unicode scalar value\ncharacter code out of range\n* is not a character code",
  "invalid-number-text\ninvalid or out-of-range integer string\ninvalid or out-of-range integer string \"*\"\ninvalid or out-of-range real string\ninvalid or out-of-range real string \"*\"\ninvalid or out-of-range unsigned integer string\ninvalid integer '*'\ninvalid decimal '*'",
  "negative-power\nan integer power needs an exponent of 0 or more; write double(*\nbigint.pow needs a non-negative exponent",
  "negative-count\nrepetition count must be non-negative\nnegative repetition count\ntuple repetition count must be non-negative\nmath.factorial requires a non-negative integer\nplaces must not be negative\ncount() requires a non-empty search string",
  "too-big-size\ncollection repetition size overflow\nstring repetition size overflow\nrange size overflow\nrange is too large\nrange too large\nrange too large for flywheel.js\nrepeated tuple type exceeds 4096 positions\ntuple index overflow",
  "range-integers\nrange endpoints must be integers\nrange endpoints must be int",
  "random-arguments\nrandom_int requires low <= high\nrandom_int: high is below low\nrandom.integer requires low <= high\nrandom.uniform requires low <= high\nrandom.below requires a positive bound\nrandom.chance requires a probability from 0 to 1\nrandom.normal requires stddev >= 0\nrandom.sample count must be from 0 to the array length\nrandom.weighted *\ngenerator.integer requires low <= high\ngenerator.uniform requires low <= high\ngenerator.below requires a positive bound\ngenerator.chance requires a probability from 0 to 1\ngenerator.normal requires stddev >= 0\ngenerator.sample count must be from 0 to the array length\ngenerator.weighted *",
  "format-spec\ninvalid format spec '*'\nformat spec '*' needs digits after '.'\nformat type '*' needs a number\nformat type '*' needs a whole number\nformat '*' needs an integer\nformat width or precision is too large\nprecision is not allowed for integer format '*'\nsign, grouping, and '#' apply to numbers\n',' grouping applies to decimal numbers\nunknown integer format type '*'\nunknown number format type '*'\nunknown * format type '*'\npadding must be exactly one character",
  "vector-components\n<*> takes at most * components\n* has the components *, not '*'\n<*> component '*' must be a number or {expression}, such as *\n<*> is a value and holds no children\n<*> is a value and holds no children*\nunexpected '*' in <*>",
  "matrix-inverse\nmat4.inverted: the matrix cannot be inverted",
  "index-out-of-bounds\nindex out of bounds\narray index out of bounds\nstring index out of bounds\nchild index out of range\nmap index out of bounds\ntuple index out of bounds\nremove_at index out of bounds*\ninsert index out of bounds\ninsert position * out of range for length *\narray changed size during iteration\nbyte index * out of range\n* index * is out of range 0..<*",
  "empty-collection-access\npop from empty array\npop from an empty array\nfirst of an empty sequence\nlast of an empty sequence\nrandom.choice of an empty array\ngenerator.choice of an empty array",
  "index-type\nindex must be int\na slice with an end left out has no numbers of its own; use positions(length)\nsequence indices must be integers\nstring indices must be integers\nslice bounds must be integers\nslice parts are integers, got *\nan integer\nan int",
  "not-indexable\nindexing requires an array, tuple, or map\ncannot index *\ncannot index-assign *\nsets have no index; iterate with one name\ncannot slice *\nslices pick part of a string or an array, not *\nslices pick part of a string or an array, not *; convert it with array(...) first\nexpected a slice, got *\nunsupported operand types for []: * and *",
  "slice-step\na slice step cannot be 0",
  "tuple-index\ntuple indices must be compile-time integers\nheterogeneous tuple repetition needs a constant count; cast to a homogeneous collection first\ntuple length does not match declared type\nheterogeneous collection needs an explicit target element type",
  "key-not-found\nmap key not found\nkey * not found\nno * in *\nno section '*' in *",
  "map-key-type\nmap keys must be integers, bool, char, enum, string, tuples of these, or classes with hash() and equals()\nset elements must be integers, bool, char, enum, string, tuples of these, or classes with hash() and equals()\nclass * is used as a map key or set element, so it must define hash() returns int and equals(* other) returns bool\nhash() must return int\nvalue is not hashable",
  "map-literal\nmaps cannot be repeated because keys must be unique\nmaps cannot be repeated\nonly arrays, tuples, and strings can be repeated\noperator * needs numbers, got map<* and *",
  "empty-collection-type\nempty arrays require an expected array type\nempty maps require an expected map type\nempty collection needs an explicit element type\nempty collection casts need an expected type or explicit type arguments\nempty set() needs an expected type or set<T>()\ncollection item needs a concrete type\ncollection and Result payloads cannot be void\nset() expects *",
  "frozen-collection\ncannot modify a frozen array\ncannot modify a frozen map\ncannot modify a frozen set\ncannot modify a frozen *",
  "immutable-string\nstrings are immutable; build a new string instead\nstrings are immutable\ncannot index-assign string",
  "immutable-tuple\ntuples are immutable; '*' requires an array\n* needs an array; tuples have fixed length\nunknown or unimplemented callable '[*].*'\ntuples do not support *\n[*] has no member '*'",
  "not-iterable\nfor requires an array, tuple, string, map, set, or a class with iterator() or next()\nfor over * requires iterator() or next() returning a nullable value\n* is not iterable\n* is not iterable (define next() or iterator())\ncannot iterate over *\niterator() must return an object with next()\nnext() must return a nullable value such as T?; null ends the loop\niterator loops bind one name\noperator .. used by `for` must return a tuple or an array\niteration",
  "membership\nmembership requires an array, homogeneous tuple, string, map, or a class with contains(x)\nstring membership requires a string or char\nunsupported operand types for in: * and *\n'in' is not supported for *",
  "length-of\nlen expects a string or collection\nlen() of *\nthis JSON value has no length\nlen expects a string or collection*",
  "which-filter\n'which' filters an array, tuple, or set, not *\n'which' filters an array, tuple, or set\n'which' condition must be bool\n'which' condition must be bool, got *\n'which' expects a condition, such as 'which .age >= 18' or 'which > 10'\n'which' expects a condition, such as 'which .age >= 18' or 'which > 10'*",
  "sort-order\nsort() without a comparator requires numbers, chars, bools, or strings*\ncannot sort NaN values\narray changed size while sorting",
  "join-strings\nstring.join expects an array or homogeneous tuple\nfs.join expects path parts\nfs.join expects strings",
  "empty-separator\nsplit separator cannot be empty; use chars() instead\nreplace() requires a non-empty search string",
  "extend-type\nextend expects a sequence of *\npush expects one value\nset.* expects another *",
  "module-not-found\nmodule '*' not found *\nmodule '*' not found at *.fw\ncannot find module file '*'\ncannot read module '*'\ncannot read module\npackage '*' has no module '*'\nmodule '*' is not implemented yet (local modules are not supported)",
  "import-syntax\nimport needs a module name\nimport needs a module name*\nexpected a module name\n'@' (the project root) starts an import name\n'@' (the project root) starts an import name*\nwrite `import @lib.util`, with no '.' after '@'\nwrite `import @lib.util`, with no '.' after '@'*\nwildcard imports need a module name, not a path\nwildcard imports need a module name, not a path*\nwildcard imports cannot have an alias\nwildcard imports cannot have an alias*",
  "import-alias\n'*' is not a valid module name; add `as name`\ncannot name the module imported from \"*\"; add `as name`",
  "import-cycle\nmodule '*' imports itself\nimport cycle: *\n*import cycle*",
  "duplicate-import\nduplicate import '*'\nwildcard import collision for '*'\nwildcard imports both define '*'",
  "module-member\nmodule '*' has no exported name '*'\nmodule '*' has no member '*'\nmodule * has no member '*'*\nflywheel has no function '*' *\nffi has no function '*' *\nexported name '*' is not a component\nhtml has no operation *\ntype 'module:*' has no field '*'",
  "public-import\n`public import` re-exports a whole module: write `public import *.*`\nwrite `public import *.*` to re-export a module's names\nnative module '*' cannot be re-exported\nnative imports cannot be re-exported*",
  "native-import\n* source for '*' not found (searched *\nnative imports cannot be wildcards\nnative imports cannot be wildcards*\nnative wildcard imports are supported only for html and svg\nlibrary modules cannot import files\nlibrary modules cannot import native sources\n* is not in the compiled module\nno importable functions in *\n* holds a main program (*\nJavaScript module '*' not found (imported by *\nJavaScript modules import each other in a circle at *\nimport js needs --web*\n--web would overwrite *\n* source for '*' not found",
  "native-failure\nnative function failed",
  "native-build\ncannot compile * source *\nimporting * needs *on PATH\n* needs `pkg-config` on PATH*\n* needs the `*` *\nunknown directive `flywheel: *\nunknown platform `flywheel(*\n--web needs Emscripten*\n*: --web supports native imports written in C, *\nimporting * needs Linux or macOS*\ncannot run gnustep-config *\ncannot run go: *\ncannot tell the version of go from *\nimport java needs a JDK*\ncannot run javap: *\ncannot load native module *\nnative '*' imports need a C* compiler: *\ncannot compile *",
  "download-failed\ncannot fetch *\ncannot read *://*\n*:// URLs are message streams, not files; *\nunsupported URL scheme '*' *\ndownloading * needs *on PATH",
  "java-import\nimport java * needs --jar (flywheel --jar FILE)\nimport java needs --jar (flywheel --jar FILE)\n'*' is not a Java class name\nJava class '*' not found\nJava class '*' not found in the JDK or on the classpath *\nJava class '*' is abstract\nJava class '*' has no public *\n*' has no public method '*'\n*' has no public static method '*'\nthis value is not a Java object\nthis program does not run in a JVM\nmore than one * fits (*); there is:*\nno * fits (*); there is:*",
  "jar-settings\n'*' cannot be a jar id *\nunknown jar setting '*' *\nclasspath entry * does not exist",
  "jar-native-only\n* needs native code in the jar; use --jar --native (flywheel -jn FILE)\nimport go does not work with --jar*",
  "unknown-unit\nunknown unit '*' after *\nunknown unit '*' after *; *\nunknown unit '*' after *, which declares it\n*' after *; declare units with unitns and unit*\nunit namespace '*' has no unit '*'",
  "unit-namespace\nunknown unit namespace '*'; *\nunknown unit namespace '*' in *; *\nunit namespace '*' has no units; add one, such as unit *.base = 1",
  "ambiguous-unit\nunit '*' is ambiguous: * and * both have it; write *.*\nunit '*' is ambiguous: * and * both have it\nunit namespace '*' is ambiguous: modules * both declare it; *\nunit namespace '*' is ambiguous: modules * and * both declare it; *",
  "unit-mismatch\ncannot convert * to *: they are in different unit namespaces\ncannot use * on *: they are in different unit namespaces\ncannot use * on * and *: they are in different unit namespaces\ncannot convert * to *: * is a unit of *\n* needs quantities of one namespace, not * and *",
  "unit-and-number\ncannot convert * to *; give the number a unit, such as *\ncannot use * on *; give the number a unit, such as *\ncannot use * on * and *; give the number a unit\ncannot use * as *; give the number a unit, such as *\ncannot convert * to *; use .value for the number, or `in` to change its unit\n* cannot mix * and *; give every value a unit\n*(x) needs a quantity such as 15s, got *\n`in` converts a quantity to a unit",
  "quantity-operator\noperator * is not defined for quantities; use *\ncannot use * on *\ncannot use * on * and *\n// divides an int quantity by an int; use / for *\n* with int[*] needs floating point",
  "unit-relation\nno unitconv relates * * *; declare one, such as *",
  "unit-declaration\na unit's factor is a positive number, such as unit time.min = 60 or unit time.ms = 1/1000\na unit's factor is a positive number, such as unit time.min = 60 or unit time.ms = 1/1000*\na unit's factor must be a positive number\na unit's factor must be a positive number*\nduplicate unit '*.*'\nduplicate unit namespace '*'\nunitns takes only a name: write *\nunits apply only to numbers: *[*] is not a type; use a numeric type such as int[*] or float[*]",
  "unitconv-form\nunitconv = relates two different namespaces\nunitconv = relates two different namespaces*\nunitconv already relates *\nunitconv amounts must be positive\nunitconv amounts must be positive*\nunitconv divides *, which another module declares; *\nunitconv expects * or /, or = to relate two namespaces that measure the same thing\nunitconv expects * or /, or = to relate two namespaces that measure the same thing*\nunitconv names units with their namespace, such as 1time.s\nunitconv names units with their namespace, such as 1time.s*\nunitconv needs unit namespaces; declare them with*\nunitconv relates namespaces of other modules; *\nunitconv relates quantities, such as *",
  "inexact-units\n* is not a whole number of *; use float[*]",
  "unknown-tag\nunknown tag '*'\nunknown tag '*'; *\nunknown tag <*>; *\nunknown component <*>",
  "unknown-attribute\nunknown attribute '*' on <*>\nexpected attribute name\nexpected a tag or attribute name\nexpected a tag or attribute name*",
  "attribute-value\nattribute '*' needs a value after '='\nattribute '*' requires a string or number, not *\nboolean attribute '*' requires bool\nunquoted attribute values cannot contain *; quote the value\nunterminated attribute value*\nduplicate attribute '*'\ninvalid markup interpolation",
  "event-attribute\nevent attribute '*' expects JavaScript text, a function() returns void, or a function(string value) returns void",
  "component-attribute\nmissing required component attribute '*'\nmissing component attribute '*'\ncomponent <*> needs attribute '*'\ninconsistent component attribute type for '*'",
  "attr-outside\n'attr' is only valid in component templates\n'attr' is valid only in a component template\n'attr' used outside a component\n'inner' is reserved for component child content",
  "recursive-component\nrecursive component expansion is not supported",
  "void-children\nvoid element <*> cannot have children\nvoid element <*> cannot have text\nvoid HTML elements cannot have children\nvoid component <*> cannot have children\nvoid component * has no children; 'attr inner' is not available\n<*> cannot have children\nmismatched closing tag: expected </*>, got </br>\nexpected </*>, got </br>\nmismatched closing tag: expected </*>, got </hr>\nexpected </*>, got </hr>\nmismatched closing tag: expected </*>, got </img>\nexpected </*>, got </img>\nmismatched closing tag: expected </*>, got </input>\nexpected </*>, got </input>\nmismatched closing tag: expected </*>, got </link>\nexpected </*>, got </link>\nmismatched closing tag: expected </*>, got </meta>\nexpected </*>, got </meta>",
  "markup-not-closed\nunterminated markup literal\nunterminated markup literal*\nunterminated markup literal: <*> is never closed; close it with </*>, or write <* /> *\nmissing closing tag\nmissing closing tag for <*>\nmissing </>\nunterminated <*>\n<*> needs a closing tag </*>; only void tags and components without `attr inner` may leave it out\nmissing </*>",
  "mismatched-tag\nmismatched closing tag: expected </*>, got </*>\nexpected closing '>'\nexpected closing '>'*\nexpected opening tag\nexpected opening tag*\nexpected '/>'\nexpected '/>'*\nexpected '>'\nexpected '>'*\nexpected markup name\nexpected markup name*\nunexpected text after markup\nunexpected text after markup*\nexpected </*>, got </*>",
  "markup-entity\nmarkup '&' must begin an entity (use &amp;)\nmarkup '&' must begin an entity (use &amp;)*\nunknown markup entity '&*;'\ninvalid numeric entity\ninvalid numeric entity*",
  "markup-comment\nunterminated markup comment: expected '*'\nunterminated markup comment: expected '*'*",
  "json-literal\ninvalid JSON in <json> literal: *\nunterminated <json> literal\nunterminated <json> literal: expected </json>",
  "markup-value\nexpected markup node\ninvalid markup child\nappend requires markup or text\nrender expects element or fragment\nremove_child requires an element or fragment reference\n* requires an element or fragment tree\n* requires a tree as its first argument\n* expects * argument(s) after its tree\nhtml.parse expects *\n* expects an element\ncannot cast null to element",
  "markup-nesting\nmarkup is nested too deeply\nmarkup is nested too deeply*\nmarkup nested too deeply\nmarkup children nested too deeply\nDOM child nesting exceeds 256\nDOM clone nesting exceeds 256\nDOM nesting exceeds 256\nDOM text nesting exceeds 256\nDOM traversal limit exceeded\ncyclic markup tree\nmarkup insertion would create a cycle\ncannot insert a node into itself or its descendants",
  "fragment-attributes\nfragments do not have attributes\nfragments have no attributes\nfragments have no attributes (*)",
  "class-token\nclass token must be non-empty and contain no whitespace\nclass tokens cannot be empty\nclass tokens cannot contain whitespace\nclass tokens are strings\ninvalid class token",
  "attribute-name\nattribute name cannot be empty\nattribute names are strings\ninvalid attribute name\ninvalid attribute name \"*\"",
  "selector-syntax\ninvalid selector*\nempty selector\nempty selector group\nselector cannot be empty\ninvalid attribute selector in '*'\nexpected closing ]\nexpected tag, class, ID, or attribute selector\nunclosed attribute string\nunfinished escape\nunsupported attribute operator\nselectors are strings\nexpected a name\nexpected ')'\nexpected '(' after :*\ninvalid attribute selector",
  "selector-unsupported\nunsupported pseudo-class ':*'\nunsupported selector syntax\nexpected an+b expression\ninvalid an+b expression\ninvalid selector*unsupported pseudo-class ':*'\ninvalid selector*unsupported selector syntax\ninvalid selector*an+b expression\ninvalid selector*pseudo-elements are not supported\npseudo-elements are not supported",
  "elements-family\nduplicate tag '*' in element family",
  "file-not-readable\ncannot open file '*'\ncannot read '*'\ncannot read '*': *\ncannot read *\ncannot open *\ncannot read size of '*': *\nread failed\ncannot stat*\nfile operation failed: *\n* '*': *\ncannot open\ncannot read",
  "file-not-writable\ncannot write to file '*'\ncannot append to file '*'\ncannot write '*'\ncannot write '*': *\ncannot write *\ncannot write the return value to *\ncannot open log file '*'\ncannot open log file '*': *\nwrite failed\ncannot write",
  "folder-operation\ncannot create directory '*': *\ncannot list directory '*': *\ncannot remove '*': *\ncannot copy '*': *\ncannot move '*': *\ncannot make absolute '*': *\ncannot determine directory: *\ncannot change directory to*\ncannot create directory\ncannot list\ncannot remove\ncannot copy\ncannot move\ncannot list '*'*",
  "file-closed\nfile '*' is closed\nfile is closed\nexpected io.file",
  "file-mode\nfile mode must be \"r\", \"w\", \"a\", or \"r+\"\ninvalid file mode \"*\"",
  "path-nul\npaths cannot contain NUL bytes",
  "end-of-input\nend of input\ncannot read input\ncannot write input prompt\ncannot write to standard output",
  "process-start\ncannot start process*\ncannot create process pipe*\ncannot run the shell: *\ncannot locate Windows command shell\ncannot read process exit status\ncannot wait for process*\nprocess argument is too long\ncannot run *\ncannot run *: No such file or directory",
  "process-command\na command needs a *\ncommand arguments *\nprocess arguments *\neach process needs a nonempty command\nos.command requires a nonempty *\nos.process requires a nonempty command array\nos.process expects a string[]\nos.start needs a nonempty *\nos.start expects a *\nos.pipeline expects *\nos.pipeline requires at least one command\nos.command expects an array of strings\nshell commands cannot contain NUL characters\ninvalid environment variable name '*'",
  "process-id\nprocess * is not a child of this program\nprocess * was not started by os.start\nos.kill needs a process ID above 0",
  "program-failed\nflywheel --* * failed with status *\n* exited with status *\n* returned no value",
  "json-invalid\ninvalid JSON at byte *\ninvalid JSON at offset *\ninvalid JSON: *\ninvalid JSON value\nJSON number out of range\nduplicate JSON object key '*'\n*invalid \\u escape\n*invalid escape in string\n*nesting is too deep\n*control character in string",
  "json-missing-key\nmissing JSON field '*'\nmissing JSON field '*' for *\nmissing field \"*\" for *\nmissing key \"*\"",
  "json-wrong-type\nexpected JSON *\nnot a bool\nnot a number\nnot a string\nJSON integer out of range or non-integral\nunknown * member \"*\"\nexpected an object for *\nexpected * items*\njson.items needs an array or object\njson.keys needs an object\njson.at needs an array and an int index\njson.get needs an object and a string key\nonly JSON arrays and objects can be iterated\n* expects a json.value\nexpected json.parse result",
  "json-index\nJSON array index out of bounds\nJSON index * out of range\ninvalid JSON index\ncannot index this JSON value with that key",
  "json-encode\njson.encode cannot encode *\ncannot encode *\ncannot encode a cycle\ncannot encode a reference cycle as JSON\ncannot encode a * as JSON\ncannot encode an uninitialized value\nthis value cannot be encoded as JSON\nJSON cannot represent NaN or infinity\nJSON values cannot hold inf or nan ('*')\nJSON nesting exceeds 256\nindent must be an int\nvalue nested too deeply*",
  "json-decode\ncannot decode * from JSON\ncannot decode map keys of type * from JSON object keys\njson.decode needs a target type: declare the result type or write json.decode<T>(text)\njson.decode expects a JSON string or json.value\nfrom_json expects one JSON string\nfrom_name expects *",
  "toml-invalid\nTOML line *: *\n'*' is not an array of tables\nexpected '=' after key*\nexpected '=' in inline table*\nexpected ',' or '}' in inline table*\nexpected ',' or ']' in array*\nexpected ']' after table name*\nexpected a key*\nexpected a value*\nexpected the end of the line*\nkey '*' is already defined\nkey too deep*\ntable '*' is already defined\nunterminated multi-line string*\ninvalid value*\ninvalid value '*'",
  "yaml-invalid\nYAML line *: *\ntabs cannot indent YAML\nonly one YAML document is supported\nunexpected indentation\nunexpected content\nunexpected text after value: '*'\nunknown alias '*'\nunknown escape *\ninvalid escape\n<< merges mappings only\nexpected 'key: value'\nexpected ',' or '*'\nduplicate key '*'",
  "csv-invalid\nCSV row * has * fields; the header has *\nCSV text ends inside a quoted field",
  "xml-invalid\nXML line *: *",
  "cogwheel-entry\ncogwheel entry '*' is not *\nset needs a section, not a selectorAll view\nsave needs a path for a document that was not read from a file\nno section *",
  "regex-invalid\ninvalid regular expression*\nregular expression failed*\nInvalid regular expression*",
  "time-format\n'*' does not match time pattern '*'\n\"*\" does not match the time format \"*\"\ninvalid or too long time format\ninvalid calendar date\ndate is out of range\ntime is out of range\ntime out of range",
  "time-argument\n* expects seconds or a time quantity, not *",
  "encoding-invalid\ninvalid base64\ninvalid base64url\ninvalid base64 character '*'\nbase64 data continues after '='\ntruncated base64 data\ninvalid hex digit\ninvalid hex digit in '*'\nhex text must have an even number of digits\nhex text needs an even number of digits\ninvalid percent escape in '*'\ninvalid percent-encoding",
  "byte-functions\na byte is 0 to 255\na byte is 0 to 255, got *\nencoding.xor needs a non-empty key\nencoding.byte_at expects an int index\nencoding.byte_slice expects int offsets\nbyte count must be in 0..67108864\nsecure random source failed",
  "compressed-data\ncompressed data is truncated\ninvalid compressed data\ncorrupt zip *\ngzip checksum mismatch\nzlib checksum mismatch\nzlib data is truncated\narchive data is truncated\nnot a zip archive\nnot gzip data\nnot zlib data\ninvalid block type in compressed data\ninvalid Huffman code in compressed data\ninvalid code lengths in compressed data\ninvalid distance* in compressed data\ninvalid length code in compressed data\ninvalid repeat in compressed data\nzip entry '*' *\nzip archives over 4 GiB are not supported\ndecompressed data exceeds the size limit",
  "compress-arguments\ncompression level must be in 0..9\ncompress.zip expects *",
  "url-invalid\nURL has no host ('*')\nURL needs a scheme such as https:// ('*')\nunsupported URL scheme '*'\ninvalid IPv6 host in URL '*'\ninvalid text after IPv6 host in URL '*'\ninvalid port in URL '*'",
  "log-level\nunknown log level '*'\nunknown color '*'",
  "command-line-value\n--* expects a number, got '*'\n--* expects a whole number, got '*'\n* expects a number, got '*'\n* expects a whole number, got '*'",
  "command-line-usage\n--* does not take a value\n--* needs a value\n-* needs a value\nmissing *\nunexpected argument '*'\nunknown option -*\nunknown option --*\n--* is required\nunknown command '*'\nhelp\nversion",
  "connection-failed\ncannot connect to *\ncannot resolve '*'\ncannot resolve '*' (error *)\ncannot resolve '*': *\ncannot resolve HTTP host '*'\ncannot read socket address\naccept failed: *\nsend failed: *\nreceive failed: *\nsocket initialization failed\ncannot open UDP on *",
  "http-request-failed\nconnection closed before the response *\nconnection closed inside a chunked body\nconnection failed or timed out while reading the response\nconnection failed while sending the request\ninvalid HTTP status line\ninvalid header '*'\nresponse body is too large\nresponse headers are too large\ntoo many redirects",
  "tls-failed\nTLS handshake with * failed (*)\ncannot create a TLS *\ncannot create TLS context: *\ncannot initialize TLS cryptography (PSA error *)\nno trusted root certificates were found for HTTPS *",
  "tls-certificate\ncannot load TLS certificate '*'\ncannot load TLS private key '*'\nweb.tls expects certificate file, key file, port, and an optional host",
  "socket-closed\nsocket is closed\nexpected a socket\nexpected net.*\nreceive limit must be positive\nset_timeout expects seconds\nsend needs connect(host, port) first; or use send_to\nreply needs a packet received first\na UDP packet holds at most 65507 bytes\nwait expects seconds",
  "port-in-use\ncannot listen on *:*: *\ncannot listen on HTTP socket\ncannot bind HTTP port * on *\nHTTP port * is already bound to *\nHTTP listener wait failed\ncannot create HTTP socket\ncannot determine HTTP address",
  "port-range\nport must be in 0..65535\nHTTP port must be in 0..65535\nport",
  "http-route\nHTTP route must start with '/'\n'*' is only allowed as the last HTTP route segment\nduplicate HTTP route * *\ninvalid HTTP method '*'\nstatic directory '*' does not exist\nweb.static expects route, directory, port, and an optional host",
  "http-handler\nHTTP handler must take no arguments or one web.request and return *\nHTTP handler returned null\nHTTP handler returned an unsupported value\nHTTP status * is outside 100..599\ninvalid HTTP response header '*'\n* expects a body and an optional status\n* headers must be map<string, string>",
  "web-server-state\nweb.wait cannot be called from an HTTP handler\nweb.workers must be called before serving starts\nweb.workers expects 0..1024 threads\nthe page is already being served",
  "http-client-arguments\n* expects url *\n* expects url, body, *\n* expects method, url, *\nflywheel.serve expects an int port",
  "websocket\nwebsocket is closed\nwebsocket message too large\nwebsocket handshake*\nnot a websocket request: *\nwss:// is not supported yet; connect through a TLS proxy\na websocket URL starts with ws://, got '*'",
  "desktop-unavailable\ncannot load desktop backend*\ndesktop backend *\nnative webview failed\ndesktop callback failed\ninvalid desktop event\nexpected desktop.window",
  "desktop-window-arguments\ndesktop.window expects optional title, width, and height\ndesktop.window.* expects *\ndesktop.run expects an array of windows\ndesktop.run needs at least one window\nwindow dimensions must be positive 32-bit integers\nwindow title cannot contain NUL bytes\nwindow HTML cannot contain NUL bytes",
  "desktop-binding\nduplicate binding '*'\nno binding named *\nbinding name must be a JavaScript identifier\nbindings must be added before the window runs\nJavaScript bindings are not available in flywheel.js",
  "desktop-loop\nwindow event loop is already running\na desktop event loop is already running\ndesktop.quit requires a running window",
  "sql-parameters\nSQL parameters must be numbers, bools, strings, or null\nSQL parameters must be numbers, bools, strings, or null; got *\nmore values were given than the SQL has ? parameters\nthe SQL has more ? parameters than values were given\nu64 values cannot be SQL parameters; SQLite integers are signed 64-bit\nsqlite.database.* expects SQL and optional values",
  "database-error\ncannot open database '*': *\ndatabase is closed\nempty SQL statement\nexpected sqlite.database\nnear \"*\": syntax error\nno such table: *\nno such column: *\nUNIQUE constraint failed: *\nNOT NULL constraint failed: *",
  "channel-closed\nsend on a closed channel\nchannel capacity must be non-negative\nchannels cannot carry void\nthread.channel needs an element type: *",
  "spawn-call\nspawn expects a call\n'spawn' expects a function call or a function, such as 'spawn work(5)'\n'spawn' expects a function call or a function, such as 'spawn work(5)'*\nthread.spawn expects a function taking no arguments\na task cannot join itself\nunknown or unimplemented callable 'spawn'\nundeclared identifier 'spawn'*",
  "ffi-signature\nffi signature*\nunknown * type *in ffi signature '*'\nffi.call expects *\nffi.call needs *\nffi.call takes at most 12 arguments\nffi.call argument * must be *\nffi.call passes int, double, bool, and string arguments*\nffi calls take at most *\nffi.* expects * argument(s)\nffi.* expects * to  argument(s)\nffi.symbol needs a library from ffi.open\nffi.symbol expects a symbol name\nffi.open expects a library name",
  "ffi-library\ncannot load library '*'*\nsymbol '*' not found in the library",
  "native-array-argument\nargument * of * cannot take an array of *\nargument * of * needs an array of structs or an int handle\nargument * of * points to other values than the array's\nthis parameter points to *\nthe address of *\na computed address\nthe runtime function *\nthe instruction *\nan unexpected constant",
  "stack-overflow\nstack overflow\nstack overflow (recursion too deep or unbounded)",
  "time-limit\ntime limit exceeded",
  "not-in-flywheel-js\nURLs are not available in flywheel.js: '*'\nfiles are not available in the browser (flywheel.js): '*'\nnetwork requests are not available in flywheel.js\nweb.static is not available in flywheel.js\nnative imports (import *) are not available in flywheel.js; *\nflywheel.desktop is not available in flywheel.js; *\nflywheel.serve is not available in flywheel.js; *\nimporting URLs ('*') is not available in flywheel.js; *\nimporting files ('*') needs files: *\nmodule '*' is not available in flywheel.js; install Flywheel to use it\nmodule '*' not found (searched *flywheel.js cannot load installed packages*\nmodule * has no member '*' in flywheel.js",
  "not-in-web-builds\n* unavailable in a --web program*\na --web program cannot serve HTTP (a page cannot listen for connections)\nreceive on an empty channel would wait forever: *\nsend on a full channel would wait forever: *\nffi is not available in --web builds\nffi needs a 64-bit *",
  "not-in-lite\nbackground processes are not available in Flywheel Lite on Windows\nmodule '*' is not available in Flywheel Lite; use the Flywheel compiler for it\nFlywheel Lite cannot import from URLs (*); download the file and import it by path\nnative '*' imports need the Flywheel compiler; Flywheel Lite builds C and C++\nnative '*' imports need the Flywheel compiler on Windows; *\nthis flywheel-lite is statically linked and cannot load native code; build it from source",
  "type-error\ntype:TypeError\n* is a string*\n* expects a string\na string\na string or char\na one-character string\na number\nan array\nan object\nlen\nweak\n*[] is not a *\n* expects string[]\n* expects zero or one string argument\n* expects an initial value and a function\njson.*",
  "runtime-error\ntype:RuntimeError",
  "value-error\ntype:ValueError",
  "numeric-error\ntype:NumericError",
  "index-error\ntype:IndexError",
  "key-error\ntype:KeyError",
  "cast-error\ntype:CastError",
  "file-error\ntype:FileError",
  "input-error\ntype:InputError",
  "process-error\ntype:ProcessError",
  "json-error\ntype:JsonError",
  "assertion-error\ntype:AssertionError",
  "result-error\ntype:ResultError",
  "selector-error\ntype:SelectorError",
  "regex-error\ntype:RegexError",
  "network-error\ntype:NetworkError",
  "http-error\ntype:HttpError",
  "database-error-type\ntype:DatabaseError",
  "desktop-error\ntype:DesktopError",
  "native-error\ntype:NativeError",
  "compile-error\ntype:compile",
  "uncaught-error\ntype:other",
/* END ERROR DOCS */
];

/* Library modules written in Flywheel, from the compiler's stdlib/fw (tools/sync-libraries.js
 * copies them in): cogwheel. */
const FW_LIBRARIES = {
/* BEGIN LIBRARIES */
  cogwheel: "# Cogwheel: configuration written as Markdown (.cw files).\n#\n# A .cw file is ordinary Markdown. Headings (`#` to `######`) open nested sections named by\n# their text, a quote line with `=` in it (`> name = danny`) is an entry, and everything else is\n# text. Fenced code blocks are text. Reading and writing a file keeps it as written: only the\n# entries you change are rewritten.\n#\n#     import cogwheel\n#     var conf = cogwheel.confile(\"main.cw\")\n#     print conf[\"#Main\"][\"#User Section\"][\">name\"]\n#     print conf.getById(\"User Section\").get(\"name\")\n#     print conf.selectorAll()[\">email\"]\n#\n# See https://github.com/pmorphia/cogwheel for the format.\nimport fs\n\nelements cogwheel_markup\n    cw-doc: *\n    cw-heading: name\n    cw-rawstr: *\n    cw-conf void: key, value\nend\n\n# Markup that builds a document: <cogwheel.cw><cogwheel.heading name=\"Main\">\n# <cogwheel.rawstr>Text</cogwheel.rawstr><cogwheel.conf key=\"name\" value=\"danny\">\n# </cogwheel.heading></cogwheel.cw>. `cogwheel.from_markup` turns it into a node.\ncomponent cw = <cw-doc>{attr inner}</cw-doc>\ncomponent heading = <cw-heading name={attr name}>{attr inner}</cw-heading>\ncomponent rawstr = <cw-rawstr>{attr inner}</cw-rawstr>\ncomponent conf = <cw-conf key={attr key} value={attr value} />\n\n# A part of a document. `kind` is \"document\", \"section\", \"entry\", \"text\", or \"all\" (the view\n# returned by selectorAll, which searches every level).\nclass node\n    string kind\n    # A section's heading text, or an entry's key.\n    string name = \"\"\n    # An entry's value.\n    string value = \"\"\n    # A section's heading level (1 to 6); 0 for the document.\n    int level = 0\n    # The source text of this node itself, with its line breaks: a heading line, an entry\n    # line, or the lines of a text block. Empty for an entry or heading that was changed.\n    string raw = \"\"\n    node[] children = []\n    # The file a document was read from.\n    string file = \"\"\n\n    # `[\"#Name\"]` is the section named Name, `[\">key\"]` (or `[\"key\"]`) the entry key. Missing\n    # parts raise KeyError.\n    function operator [](string selector) returns node\n        var found = this.find(selector)\n        if found == null do\n            throw KeyError(\"no {describe(selector)} in {this.label()}\")\n        end\n        return found\n    end\n\n    # The first match of a selector, or null.\n    function find(string selector) returns node?\n        var want = parse_selector(selector)\n        bool deep = this.kind == \"all\"\n        return search(this.children, want[0], want[1], deep)\n    end\n\n    function has(string selector) returns bool\n        return this.find(selector) != null\n    end\n\n    # Every match of a selector, at this level (or every level, for selectorAll).\n    function find_all(string selector) returns node[]\n        var want = parse_selector(selector)\n        node[] out = []\n        collect(this.children, want[0], want[1], this.kind == \"all\", out)\n        return out\n    end\n\n    # The section with this name at any depth.\n    function getById(string id) returns node\n        var found = search(this.children, \"section\", id.trim(), true)\n        if found == null do\n            throw KeyError(\"no section '{id}' in {this.label()}\")\n        end\n        return found\n    end\n    function get_by_id(string id) returns node\n        return this.getById(id)\n    end\n\n    # A view of this node whose selectors search every level below it.\n    function selectorAll returns node\n        return node(\"all\", this.name, \"\", this.level, \"\", [this])\n    end\n    function selector_all returns node\n        return this.selectorAll()\n    end\n\n    # Entry values. get raises KeyError when the entry is missing.\n    function get(string key) returns string\n        return this[entry_selector(key)].value\n    end\n    function get_or(string key, string fallback) returns string\n        var found = this.find(entry_selector(key))\n        if found == null do\n            return fallback\n        end\n        return found.value\n    end\n    function get_int(string key) returns int\n        var v = this.get(key).replace(\"_\", \"\")\n        try\n            return int(v)\n        catch Error e\n            throw ValueError(\"cogwheel entry '{key}' is not an integer: {v}\")\n        end\n    end\n    function get_float(string key) returns double\n        var v = this.get(key).replace(\"_\", \"\")\n        try\n            return double(v)\n        catch Error e\n            throw ValueError(\"cogwheel entry '{key}' is not a number: {v}\")\n        end\n    end\n    function get_bool(string key) returns bool\n        var v = this.get(key).lower()\n        if v == \"true\" or v == \"yes\" or v == \"on\" or v == \"1\" do\n            return true\n        end\n        if v == \"false\" or v == \"no\" or v == \"off\" or v == \"0\" do\n            return false\n        end\n        throw ValueError(\"cogwheel entry '{key}' is not true or false: {v}\")\n    end\n    # A comma-separated value, optionally in brackets: `> tags = [a, b, c]`.\n    function get_list(string key) returns string[]\n        return split_list(this.get(key))\n    end\n\n    # The sections, entries, and text blocks directly inside this one.\n    function sections returns node[]\n        return this.children.filter(function(node n) => n.kind == \"section\")\n    end\n    function entries returns node[]\n        return this.children.filter(function(node n) => n.kind == \"entry\")\n    end\n    function keys returns string[]\n        return this.entries().map(function(node n) => n.name)\n    end\n    # The text directly in this section (or a text block's own text), without entries.\n    function text returns string\n        if this.kind == \"text\" do\n            return this.raw.trim()\n        end\n        string[] parts = []\n        for child in this.children do\n            if child.kind == \"text\" and child.raw.trim() != \"\" do\n                parts.push(child.raw.trim())\n            end\n        end\n        return \"\\n\\n\".join(parts)\n    end\n\n    # Sets an entry of this section, adding it after the last entry (or the text) when missing.\n    function set(string key, string value) returns node\n        var found = this.find(entry_selector(key))\n        if found != null do\n            var n = found\n            n.value = value\n            n.raw = \"\"\n            return this\n        end\n        if this.kind == \"all\" do\n            throw ValueError(\"set needs a section, not a selectorAll view\")\n        end\n        int at = 0\n        for i, child in this.children do\n            if child.kind == \"section\" do\n                break\n            end\n            at = i + 1\n        end\n        node[] added = [node(\"entry\", key.trim(), value)]\n        this.insert_block(at, added)\n        return this\n    end\n\n    # Adds a subsection at the end of this one and returns it.\n    function add_section(string name) returns node\n        var section = node(\"section\", name.trim(), \"\", min_level(this.level + 1))\n        this.insert_block(this.children.length, [section])\n        return section\n    end\n\n    # Adds a text block (a paragraph) after the entries and text of this section.\n    function add_text(string text) returns node\n        int at = 0\n        for i, child in this.children do\n            if child.kind == \"section\" do\n                break\n            end\n            at = i + 1\n        end\n        this.insert_block(at, [node(\"text\", \"\", \"\", 0, text.trim() + \"\\n\")])\n        return this\n    end\n\n    # Removes the first match of a selector; whether there was one.\n    function remove(string selector) returns bool\n        var want = parse_selector(selector)\n        return remove_from(this, want[0], want[1], this.kind == \"all\")\n    end\n\n    # Every entry at every level, keyed by section path and key: \"Main.User Section.name\".\n    function to_map returns map<string, string>\n        map<string, string> out = {}\n        flatten(this, \"\", out)\n        return out\n    end\n\n    # The .cw text of this node: a document or section as written (with any changes), an\n    # entry's line, a text block's lines.\n    function source returns string\n        string out = \"\"\n        if this.kind == \"all\" do\n            return this.children[0].source()\n        end\n        if this.kind == \"section\" do\n            out = this.raw if this.raw != \"\" else \"#\".repeat(this.level) + \" \" + this.name + \"\\n\"\n        else if this.kind == \"document\" do\n            out = this.raw\n        else if this.kind == \"entry\" do\n            return this.raw if this.raw != \"\" else entry_line(this.name, this.value)\n        else if this.kind == \"text\" do\n            return this.raw\n        end\n        for child in this.children do\n            out += child.source()\n        end\n        return out\n    end\n\n    # Writes a document to a file: the one it was read from when no path is given.\n    function save(string path = \"\") returns void\n        var target = path if path != \"\" else this.file\n        if target == \"\" do\n            throw ValueError(\"save needs a path for a document that was not read from a file\")\n        end\n        fs.write(target, this.source())\n    end\n\n    # An entry formats as its value, a text block as its text, anything else as .cw text.\n    function to_string returns string\n        if this.kind == \"entry\" do\n            return this.value\n        end\n        if this.kind == \"text\" do\n            return this.text()\n        end\n        return this.source()\n    end\n\n    function label returns string\n        if this.kind == \"section\" do\n            return \"section '{this.name}'\"\n        end\n        if this.kind == \"all\" do\n            return this.children[0].label()\n        end\n        if this.file != \"\" do\n            return this.file\n        end\n        return \"the document\"\n    end\n\n    # Inserts nodes at a child position, keeping a blank line between blocks.\n    function insert_block(int at, node[] nodes) returns void\n        node[] before = []\n        node[] after = []\n        for i, child in this.children do\n            if i < at do\n                before.push(child)\n            else do\n                after.push(child)\n            end\n        end\n        bool needs_gap = false\n        if before.length > 0 do\n            var last = before[before.length - 1]\n            needs_gap = not ends_blank(last)\n        else if this.kind == \"section\" do\n            needs_gap = true\n        end\n        if needs_gap and (before.length > 0 or this.kind == \"section\") do\n            before.push(node(\"text\", \"\", \"\", 0, \"\\n\"))\n        end\n        for n in nodes do\n            before.push(n)\n        end\n        if after.length > 0 and not starts_blank(after[0]) do\n            before.push(node(\"text\", \"\", \"\", 0, \"\\n\"))\n        end\n        for n in after do\n            before.push(n)\n        end\n        this.children = before\n    end\nend\n\nprivate function min_level(int level) returns int\n    return level if level <= 6 else 6\nend\n\nprivate function ends_blank(node n) returns bool\n    if n.kind == \"section\" do\n        if n.children.length == 0 do\n            return false\n        end\n        return ends_blank(n.children[n.children.length - 1])\n    end\n    return n.kind == \"text\" and (n.raw.trim() == \"\" or n.raw.ends_with(\"\\n\\n\"))\nend\n\nprivate function starts_blank(node n) returns bool\n    return n.kind == \"text\" and n.raw.lines().length > 0 and n.raw.lines()[0].trim() == \"\"\nend\n\n# \"#Name\" is a section, \">key\" or \"key\" an entry.\nprivate function parse_selector(string selector) returns string[]\n    var s = selector.trim()\n    if s.starts_with(\"#\") do\n        return [\"section\", s.slice(1).trim()]\n    end\n    if s.starts_with(\">\") do\n        return [\"entry\", s.slice(1).trim()]\n    end\n    return [\"entry\", s]\nend\n\nprivate function entry_selector(string key) returns string\n    var k = key.trim()\n    return k if k.starts_with(\">\") else \">\" + k\nend\n\nprivate function describe(string selector) returns string\n    var want = parse_selector(selector)\n    return \"{want[0]} '{want[1]}'\"\nend\n\nprivate function search(node[] nodes, string kind, string name, bool deep) returns node?\n    for n in nodes do\n        if n.kind == kind and n.name == name do\n            return n\n        end\n    end\n    if deep do\n        for n in nodes do\n            if n.kind == \"section\" or n.kind == \"document\" do\n                var found = search(n.children, kind, name, true)\n                if found != null do\n                    return found\n                end\n            end\n        end\n    end\n    return null\nend\n\nprivate function collect(node[] nodes, string kind, string name, bool deep, node[] out) returns void\n    for n in nodes do\n        if n.kind == kind and n.name == name do\n            out.push(n)\n        end\n        if deep and (n.kind == \"section\" or n.kind == \"document\") do\n            collect(n.children, kind, name, true, out)\n        end\n    end\nend\n\nprivate function remove_from(node parent, string kind, string name, bool deep) returns bool\n    for i, n in parent.children do\n        if n.kind == kind and n.name == name do\n            node[] kept = []\n            for j, other in parent.children do\n                if j != i do\n                    kept.push(other)\n                end\n            end\n            parent.children = kept\n            return true\n        end\n    end\n    if deep do\n        for n in parent.children do\n            if (n.kind == \"section\" or n.kind == \"document\") and remove_from(n, kind, name, true) do\n                return true\n            end\n        end\n    end\n    return false\nend\n\nprivate function flatten(node n, string prefix, map<string, string> out) returns void\n    for child in n.children do\n        if child.kind == \"entry\" do\n            out[prefix + child.name] = child.value\n        else if child.kind == \"section\" do\n            flatten(child, prefix + child.name + \".\", out)\n        else if child.kind == \"document\" do\n            flatten(child, prefix, out)\n        end\n    end\nend\n\nprivate function split_list(string value) returns string[]\n    var v = value.trim()\n    if v.starts_with(\"[\") and v.ends_with(\"]\") do\n        v = v.slice(1, v.length - 1)\n    end\n    string[] out = []\n    if v.trim() == \"\" do\n        return out\n    end\n    # split on commas outside quotes\n    string item = \"\"\n    bool quoted = false\n    bool escaped = false\n    for c in v do\n        if escaped do\n            escaped = false\n        else if quoted and c == '\\\\' do\n            escaped = true\n        else if c == '\"' do\n            quoted = not quoted\n        else if c == ',' and not quoted do\n            out.push(unquote(item))\n            item = \"\"\n            continue\n        end\n        item += string(c)\n    end\n    out.push(unquote(item))\n    return out\nend\n\n# A value is written as is, or in double quotes when it has surrounding spaces, quotes, or\n# line breaks: `> greeting = \"  hi\\n\"`.\nfunction quote(string value) returns string\n    bool plain = value == value.trim() and value != \"\" and not value.starts_with(\"\\\"\") and\n        not value.contains(\"\\n\") and not value.contains(\"\\r\")\n    if plain do\n        return value\n    end\n    var escaped = value.replace(\"\\\\\", \"\\\\\\\\\").replace(\"\\\"\", \"\\\\\\\"\").replace(\"\\n\", \"\\\\n\")\n    escaped = escaped.replace(\"\\r\", \"\\\\r\").replace(\"\\t\", \"\\\\t\")\n    return \"\\\"\" + escaped + \"\\\"\"\nend\n\n# The value an entry's text stands for: quoted values have their escapes read.\nfunction unquote(string text) returns string\n    var t = text.trim()\n    if t.length < 2 or not t.starts_with(\"\\\"\") or not t.ends_with(\"\\\"\") do\n        return t\n    end\n    var chars = t.slice(1, t.length - 1).chars()\n    string out = \"\"\n    int i = 0\n    while i < chars.length do\n        var c = chars[i]\n        if c == '\\\\' and i + 1 < chars.length do\n            i += 1\n            var e = chars[i]\n            if e == 'n' do\n                out += \"\\n\"\n            else if e == 't' do\n                out += \"\\t\"\n            else if e == 'r' do\n                out += \"\\r\"\n            else do\n                out += string(e)\n            end\n        else do\n            out += string(c)\n        end\n        i += 1\n    end\n    return out\nend\n\nprivate function entry_line(string key, string value) returns string\n    return \"> {key} = {quote(value)}\\n\"\nend\n\n# The heading level and text of a line (`## Name`), or level 0.\nprivate function heading_of(string line) returns string[]\n    var t = line.trim_start()\n    if line.length - t.length > 3 or not t.starts_with(\"#\") do\n        return [\"0\", \"\"]\n    end\n    int level = 0\n    while level < t.length and t[level] == '#' do\n        level += 1\n    end\n    if level > 6 or (level < t.length and t[level] != ' ' and t[level] != '\\t') do\n        return [\"0\", \"\"]\n    end\n    var name = t.slice(level).trim()\n    # an optional closing sequence: `## Name ##`\n    var stripped = name\n    while stripped.ends_with(\"#\") do\n        stripped = stripped.slice(0, stripped.length - 1)\n    end\n    if stripped == \"\" or stripped.ends_with(\" \") or stripped.ends_with(\"\\t\") do\n        name = stripped.trim()\n    end\n    return [string(level), name]\nend\n\n# The key and value of an entry line (`> key = value`), or an empty key.\nprivate function entry_of(string line) returns string[]\n    var t = line.trim_start()\n    if line.length - t.length > 3 or not t.starts_with(\">\") do\n        return [\"\", \"\"]\n    end\n    var body = t.slice(1)\n    var eq = body.find(\"=\")\n    if eq < 0 do\n        return [\"\", \"\"]\n    end\n    var key = body.slice(0, eq).trim()\n    if key == \"\" do\n        return [\"\", \"\"]\n    end\n    return [key, unquote(body.slice(eq + 1))]\nend\n\n# The fence a line opens or closes (``` or ~~~, three or more), or \"\".\nprivate function fence_of(string line) returns string\n    var t = line.trim_start()\n    if line.length - t.length > 3 do\n        return \"\"\n    end\n    for mark in [\"`\", \"~\"] do\n        if t.starts_with(mark.repeat(3)) do\n            int n = 0\n            while n < t.length and string(t[n]) == mark do\n                n += 1\n            end\n            return mark.repeat(n)\n        end\n    end\n    return \"\"\nend\n\nprivate function split_lines(string text) returns string[]\n    # lines with their line breaks, so the source joins back exactly\n    string[] out = []\n    string current = \"\"\n    for c in text do\n        current += string(c)\n        if c == '\\n' do\n            out.push(current)\n            current = \"\"\n        end\n    end\n    if current != \"\" do\n        out.push(current)\n    end\n    return out\nend\n\n# Reads .cw text.\nfunction parse(string text) returns node\n    var doc = node(\"document\")\n    node[] stack = [doc]\n    string block = \"\"\n    string fence = \"\"\n    var body = text\n    if body.starts_with(\"\\u{FEFF}\") do\n        # kept as the document's own raw text, so it is written back\n        doc.raw = \"\\u{FEFF}\"\n        body = body.slice(1)\n    end\n    for line in split_lines(body) do\n        var bare = line.replace(\"\\r\", \"\").replace(\"\\n\", \"\")\n        if fence != \"\" do\n            block += line\n            var f = fence_of(bare)\n            if f != \"\" and f.starts_with(fence) and bare.trim() == f do\n                fence = \"\"\n            end\n            continue\n        end\n        var f = fence_of(bare)\n        if f != \"\" do\n            fence = f\n            block += line\n            continue\n        end\n        var h = heading_of(bare)\n        var e = entry_of(bare)\n        if h[0] == \"0\" and e[0] == \"\" do\n            block += line\n            continue\n        end\n        var top = stack[stack.length - 1]\n        if block != \"\" do\n            top.children.push(node(\"text\", \"\", \"\", 0, block))\n            block = \"\"\n        end\n        if h[0] != \"0\" do\n            var level = int(h[0])\n            while stack.length > 1 and stack[stack.length - 1].level >= level do\n                stack.pop()\n            end\n            var section = node(\"section\", h[1], \"\", level, line)\n            stack[stack.length - 1].children.push(section)\n            stack.push(section)\n        else do\n            top.children.push(node(\"entry\", e[0], e[1], 0, line))\n        end\n    end\n    if block != \"\" do\n        stack[stack.length - 1].children.push(node(\"text\", \"\", \"\", 0, block))\n    end\n    return doc\nend\n\n# Reads a .cw file.\nfunction confile(string path) returns node\n    var doc = parse(fs.read(path))\n    doc.file = path\n    return doc\nend\n\nprivate function markup_source(element e, int depth) returns string\n    if e.tag == \"cw-heading\" do\n        var out = \"#\".repeat(min_level(depth + 1)) + \" \" + (e.get_attribute(\"name\") otherwise \"\") + \"\\n\\n\"\n        for child in e.children do\n            out += markup_source(child, depth + 1)\n        end\n        return out\n    end\n    if e.tag == \"cw-rawstr\" do\n        return e.text_content.trim() + \"\\n\\n\"\n    end\n    if e.tag == \"cw-conf\" do\n        return entry_line(e.get_attribute(\"key\") otherwise \"\", e.get_attribute(\"value\") otherwise \"\") + \"\\n\"\n    end\n    string out = \"\"\n    for child in e.children do\n        out += markup_source(child, depth)\n    end\n    return out\nend\n\n# The .cw text of <cogwheel.cw> markup.\nfunction render(element e) returns string\n    return markup_source(e, 0).trim_end() + \"\\n\"\nend\n\n# A document from <cogwheel.cw> markup.\nfunction from_markup(element e) returns node\n    return parse(render(e))\nend\n",
  random: "# Pseudo-random numbers, choices, shuffles, and samples.\n# Built on the math module's per-thread generator, so random.seed and math.seed set the same\n# sequence. Not for secrets: use crypto.random_bytes, crypto.token, or crypto.random_int.\nimport math\n\n# Makes the sequence repeatable from `n`.\nfunction seed(int n)\n    math.seed(n)\nend\n\n# A double in [0, 1).\nfunction random returns double\n    return math.random()\nend\n\n# An integer in the inclusive range [low, high].\nfunction integer(int low, int high) returns int\n    if low > high do\n        throw ValueError(\"random.integer requires low <= high\")\n    end\n    return math.random_int(low, high)\nend\n\n# An integer in [0, n), for picking an index.\nfunction below(int n) returns int\n    if n <= 0 do\n        throw ValueError(\"random.below requires a positive bound\")\n    end\n    return math.random_int(0, n - 1)\nend\n\n# A double in [low, high).\nfunction uniform(double low, double high) returns double\n    if low > high do\n        throw ValueError(\"random.uniform requires low <= high\")\n    end\n    return low + (high - low) * math.random()\nend\n\n# true with probability p (0 to 1).\nfunction chance(double p = 0.5) returns bool\n    if p < 0.0 or p > 1.0 do\n        throw ValueError(\"random.chance requires a probability from 0 to 1\")\n    end\n    return math.random() < p\nend\n\n# A normally distributed double (Box-Muller).\nfunction normal(double mean = 0.0, double stddev = 1.0) returns double\n    if stddev < 0.0 do\n        throw ValueError(\"random.normal requires stddev >= 0\")\n    end\n    var u = 1.0 - math.random()\n    var v = math.random()\n    return mean + stddev * math.sqrt(-2.0 * math.log(u)) * math.cos(2.0 * math.PI * v)\nend\n\n# One item, uniformly.\nfunction choice<T>(T[] items) returns T\n    if items.length == 0 do\n        throw IndexError(\"random.choice of an empty array\")\n    end\n    return items[math.random_int(0, items.length - 1)]\nend\n\n# One item, with probability proportional to its weight.\nfunction weighted<T>(T[] items, double[] weights) returns T\n    if items.length == 0 or items.length != weights.length do\n        throw ValueError(\"random.weighted needs one weight per item and at least one item\")\n    end\n    var total = 0.0\n    for w in weights do\n        if w < 0.0 or not math.is_finite(w) do\n            throw ValueError(\"random.weighted requires finite, non-negative weights\")\n        end\n        total += w\n    end\n    if total <= 0.0 do\n        throw ValueError(\"random.weighted requires a positive total weight\")\n    end\n    var target = math.random() * total\n    var last = 0\n    for i, w in weights do\n        if w > 0.0 do\n            last = i\n            if target < w do\n                return items[i]\n            end\n            target -= w\n        end\n    end\n    return items[last]\nend\n\n# Shuffles the array in place (Fisher-Yates).\nfunction shuffle<T>(T[] items)\n    var i = items.length - 1\n    while i > 0 do\n        var j = math.random_int(0, i)\n        var held = items[i]\n        items[i] = items[j]\n        items[j] = held\n        i -= 1\n    end\nend\n\n# A shuffled copy; the array is unchanged.\nfunction shuffled<T>(T[] items) returns T[]\n    var out = items.copy()\n    shuffle(out)\n    return out\nend\n\n# `count` items from distinct positions, in random order.\nfunction sample<T>(T[] items, int count) returns T[]\n    if count < 0 or count > items.length do\n        throw ValueError(\"random.sample count must be from 0 to the array length\")\n    end\n    var pool = items.copy()\n    T[] out = []\n    for i in 0..<count do\n        var j = math.random_int(i, pool.length - 1)\n        var held = pool[i]\n        pool[i] = pool[j]\n        pool[j] = held\n        out.push(pool[i])\n    end\n    return out\nend\n\n# A generator with its own state, for simulations that must replay exactly: give each one a\n# seed and nothing else (including the module's functions above) moves its sequence. Two\n# generators made from the same seed produce the same numbers on every Flywheel flavor.\n# Its state is plain fields, so `deep_copy` of a game state saves the generator with it and\n# restoring the copy replays the same numbers.\n#\n#     var rng = random.generator(42)\n#     var damage = rng.integer(8, 12)\n#\n# The algorithm is MRG32k3a (L'Ecuyer, 1999): period about 2^191, and every step is integer\n# arithmetic whose products stay below 2^53.\nclass generator\n    int s10 = 0\n    int s11 = 0\n    int s12 = 0\n    int s20 = 0\n    int s21 = 0\n    int s22 = 0\n\n    constructor(int seed = 0)\n        this.reseed(seed)\n    end\n\n    # Restarts the sequence from `seed`, as if the generator were new.\n    function reseed(int seed)\n        var h = seed % 2147483647\n        if h < 0 do\n            h += 2147483647\n        end\n        if h == 0 do\n            h = 20170921\n        end\n        int[] states = []\n        for i in 0..<6 do\n            h = h * 48271 % 2147483647\n            states.push(h)\n        end\n        this.s10 = states[0]\n        this.s11 = states[1]\n        this.s12 = states[2]\n        this.s20 = states[3]\n        this.s21 = states[4]\n        this.s22 = states[5]\n        for i in 0..<8 do\n            this.step()\n        end\n    end\n\n    # The next raw value, an integer in [1, 4294967087].\n    function step() returns int\n        var p1 = (1403580 * this.s11 - 810728 * this.s10) % 4294967087\n        if p1 < 0 do\n            p1 += 4294967087\n        end\n        this.s10 = this.s11\n        this.s11 = this.s12\n        this.s12 = p1\n        var p2 = (527612 * this.s22 - 1370589 * this.s20) % 4294944443\n        if p2 < 0 do\n            p2 += 4294944443\n        end\n        this.s20 = this.s21\n        this.s21 = this.s22\n        this.s22 = p2\n        if p1 > p2 do\n            return p1 - p2\n        end\n        return p1 - p2 + 4294967087\n    end\n\n    # A double in [0, 1).\n    function random() returns double\n        return double(this.step() - 1) / 4294967087.0\n    end\n\n    # An integer in the inclusive range [low, high].\n    function integer(int low, int high) returns int\n        if low > high do\n            throw ValueError(\"generator.integer requires low <= high\")\n        end\n        var span = high - low + 1\n        if span > 0 and span <= 4294967087 do\n            return low + int(math.floor(double(this.step() - 1) / 4294967087.0 * double(span)))\n        end\n        # A wider range: 53 random bits from two steps.\n        var bits = math.floor(this.random() * 4294967296.0) * 2097152.0 + math.floor(this.random() * 2097152.0)\n        return low + int(math.floor(bits / 9007199254740992.0 * (double(high) - double(low) + 1.0)))\n    end\n\n    # An integer in [0, n), for picking an index.\n    function below(int n) returns int\n        if n <= 0 do\n            throw ValueError(\"generator.below requires a positive bound\")\n        end\n        return this.integer(0, n - 1)\n    end\n\n    # A double in [low, high).\n    function uniform(double low, double high) returns double\n        if low > high do\n            throw ValueError(\"generator.uniform requires low <= high\")\n        end\n        return low + (high - low) * this.random()\n    end\n\n    # true with probability p (0 to 1).\n    function chance(double p = 0.5) returns bool\n        if p < 0.0 or p > 1.0 do\n            throw ValueError(\"generator.chance requires a probability from 0 to 1\")\n        end\n        return this.random() < p\n    end\n\n    # A normally distributed double (Box-Muller).\n    function normal(double mean = 0.0, double stddev = 1.0) returns double\n        if stddev < 0.0 do\n            throw ValueError(\"generator.normal requires stddev >= 0\")\n        end\n        var u = 1.0 - this.random()\n        var v = this.random()\n        return mean + stddev * math.sqrt(-2.0 * math.log(u)) * math.cos(2.0 * math.PI * v)\n    end\n\n    # One item, uniformly.\n    function choice<T>(T[] items) returns T\n        if items.length == 0 do\n            throw IndexError(\"generator.choice of an empty array\")\n        end\n        return items[this.below(items.length)]\n    end\n\n    # One item, with probability proportional to its weight.\n    function weighted<T>(T[] items, double[] weights) returns T\n        if items.length == 0 or items.length != weights.length do\n            throw ValueError(\"generator.weighted needs one weight per item and at least one item\")\n        end\n        var total = 0.0\n        for w in weights do\n            if w < 0.0 or not math.is_finite(w) do\n                throw ValueError(\"generator.weighted requires finite, non-negative weights\")\n            end\n            total += w\n        end\n        if total <= 0.0 do\n            throw ValueError(\"generator.weighted requires a positive total weight\")\n        end\n        var target = this.random() * total\n        var last = 0\n        for i, w in weights do\n            if w > 0.0 do\n                last = i\n                if target < w do\n                    return items[i]\n                end\n                target -= w\n            end\n        end\n        return items[last]\n    end\n\n    # Shuffles the array in place (Fisher-Yates).\n    function shuffle<T>(T[] items)\n        var i = items.length - 1\n        while i > 0 do\n            var j = this.integer(0, i)\n            var held = items[i]\n            items[i] = items[j]\n            items[j] = held\n            i -= 1\n        end\n    end\n\n    # A shuffled copy; the array is unchanged.\n    function shuffled<T>(T[] items) returns T[]\n        var out = items.copy()\n        this.shuffle(out)\n        return out\n    end\n\n    # `count` items from distinct positions, in random order.\n    function sample<T>(T[] items, int count) returns T[]\n        if count < 0 or count > items.length do\n            throw ValueError(\"generator.sample count must be from 0 to the array length\")\n        end\n        var pool = items.copy()\n        T[] out = []\n        for i in 0..<count do\n            var j = this.integer(i, pool.length - 1)\n            var held = pool[i]\n            pool[i] = pool[j]\n            pool[j] = held\n            out.push(pool[i])\n        end\n        return out\n    end\n\n    # A second generator at the same point in the sequence; the two then move independently.\n    function copy() returns generator\n        var other = generator(0)\n        other.s10 = this.s10\n        other.s11 = this.s11\n        other.s12 = this.s12\n        other.s20 = this.s20\n        other.s21 = this.s21\n        other.s22 = this.s22\n        return other\n    end\nend\n",
  _prelude: "# The built-in vector2, vector3, vector4, and slice types. Every program sees these names without\n# an import, unless it declares or imports something with the same name itself.\n#\n#     var spawn = vector3(1, 2.5, 3)            # or vector3(x=1, y=2.5, z=3), <vector3 x=1 y=2.5 z=3>,\n#                                               # or <vector3 1 2.5 3>\n#     spawn .= up()                             # spawn = spawn.up(): vector3(1, 3, 3)\n#     print \"hello\"[1:4], [1, 2, 3, 4][::-1]    # ell [4, 3, 2, 1]\n#     for p in <vector2 x=0 y=0>..<vector2 x=2 y=1> run print p\n#\n# Vector components are doubles: positions, directions, grid cells, and steps alike. y points up\n# (north), x right (east), z forward, and w ana. Methods return a new vector; `v .= right(2)`\n# moves v itself.\nimport math\n\n# Marks a slice end left out in a subscript (`xs[2:]`); see slice.positions.\nprivate const int OPEN = -9223372036854775807 - 1\nprivate const double EPSILON = 0.000000001\nprivate const double DEGREES = math.PI / 180\n\nprivate function sign_of(double n) returns double\n    if n > 0 do\n        return 1\n    end\n    return -1 if n < 0 else 0\nend\nprivate function absolute(double n) returns double\n    return -n if n < 0 else n\nend\n\n# The points from `a` to `b`, both included, one unit step at a time (a last, shorter step when\n# the distance left is a fraction): each step moves along the axis with the most distance left,\n# the later axis first on a tie (w, z, y, then x).\nprivate function steps(double[] a, double[] b) returns double[][]\n    double[][] out = [a.copy()]\n    var at = a.copy()\n    while true do\n        int axis = -1\n        double most = 0\n        for i in 0..<at.length do\n            var left = absolute(b[i] - at[i])\n            if left > 0 and left >= most do\n                most = left\n                axis = i\n            end\n        end\n        if axis < 0 do\n            return out\n        end\n        var gap = b[axis] - at[axis]\n        at[axis] = b[axis] if absolute(gap) <= 1 else at[axis] + sign_of(gap)\n        out.push(at.copy())\n    end\n    return out\nend\n\n# A component as printed: adding 0.0 turns -0 (from `-v` or `turned_left()`) into 0.\nprivate function shown(double n) returns string\n    return \"{n + 0.0}\"\nend\n\nprivate function axis_value(string kind, double[] values, int i) returns double\n    if i < 0 or i >= values.length do\n        throw IndexError(\"{kind} index {i} is out of range 0..<{values.length}\")\n    end\n    return values[i]\nend\n\n# A position or direction in 2D, in doubles: <vector2 x=1 y=2>.\nstruct vector2\n    double x = 0\n    double y = 0\n\n    function up(double n = 1) returns vector2\n        return vector2(this.x, this.y + n)\n    end\n    function down(double n = 1) returns vector2\n        return vector2(this.x, this.y - n)\n    end\n    function left(double n = 1) returns vector2\n        return vector2(this.x - n, this.y)\n    end\n    function right(double n = 1) returns vector2\n        return vector2(this.x + n, this.y)\n    end\n    function north(double n = 1) returns vector2\n        return this.up(n)\n    end\n    function south(double n = 1) returns vector2\n        return this.down(n)\n    end\n    function west(double n = 1) returns vector2\n        return this.left(n)\n    end\n    function east(double n = 1) returns vector2\n        return this.right(n)\n    end\n    function movex(double n = 1) returns vector2\n        return vector2(this.x + n, this.y)\n    end\n    function movey(double n = 1) returns vector2\n        return vector2(this.x, this.y + n)\n    end\n\n    function operator +(vector2 other) returns vector2\n        return vector2(this.x + other.x, this.y + other.y)\n    end\n    function operator -(vector2 other) returns vector2\n        return vector2(this.x - other.x, this.y - other.y)\n    end\n    function operator -() returns vector2\n        return vector2(-this.x, -this.y)\n    end\n    function operator *(double k) returns vector2\n        return vector2(this.x * k, this.y * k)\n    end\n    function operator //(double k) returns vector2\n        return vector2(this.x // k, this.y // k)\n    end\n    function operator /(double k) returns vector2\n        return vector2(this.x / k, this.y / k)\n    end\n    function operator [](int i) returns double\n        return axis_value(\"vector2\", this.to_array(), i)\n    end\n    # Every cell from this vector to `to`, both included: <vector2 x=0 y=0>..<vector2 x=1 y=1> is\n    # (<vector2 x=0 y=0>, <vector2 x=0 y=1>, <vector2 x=1 y=1>).\n    function operator ..(vector2 to) returns tuple<vector2>\n        vector2[] out = []\n        for p in steps(this.to_array(), to.to_array()) do\n            out.push(vector2(p[0], p[1]))\n        end\n        return tuple<vector2>(out)\n    end\n\n    # Each component multiplied by the other's.\n    function scaled(vector2 other) returns vector2\n        return vector2(this.x * other.x, this.y * other.y)\n    end\n    function dot(vector2 other) returns double\n        return this.x * other.x + this.y * other.y\n    end\n    function length() returns double\n        return math.sqrt(this.dot(this))\n    end\n    function length_squared() returns double\n        return this.dot(this)\n    end\n    function distance(vector2 other) returns double\n        return (other - this).length()\n    end\n    # Steps between the two along the grid (taxicab distance).\n    function manhattan(vector2 other) returns double\n        return absolute(other.x - this.x) + absolute(other.y - this.y)\n    end\n    # The largest difference on any axis: king moves on a chessboard.\n    function chebyshev(vector2 other) returns double\n        return math.max(absolute(other.x - this.x), absolute(other.y - this.y))\n    end\n    function abs() returns vector2\n        return vector2(absolute(this.x), absolute(this.y))\n    end\n    # -1, 0, or 1 on each axis: the direction of each step toward this vector.\n    function sign() returns vector2\n        return vector2(sign_of(this.x), sign_of(this.y))\n    end\n    function min(vector2 other) returns vector2\n        return vector2(math.min(this.x, other.x), math.min(this.y, other.y))\n    end\n    function max(vector2 other) returns vector2\n        return vector2(math.max(this.x, other.x), math.max(this.y, other.y))\n    end\n    function clamp(vector2 low, vector2 high) returns vector2\n        return this.max(low).min(high)\n    end\n    # The same direction with length 1 (a zero vector stays zero).\n    function normalized() returns vector2\n        var size = this.length()\n        if size < EPSILON do\n            return vector2()\n        end\n        return this / size\n    end\n    # The point a fraction `t` of the way to `to` (0 is this, 1 is `to`).\n    function lerp(vector2 to, double t) returns vector2\n        return this + (to - this) * t\n    end\n    # At most `step` closer to `to`.\n    function toward(vector2 to, double step) returns vector2\n        var delta = to - this\n        var gap = delta.length()\n        if gap <= step or gap < EPSILON do\n            return to\n        end\n        return this + delta * (step / gap)\n    end\n    # The vector cut down to at most `limit` long.\n    function limited(double limit) returns vector2\n        var size = this.length()\n        if size <= limit or size < EPSILON do\n            return this\n        end\n        return this * (limit / size)\n    end\n    # Bounced off a surface with this unit normal.\n    function reflected(vector2 normal) returns vector2\n        return this - normal * (2 * this.dot(normal))\n    end\n    # The angle between the two directions, in degrees (0 to 180).\n    function angle_to(vector2 other) returns double\n        var sizes = this.length() * other.length()\n        if sizes < EPSILON do\n            return 0\n        end\n        return math.acos(math.clamp(this.dot(other) / sizes, -1.0, 1.0)) / DEGREES\n    end\n    # The z of the 3D cross product: positive when `other` is counterclockwise from this (y up).\n    function cross(vector2 other) returns double\n        return this.x * other.y - this.y * other.x\n    end\n    # The direction in degrees, counterclockwise from +x with y up (clockwise when y points down).\n    function angle() returns double\n        return math.atan2(this.y, this.x) / DEGREES\n    end\n    # Turned by `degrees` around the origin, counterclockwise with y up (clockwise when y points\n    # down), as angle() counts.\n    function rotated(double degrees) returns vector2\n        var a = degrees * DEGREES\n        var c = math.cos(a)\n        var s = math.sin(a)\n        return vector2(this.x * c - this.y * s, this.x * s + this.y * c)\n    end\n    # The unit vector at an angle in degrees: from_angle(v.angle()) points the way v does.\n    static function from_angle(double degrees) returns vector2\n        var a = degrees * DEGREES\n        return vector2(math.cos(a), math.sin(a))\n    end\n    # The cells one step away along each axis: right, left, up, down.\n    function neighbors() returns vector2[]\n        return [this.right(), this.left(), this.up(), this.down()]\n    end\n    # A quarter turn counterclockwise (y up), around the origin.\n    function turned_left() returns vector2\n        return vector2(-this.y, this.x)\n    end\n    function turned_right() returns vector2\n        return vector2(this.y, -this.x)\n    end\n    function extend(double z = 0) returns vector3\n        return vector3(this.x, this.y, z)\n    end\n    function to_array() returns double[]\n        return [this.x, this.y]\n    end\n    function to_string() returns string\n        return \"<vector2 x={shown(this.x)} y={shown(this.y)}>\"\n    end\nend\n\n# A position or direction in 3D, in doubles: <vector3 x=1 y=2 z=3>. y is up, z forward.\nstruct vector3\n    double x = 0\n    double y = 0\n    double z = 0\n\n    function up(double n = 1) returns vector3\n        return vector3(this.x, this.y + n, this.z)\n    end\n    function down(double n = 1) returns vector3\n        return vector3(this.x, this.y - n, this.z)\n    end\n    function left(double n = 1) returns vector3\n        return vector3(this.x - n, this.y, this.z)\n    end\n    function right(double n = 1) returns vector3\n        return vector3(this.x + n, this.y, this.z)\n    end\n    function north(double n = 1) returns vector3\n        return this.up(n)\n    end\n    function south(double n = 1) returns vector3\n        return this.down(n)\n    end\n    function west(double n = 1) returns vector3\n        return this.left(n)\n    end\n    function east(double n = 1) returns vector3\n        return this.right(n)\n    end\n    function forward(double n = 1) returns vector3\n        return vector3(this.x, this.y, this.z + n)\n    end\n    function backward(double n = 1) returns vector3\n        return vector3(this.x, this.y, this.z - n)\n    end\n    function movex(double n = 1) returns vector3\n        return vector3(this.x + n, this.y, this.z)\n    end\n    function movey(double n = 1) returns vector3\n        return vector3(this.x, this.y + n, this.z)\n    end\n    function movez(double n = 1) returns vector3\n        return vector3(this.x, this.y, this.z + n)\n    end\n\n    function operator +(vector3 other) returns vector3\n        return vector3(this.x + other.x, this.y + other.y, this.z + other.z)\n    end\n    function operator -(vector3 other) returns vector3\n        return vector3(this.x - other.x, this.y - other.y, this.z - other.z)\n    end\n    function operator -() returns vector3\n        return vector3(-this.x, -this.y, -this.z)\n    end\n    function operator *(double k) returns vector3\n        return vector3(this.x * k, this.y * k, this.z * k)\n    end\n    function operator //(double k) returns vector3\n        return vector3(this.x // k, this.y // k, this.z // k)\n    end\n    function operator /(double k) returns vector3\n        return vector3(this.x / k, this.y / k, this.z / k)\n    end\n    function operator [](int i) returns double\n        return axis_value(\"vector3\", this.to_array(), i)\n    end\n    # Every cell from this vector to `to`, both included, one unit step at a time.\n    function operator ..(vector3 to) returns tuple<vector3>\n        vector3[] out = []\n        for p in steps(this.to_array(), to.to_array()) do\n            out.push(vector3(p[0], p[1], p[2]))\n        end\n        return tuple<vector3>(out)\n    end\n\n    function scaled(vector3 other) returns vector3\n        return vector3(this.x * other.x, this.y * other.y, this.z * other.z)\n    end\n    function dot(vector3 other) returns double\n        return this.x * other.x + this.y * other.y + this.z * other.z\n    end\n    function cross(vector3 other) returns vector3\n        return vector3(this.y * other.z - this.z * other.y, this.z * other.x - this.x * other.z,\n                       this.x * other.y - this.y * other.x)\n    end\n    function length() returns double\n        return math.sqrt(this.dot(this))\n    end\n    function length_squared() returns double\n        return this.dot(this)\n    end\n    function distance(vector3 other) returns double\n        return (other - this).length()\n    end\n    function manhattan(vector3 other) returns double\n        return absolute(other.x - this.x) + absolute(other.y - this.y) + absolute(other.z - this.z)\n    end\n    function chebyshev(vector3 other) returns double\n        return math.max(absolute(other.x - this.x), absolute(other.y - this.y),\n                        absolute(other.z - this.z))\n    end\n    function abs() returns vector3\n        return vector3(absolute(this.x), absolute(this.y), absolute(this.z))\n    end\n    function sign() returns vector3\n        return vector3(sign_of(this.x), sign_of(this.y), sign_of(this.z))\n    end\n    function min(vector3 other) returns vector3\n        return vector3(math.min(this.x, other.x), math.min(this.y, other.y), math.min(this.z, other.z))\n    end\n    function max(vector3 other) returns vector3\n        return vector3(math.max(this.x, other.x), math.max(this.y, other.y), math.max(this.z, other.z))\n    end\n    function clamp(vector3 low, vector3 high) returns vector3\n        return this.max(low).min(high)\n    end\n    # The same direction with length 1 (a zero vector stays zero).\n    function normalized() returns vector3\n        var size = this.length()\n        if size < EPSILON do\n            return vector3()\n        end\n        return this / size\n    end\n    # The point a fraction `t` of the way to `to` (0 is this, 1 is `to`).\n    function lerp(vector3 to, double t) returns vector3\n        return this + (to - this) * t\n    end\n    # At most `step` closer to `to`.\n    function toward(vector3 to, double step) returns vector3\n        var delta = to - this\n        var gap = delta.length()\n        if gap <= step or gap < EPSILON do\n            return to\n        end\n        return this + delta * (step / gap)\n    end\n    # The vector cut down to at most `limit` long.\n    function limited(double limit) returns vector3\n        var size = this.length()\n        if size <= limit or size < EPSILON do\n            return this\n        end\n        return this * (limit / size)\n    end\n    # Bounced off a surface with this unit normal.\n    function reflected(vector3 normal) returns vector3\n        return this - normal * (2 * this.dot(normal))\n    end\n    # The angle between the two directions, in degrees (0 to 180).\n    function angle_to(vector3 other) returns double\n        var sizes = this.length() * other.length()\n        if sizes < EPSILON do\n            return 0\n        end\n        return math.acos(math.clamp(this.dot(other) / sizes, -1.0, 1.0)) / DEGREES\n    end\n    # The cells one step away along each axis: right, left, up, down, forward, backward.\n    function neighbors() returns vector3[]\n        return [this.right(), this.left(), this.up(), this.down(), this.forward(), this.backward()]\n    end\n    function xy() returns vector2\n        return vector2(this.x, this.y)\n    end\n    function extend(double w = 0) returns vector4\n        return vector4(this.x, this.y, this.z, w)\n    end\n    function to_array() returns double[]\n        return [this.x, this.y, this.z]\n    end\n    function to_string() returns string\n        return \"<vector3 x={shown(this.x)} y={shown(this.y)} z={shown(this.z)}>\"\n    end\nend\n\n# A position or direction in 4D, in doubles: <vector4 x=1 y=2 z=3 w=4>. w runs ana\n# (toward +w) and kata (toward -w).\nstruct vector4\n    double x = 0\n    double y = 0\n    double z = 0\n    double w = 0\n\n    function up(double n = 1) returns vector4\n        return vector4(this.x, this.y + n, this.z, this.w)\n    end\n    function down(double n = 1) returns vector4\n        return vector4(this.x, this.y - n, this.z, this.w)\n    end\n    function left(double n = 1) returns vector4\n        return vector4(this.x - n, this.y, this.z, this.w)\n    end\n    function right(double n = 1) returns vector4\n        return vector4(this.x + n, this.y, this.z, this.w)\n    end\n    function north(double n = 1) returns vector4\n        return this.up(n)\n    end\n    function south(double n = 1) returns vector4\n        return this.down(n)\n    end\n    function west(double n = 1) returns vector4\n        return this.left(n)\n    end\n    function east(double n = 1) returns vector4\n        return this.right(n)\n    end\n    function forward(double n = 1) returns vector4\n        return vector4(this.x, this.y, this.z + n, this.w)\n    end\n    function backward(double n = 1) returns vector4\n        return vector4(this.x, this.y, this.z - n, this.w)\n    end\n    function ana(double n = 1) returns vector4\n        return vector4(this.x, this.y, this.z, this.w + n)\n    end\n    function kata(double n = 1) returns vector4\n        return vector4(this.x, this.y, this.z, this.w - n)\n    end\n    function movex(double n = 1) returns vector4\n        return vector4(this.x + n, this.y, this.z, this.w)\n    end\n    function movey(double n = 1) returns vector4\n        return vector4(this.x, this.y + n, this.z, this.w)\n    end\n    function movez(double n = 1) returns vector4\n        return vector4(this.x, this.y, this.z + n, this.w)\n    end\n    function movew(double n = 1) returns vector4\n        return vector4(this.x, this.y, this.z, this.w + n)\n    end\n\n    function operator +(vector4 other) returns vector4\n        return vector4(this.x + other.x, this.y + other.y, this.z + other.z, this.w + other.w)\n    end\n    function operator -(vector4 other) returns vector4\n        return vector4(this.x - other.x, this.y - other.y, this.z - other.z, this.w - other.w)\n    end\n    function operator -() returns vector4\n        return vector4(-this.x, -this.y, -this.z, -this.w)\n    end\n    function operator *(double k) returns vector4\n        return vector4(this.x * k, this.y * k, this.z * k, this.w * k)\n    end\n    function operator //(double k) returns vector4\n        return vector4(this.x // k, this.y // k, this.z // k, this.w // k)\n    end\n    function operator /(double k) returns vector4\n        return vector4(this.x / k, this.y / k, this.z / k, this.w / k)\n    end\n    function operator [](int i) returns double\n        return axis_value(\"vector4\", this.to_array(), i)\n    end\n    # Every cell from this vector to `to`, both included, one unit step at a time.\n    function operator ..(vector4 to) returns tuple<vector4>\n        vector4[] out = []\n        for p in steps(this.to_array(), to.to_array()) do\n            out.push(vector4(p[0], p[1], p[2], p[3]))\n        end\n        return tuple<vector4>(out)\n    end\n\n    function scaled(vector4 other) returns vector4\n        return vector4(this.x * other.x, this.y * other.y, this.z * other.z, this.w * other.w)\n    end\n    function dot(vector4 other) returns double\n        return this.x * other.x + this.y * other.y + this.z * other.z + this.w * other.w\n    end\n    function length() returns double\n        return math.sqrt(this.dot(this))\n    end\n    function length_squared() returns double\n        return this.dot(this)\n    end\n    function distance(vector4 other) returns double\n        return (other - this).length()\n    end\n    function manhattan(vector4 other) returns double\n        return absolute(other.x - this.x) + absolute(other.y - this.y) + absolute(other.z - this.z) +\n               absolute(other.w - this.w)\n    end\n    function chebyshev(vector4 other) returns double\n        return math.max(absolute(other.x - this.x), absolute(other.y - this.y),\n                        absolute(other.z - this.z), absolute(other.w - this.w))\n    end\n    function abs() returns vector4\n        return vector4(absolute(this.x), absolute(this.y), absolute(this.z), absolute(this.w))\n    end\n    function sign() returns vector4\n        return vector4(sign_of(this.x), sign_of(this.y), sign_of(this.z), sign_of(this.w))\n    end\n    function min(vector4 other) returns vector4\n        return vector4(math.min(this.x, other.x), math.min(this.y, other.y), math.min(this.z, other.z),\n                       math.min(this.w, other.w))\n    end\n    function max(vector4 other) returns vector4\n        return vector4(math.max(this.x, other.x), math.max(this.y, other.y), math.max(this.z, other.z),\n                       math.max(this.w, other.w))\n    end\n    function clamp(vector4 low, vector4 high) returns vector4\n        return this.max(low).min(high)\n    end\n    # The same direction with length 1 (a zero vector stays zero).\n    function normalized() returns vector4\n        var size = this.length()\n        if size < EPSILON do\n            return vector4()\n        end\n        return this / size\n    end\n    # The point a fraction `t` of the way to `to` (0 is this, 1 is `to`).\n    function lerp(vector4 to, double t) returns vector4\n        return this + (to - this) * t\n    end\n    # x, y, z divided by w: the point a projection matrix's output stands for.\n    function projected() returns vector3\n        if absolute(this.w) < EPSILON do\n            return this.xyz()\n        end\n        return vector3(this.x / this.w, this.y / this.w, this.z / this.w)\n    end\n    # The cells one step away along each axis: right, left, up, down, forward, backward, ana, kata.\n    function neighbors() returns vector4[]\n        return [this.right(), this.left(), this.up(), this.down(), this.forward(), this.backward(),\n                this.ana(), this.kata()]\n    end\n    function xy() returns vector2\n        return vector2(this.x, this.y)\n    end\n    function xyz() returns vector3\n        return vector3(this.x, this.y, this.z)\n    end\n    function to_array() returns double[]\n        return [this.x, this.y, this.z, this.w]\n    end\n    function to_string() returns string\n        return \"<vector4 x={shown(this.x)} y={shown(this.y)} z={shown(this.z)} w={shown(this.w)}>\"\n    end\nend\n\n# Walks a slice's numbers for `for i in a:b`.\nprivate class SliceSteps\n    int at\n    int stop\n    int step\n    function next() returns int?\n        if (this.step > 0 and this.at >= this.stop) or (this.step < 0 and this.at <= this.stop) do\n            return null\n        end\n        var value = this.at\n        this.at += this.step\n        return value\n    end\nend\n\n# The numbers from start up to (not including) stop, step apart: `1:5` is 1, 2, 3, 4, and\n# `10:0:-3` is 10, 7, 4, 1. In a subscript it picks part of a string or array: \"hello\"[1:3] is\n# \"el\", xs[:2] the first two items, xs[-2:] the last two, and xs[::-1] all of them reversed.\nstruct slice\n    int start = 0\n    int stop = 0\n    int step = 1\n\n    # `a:b:step`\n    function operator :(int step) returns slice\n        if step == 0 do\n            throw ValueError(\"a slice step cannot be 0\")\n        end\n        return slice(this.start, this.stop, step)\n    end\n    function iterator() returns SliceSteps\n        if this.start == OPEN or this.stop == OPEN do\n            throw ValueError(\"a slice with an end left out has no numbers of its own; use positions(length)\")\n        end\n        return SliceSteps(this.start, this.stop, this.step)\n    end\n    # How many numbers the slice holds.\n    function length() returns int\n        if this.step > 0 and this.stop > this.start do\n            return (this.stop - this.start + this.step - 1) // this.step\n        end\n        if this.step < 0 and this.stop < this.start do\n            return (this.start - this.stop - this.step - 1) // -this.step\n        end\n        return 0\n    end\n    function contains(int n) returns bool\n        if this.step > 0 do\n            return n >= this.start and n < this.stop and (n - this.start) % this.step == 0\n        end\n        return n <= this.start and n > this.stop and (this.start - n) % -this.step == 0\n    end\n    function to_array() returns int[]\n        int[] out = []\n        for i in this do\n            out.push(i)\n        end\n        return out\n    end\n    # The indices this slice picks from a sequence of `length` items, in order. Negative ends count\n    # from the end, ends past either side are clamped, and ends left out (`xs[:3]`, `xs[::-1]`)\n    # reach the start or the end, as in Python.\n    function positions(int length) returns int[]\n        if this.step == 0 do\n            throw ValueError(\"a slice step cannot be 0\")\n        end\n        var bounds = this.bounds(length)\n        int[] out = []\n        int i = bounds[0]\n        while (this.step > 0 and i < bounds[1]) or (this.step < 0 and i > bounds[1]) do\n            out.push(i)\n            i += this.step\n        end\n        return out\n    end\n    # [first, past]: the first index and the index past the last one, for a sequence of `length`.\n    function bounds(int length) returns int[]\n        var forward = this.step > 0\n        int low = 0 if forward else -1\n        int high = length if forward else length - 1\n        int first = this.start\n        if first == OPEN do\n            first = low if forward else high\n        else if first < 0 do\n            first = math.max(first + length, low)\n        else do\n            first = math.min(first, high)\n        end\n        int past = this.stop\n        if past == OPEN do\n            past = high if forward else low\n        else if past < 0 do\n            past = math.max(past + length, low)\n        else do\n            past = math.min(past, high)\n        end\n        return [first, past]\n    end\n    function to_string() returns string\n        var from = \"\" if this.start == OPEN else \"{this.start}\"\n        var to = \"\" if this.stop == OPEN else \"{this.stop}\"\n        return \"{from}:{to}\" if this.step == 1 else \"{from}:{to}:{this.step}\"\n    end\nend\n\n# xs[a:b:step] with parts left out; the compiler and interpreters call these for subscripts.\nfunction __slice_of(int start, int stop, int step, bool open_start, bool open_stop) returns slice\n    if step == 0 do\n        throw ValueError(\"a slice step cannot be 0\")\n    end\n    return slice(OPEN if open_start else start, OPEN if open_stop else stop, step)\nend\nfunction __slice_string(string text, slice part) returns string\n    if part.step == 1 do\n        var bounds = part.bounds(text.length)\n        return text.slice(bounds[0], math.max(bounds[0], bounds[1]))\n    end\n    var out = \"\"\n    for i in part.positions(text.length) do\n        out += text[i]\n    end\n    return out\nend\nfunction __slice_array<T>(T[] items, slice part) returns T[]\n    if part.step == 1 do\n        var bounds = part.bounds(items.length)\n        return items.slice(bounds[0], math.max(bounds[0], bounds[1]))\n    end\n    T[] out = []\n    for i in part.positions(items.length) do\n        out.push(items[i])\n    end\n    return out\nend\n\n# `a ** b` with integers: checked like every integer operation, so overflow raises NumericError.\nfunction __power_int(int base, int exponent) returns int\n    if exponent < 0 do\n        throw ValueError(\"an integer power needs an exponent of 0 or more; write double({base}) ** {exponent}\")\n    end\n    int result = 1\n    int factor = base\n    int left = exponent\n    while left > 0 do\n        if left % 2 == 1 do\n            result *= factor\n        end\n        left //= 2\n        if left > 0 do\n            factor *= factor\n        end\n    end\n    return result\nend\n",
  vecmath: "# Matrices and quaternions for games and graphics, over the built-in vector3 and vector4.\n#\n#     import vecmath.*\n#     var p = <vector3 1 2 3> + <vector3 0 1 0> * 2\n#     var turn = quat.from_axis_angle(<vector3 0 1 0>, 90)\n#     var model = mat4.translation(p) * turn.to_matrix()\n#\n# Both types are structs: values are copied like numbers and cost nothing to create. Angles are\n# in degrees. Matrices are column-major (the layout OpenGL, Vulkan, and Metal shaders read) and\n# multiply column vectors: `a * b` applies b first, then a. y is up.\nimport math\n\nprivate const double EPSILON = 0.000000001\nprivate const double DEGREES = math.PI / 180\n\n# A 4x4 matrix in column-major order: m0..m3 is the first column, m12..m14 the translation.\n# `mat4()` is the identity.\nstruct mat4\n    double m0 = 1\n    double m1 = 0\n    double m2 = 0\n    double m3 = 0\n    double m4 = 0\n    double m5 = 1\n    double m6 = 0\n    double m7 = 0\n    double m8 = 0\n    double m9 = 0\n    double m10 = 1\n    double m11 = 0\n    double m12 = 0\n    double m13 = 0\n    double m14 = 0\n    double m15 = 1\n\n    # The element at a row and column (0 to 3).\n    function at(int row, int column) returns double\n        var i = column * 4 + row\n        return [this.m0, this.m1, this.m2, this.m3, this.m4, this.m5, this.m6, this.m7, this.m8,\n            this.m9, this.m10, this.m11, this.m12, this.m13, this.m14, this.m15][i]\n    end\n    function row(int r) returns vector4\n        return vector4(this.at(r, 0), this.at(r, 1), this.at(r, 2), this.at(r, 3))\n    end\n    function column(int c) returns vector4\n        return vector4(this.at(0, c), this.at(1, c), this.at(2, c), this.at(3, c))\n    end\n    # `a * b` applies b, then a.\n    function operator *(mat4 b) returns mat4\n        var a = this\n        return mat4(\n            a.m0 * b.m0 + a.m4 * b.m1 + a.m8 * b.m2 + a.m12 * b.m3,\n            a.m1 * b.m0 + a.m5 * b.m1 + a.m9 * b.m2 + a.m13 * b.m3,\n            a.m2 * b.m0 + a.m6 * b.m1 + a.m10 * b.m2 + a.m14 * b.m3,\n            a.m3 * b.m0 + a.m7 * b.m1 + a.m11 * b.m2 + a.m15 * b.m3,\n            a.m0 * b.m4 + a.m4 * b.m5 + a.m8 * b.m6 + a.m12 * b.m7,\n            a.m1 * b.m4 + a.m5 * b.m5 + a.m9 * b.m6 + a.m13 * b.m7,\n            a.m2 * b.m4 + a.m6 * b.m5 + a.m10 * b.m6 + a.m14 * b.m7,\n            a.m3 * b.m4 + a.m7 * b.m5 + a.m11 * b.m6 + a.m15 * b.m7,\n            a.m0 * b.m8 + a.m4 * b.m9 + a.m8 * b.m10 + a.m12 * b.m11,\n            a.m1 * b.m8 + a.m5 * b.m9 + a.m9 * b.m10 + a.m13 * b.m11,\n            a.m2 * b.m8 + a.m6 * b.m9 + a.m10 * b.m10 + a.m14 * b.m11,\n            a.m3 * b.m8 + a.m7 * b.m9 + a.m11 * b.m10 + a.m15 * b.m11,\n            a.m0 * b.m12 + a.m4 * b.m13 + a.m8 * b.m14 + a.m12 * b.m15,\n            a.m1 * b.m12 + a.m5 * b.m13 + a.m9 * b.m14 + a.m13 * b.m15,\n            a.m2 * b.m12 + a.m6 * b.m13 + a.m10 * b.m14 + a.m14 * b.m15,\n            a.m3 * b.m12 + a.m7 * b.m13 + a.m11 * b.m14 + a.m15 * b.m15)\n    end\n    function transform(vector4 v) returns vector4\n        return vector4(this.m0 * v.x + this.m4 * v.y + this.m8 * v.z + this.m12 * v.w,\n            this.m1 * v.x + this.m5 * v.y + this.m9 * v.z + this.m13 * v.w,\n            this.m2 * v.x + this.m6 * v.y + this.m10 * v.z + this.m14 * v.w,\n            this.m3 * v.x + this.m7 * v.y + this.m11 * v.z + this.m15 * v.w)\n    end\n    # A point (w = 1), divided by the resulting w for projections.\n    function transform_point(vector3 p) returns vector3\n        return this.transform(vector4(p.x, p.y, p.z, 1)).projected()\n    end\n    # A direction (w = 0): rotation and scale, no translation.\n    function transform_direction(vector3 d) returns vector3\n        return this.transform(vector4(d.x, d.y, d.z, 0)).xyz()\n    end\n    function transposed() returns mat4\n        return mat4(this.m0, this.m4, this.m8, this.m12, this.m1, this.m5, this.m9, this.m13,\n            this.m2, this.m6, this.m10, this.m14, this.m3, this.m7, this.m11, this.m15)\n    end\n    function determinant() returns double\n        var a = this\n        var s0 = a.m0 * a.m5 - a.m4 * a.m1\n        var s1 = a.m0 * a.m9 - a.m8 * a.m1\n        var s2 = a.m0 * a.m13 - a.m12 * a.m1\n        var s3 = a.m4 * a.m9 - a.m8 * a.m5\n        var s4 = a.m4 * a.m13 - a.m12 * a.m5\n        var s5 = a.m8 * a.m13 - a.m12 * a.m9\n        var c5 = a.m10 * a.m15 - a.m14 * a.m11\n        var c4 = a.m6 * a.m15 - a.m14 * a.m7\n        var c3 = a.m6 * a.m11 - a.m10 * a.m7\n        var c2 = a.m2 * a.m15 - a.m14 * a.m3\n        var c1 = a.m2 * a.m11 - a.m10 * a.m3\n        var c0 = a.m2 * a.m7 - a.m6 * a.m3\n        return s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0\n    end\n    # The inverse; a matrix that cannot be inverted (determinant 0) raises ValueError.\n    function inverted() returns mat4\n        var a = this\n        var s0 = a.m0 * a.m5 - a.m4 * a.m1\n        var s1 = a.m0 * a.m9 - a.m8 * a.m1\n        var s2 = a.m0 * a.m13 - a.m12 * a.m1\n        var s3 = a.m4 * a.m9 - a.m8 * a.m5\n        var s4 = a.m4 * a.m13 - a.m12 * a.m5\n        var s5 = a.m8 * a.m13 - a.m12 * a.m9\n        var c5 = a.m10 * a.m15 - a.m14 * a.m11\n        var c4 = a.m6 * a.m15 - a.m14 * a.m7\n        var c3 = a.m6 * a.m11 - a.m10 * a.m7\n        var c2 = a.m2 * a.m15 - a.m14 * a.m3\n        var c1 = a.m2 * a.m11 - a.m10 * a.m3\n        var c0 = a.m2 * a.m7 - a.m6 * a.m3\n        var det = s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0\n        if math.abs(det) < EPSILON * EPSILON do\n            throw ValueError(\"mat4.inverted: the matrix cannot be inverted\")\n        end\n        var k = 1 / det\n        return mat4(\n            (a.m5 * c5 - a.m9 * c4 + a.m13 * c3) * k,\n            (-a.m1 * c5 + a.m9 * c2 - a.m13 * c1) * k,\n            (a.m1 * c4 - a.m5 * c2 + a.m13 * c0) * k,\n            (-a.m1 * c3 + a.m5 * c1 - a.m9 * c0) * k,\n            (-a.m4 * c5 + a.m8 * c4 - a.m12 * c3) * k,\n            (a.m0 * c5 - a.m8 * c2 + a.m12 * c1) * k,\n            (-a.m0 * c4 + a.m4 * c2 - a.m12 * c0) * k,\n            (a.m0 * c3 - a.m4 * c1 + a.m8 * c0) * k,\n            (a.m7 * s5 - a.m11 * s4 + a.m15 * s3) * k,\n            (-a.m3 * s5 + a.m11 * s2 - a.m15 * s1) * k,\n            (a.m3 * s4 - a.m7 * s2 + a.m15 * s0) * k,\n            (-a.m3 * s3 + a.m7 * s1 - a.m11 * s0) * k,\n            (-a.m6 * s5 + a.m10 * s4 - a.m14 * s3) * k,\n            (a.m2 * s5 - a.m10 * s2 + a.m14 * s1) * k,\n            (-a.m2 * s4 + a.m6 * s2 - a.m14 * s0) * k,\n            (a.m2 * s3 - a.m6 * s1 + a.m10 * s0) * k)\n    end\n    function translated(vector3 by) returns mat4\n        return mat4.translation(by) * this\n    end\n    function rotated(vector3 axis, double degrees) returns mat4\n        return mat4.rotation(axis, degrees) * this\n    end\n    function scaled(vector3 by) returns mat4\n        return mat4.scaling(by) * this\n    end\n    # The 16 numbers in column-major order, for uniforms and native code.\n    function values() returns double[]\n        return [this.m0, this.m1, this.m2, this.m3, this.m4, this.m5, this.m6, this.m7, this.m8,\n            this.m9, this.m10, this.m11, this.m12, this.m13, this.m14, this.m15]\n    end\n\n    static function identity() returns mat4\n        return mat4()\n    end\n    static function translation(vector3 by) returns mat4\n        return mat4(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, by.x, by.y, by.z, 1)\n    end\n    static function scaling(vector3 by) returns mat4\n        return mat4(by.x, 0, 0, 0, 0, by.y, 0, 0, 0, 0, by.z, 0, 0, 0, 0, 1)\n    end\n    # A rotation by `degrees` around `axis` (counterclockwise looking down the axis).\n    static function rotation(vector3 axis, double degrees) returns mat4\n        var n = axis.normalized()\n        var a = degrees * DEGREES\n        var c = math.cos(a)\n        var s = math.sin(a)\n        var t = 1 - c\n        return mat4(\n            t * n.x * n.x + c, t * n.x * n.y + s * n.z, t * n.x * n.z - s * n.y, 0,\n            t * n.x * n.y - s * n.z, t * n.y * n.y + c, t * n.y * n.z + s * n.x, 0,\n            t * n.x * n.z + s * n.y, t * n.y * n.z - s * n.x, t * n.z * n.z + c, 0,\n            0, 0, 0, 1)\n    end\n    # A perspective projection with a vertical field of view in degrees; depth maps to -1..1.\n    static function perspective(double fov, double aspect, double near, double far) returns mat4\n        var f = 1 / math.tan(fov * DEGREES / 2)\n        var depth = near - far\n        return mat4(f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / depth, -1, 0, 0,\n            2 * far * near / depth, 0)\n    end\n    static function orthographic(double left, double right, double bottom, double top,\n            double near, double far) returns mat4\n        var w = right - left\n        var h = top - bottom\n        var d = far - near\n        return mat4(2 / w, 0, 0, 0, 0, 2 / h, 0, 0, 0, 0, -2 / d, 0, -(right + left) / w,\n            -(top + bottom) / h, -(far + near) / d, 1)\n    end\n    # A view matrix for a camera at `eye` looking at `target`.\n    static function look_at(vector3 eye, vector3 target, vector3 up) returns mat4\n        var f = (target - eye).normalized()\n        var s = f.cross(up).normalized()\n        var u = s.cross(f)\n        return mat4(s.x, u.x, -f.x, 0, s.y, u.y, -f.y, 0, s.z, u.z, -f.z, 0, -s.dot(eye),\n            -u.dot(eye), f.dot(eye), 1)\n    end\nend\n\n# A rotation in 3D. `quat()` is no rotation.\nstruct quat\n    double x = 0\n    double y = 0\n    double z = 0\n    double w = 1\n\n    # `a * b` rotates by b, then by a.\n    function operator *(quat b) returns quat\n        var a = this\n        return quat(a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,\n            a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,\n            a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,\n            a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z)\n    end\n    function operator -() returns quat\n        return quat(-this.x, -this.y, -this.z, -this.w)\n    end\n    function dot(quat other) returns double\n        return this.x * other.x + this.y * other.y + this.z * other.z + this.w * other.w\n    end\n    function length() returns double\n        return math.sqrt(this.dot(this))\n    end\n    function normalized() returns quat\n        var size = this.length()\n        if size < EPSILON do\n            return quat()\n        end\n        return quat(this.x / size, this.y / size, this.z / size, this.w / size)\n    end\n    # The opposite rotation (for a unit quaternion).\n    function conjugate() returns quat\n        return quat(-this.x, -this.y, -this.z, this.w)\n    end\n    function inverted() returns quat\n        var d = this.dot(this)\n        if d < EPSILON do\n            return quat()\n        end\n        return quat(-this.x / d, -this.y / d, -this.z / d, this.w / d)\n    end\n    # A vector turned by this rotation.\n    function rotate(vector3 v) returns vector3\n        var q = vector3(this.x, this.y, this.z)\n        var t = q.cross(v) * 2\n        return v + t * this.w + q.cross(t)\n    end\n    # The shortest-path interpolation from this rotation to `to`.\n    function slerp(quat to, double t) returns quat\n        var target = to\n        var cosine = this.dot(to)\n        if cosine < 0 do\n            target = -to\n            cosine = -cosine\n        end\n        if cosine > 0.9995 do\n            return quat(this.x + (target.x - this.x) * t, this.y + (target.y - this.y) * t,\n                this.z + (target.z - this.z) * t, this.w + (target.w - this.w) * t).normalized()\n        end\n        var angle = math.acos(cosine)\n        var s = math.sin(angle)\n        var a = math.sin((1 - t) * angle) / s\n        var b = math.sin(t * angle) / s\n        return quat(this.x * a + target.x * b, this.y * a + target.y * b,\n            this.z * a + target.z * b, this.w * a + target.w * b)\n    end\n    function to_matrix() returns mat4\n        var q = this.normalized()\n        var xx = q.x * q.x\n        var yy = q.y * q.y\n        var zz = q.z * q.z\n        var xy = q.x * q.y\n        var xz = q.x * q.z\n        var yz = q.y * q.z\n        var wx = q.w * q.x\n        var wy = q.w * q.y\n        var wz = q.w * q.z\n        return mat4(1 - 2 * (yy + zz), 2 * (xy + wz), 2 * (xz - wy), 0,\n            2 * (xy - wz), 1 - 2 * (xx + zz), 2 * (yz + wx), 0,\n            2 * (xz + wy), 2 * (yz - wx), 1 - 2 * (xx + yy), 0,\n            0, 0, 0, 1)\n    end\n    # The axis (unit length) and angle in degrees.\n    function axis() returns vector3\n        var q = this.normalized()\n        var s = math.sqrt(math.max(1 - q.w * q.w, 0.0))\n        if s < EPSILON do\n            return vector3(1, 0, 0)\n        end\n        return vector3(q.x / s, q.y / s, q.z / s)\n    end\n    function angle() returns double\n        return 2 * math.acos(math.clamp(this.normalized().w, -1.0, 1.0)) / DEGREES\n    end\n\n    static function identity() returns quat\n        return quat()\n    end\n    static function from_axis_angle(vector3 axis, double degrees) returns quat\n        var n = axis.normalized()\n        var half = degrees * DEGREES / 2\n        var s = math.sin(half)\n        return quat(n.x * s, n.y * s, n.z * s, math.cos(half))\n    end\n    # Turns around x (pitch), then y (yaw), then z (roll), in degrees: the rotation applied\n    # last is listed last.\n    static function from_euler(double pitch, double yaw, double roll) returns quat\n        return quat.from_axis_angle(vector3(0, 0, 1), roll) * quat.from_axis_angle(vector3(0, 1, 0), yaw) *\n            quat.from_axis_angle(vector3(1, 0, 0), pitch)\n    end\n    # The rotation that turns direction `from` onto direction `to`.\n    static function between(vector3 from, vector3 to) returns quat\n        var a = from.normalized()\n        var b = to.normalized()\n        var d = a.dot(b)\n        if d < -0.999999 do\n            var axis = vector3(1, 0, 0).cross(a)\n            if axis.length() < 0.000001 do\n                axis = vector3(0, 1, 0).cross(a)\n            end\n            return quat.from_axis_angle(axis, 180)\n        end\n        var c = a.cross(b)\n        return quat(c.x, c.y, c.z, 1 + d).normalized()\n    end\nend\n",
  xml: "# Reading and writing XML.\n#\n#     import xml\n#     var doc = xml.parse(\"<feed><entry id=\\\"1\\\"><title>Hi &amp; bye</title></entry></feed>\")\n#     for entry in doc.all(\"entry\") do\n#         print entry.get(\"id\"), entry.child(\"title\").text()\n#     end\n#     var note = xml.element(\"note\", {\"lang\": \"en\"})\n#     note.add(xml.element(\"body\").add_text(\"a < b\"))\n#     print note                       # <note lang=\"en\"><body>a &lt; b</body></note>\n#\n# `parse` returns the root element. Comments, processing instructions (`<?xml ...?>`) and the\n# DOCTYPE are skipped, as is text that is only whitespace (indentation between elements); CDATA\n# sections become text. The five predefined entities and numeric\n# character references are decoded. Malformed documents raise ValueError naming the line.\n\nprivate const char APOSTROPHE = char(\"'\")\n\n# An element, or (with `name` \"\") a run of text.\nclass node\n    string name\n    map<string, string> attributes = {}\n    node[] children = []\n    string content = \"\"\n\n    function is_text returns bool\n        return this.name == \"\"\n    end\n\n    # An attribute's value, or `default_value` when it is absent.\n    function get(string key, string default_value = \"\") returns string\n        if key in this.attributes do\n            return this.attributes[key]\n        end\n        return default_value\n    end\n\n    function has(string key) returns bool\n        return key in this.attributes\n    end\n\n    # Sets an attribute and returns this node, for chaining.\n    function set(string key, string value) returns node\n        this.attributes[key] = value\n        return this\n    end\n\n    # Appends a child and returns this node.\n    function add(node child) returns node\n        this.children.push(child)\n        return this\n    end\n\n    # Appends text and returns this node.\n    function add_text(string value) returns node\n        this.children.push(node(\"\", {}, [], value))\n        return this\n    end\n\n    # The child elements (text left out).\n    function element_children returns node[]\n        node[] out = []\n        for c in this.children do\n            if c.name != \"\" do\n                out.push(c)\n            end\n        end\n        return out\n    end\n\n    # The first child element named `tag`, or null.\n    function child(string tag) returns node?\n        for c in this.children do\n            if c.name == tag do\n                return c\n            end\n        end\n        return null\n    end\n\n    # Every element named `tag` below this one, in document order (\"*\" for all).\n    function all(string tag) returns node[]\n        node[] out = []\n        this.collect(tag, out)\n        return out\n    end\n\n    private function collect(string tag, node[] out) returns void\n        for c in this.children do\n            if c.name != \"\" do\n                if tag == \"*\" or c.name == tag do\n                    out.push(c)\n                end\n                c.collect(tag, out)\n            end\n        end\n    end\n\n    # The text of this node and everything below it.\n    function text returns string\n        if this.name == \"\" do\n            return this.content\n        end\n        var out = \"\"\n        for c in this.children do\n            out += c.text()\n        end\n        return out\n    end\n\n    # The XML of this node; `indent` > 0 puts each element on its own line.\n    function encode(int indent = 0) returns string\n        return this.write(indent, 0)\n    end\n\n    private function write(int indent, int depth) returns string\n        if this.name == \"\" do\n            return escape(this.content)\n        end\n        var pad = \"\"\n        if indent > 0 do\n            pad = \" \".repeat(indent * depth)\n        end\n        var out = pad + \"<\" + this.name\n        for key, value in this.attributes do\n            out += \" \" + key + \"=\\\"\" + escape(value, true) + \"\\\"\"\n        end\n        if this.children.length == 0 do\n            return out + \"/>\"\n        end\n        out += \">\"\n        bool elementsOnly = indent > 0\n        for c in this.children do\n            if c.name == \"\" do\n                elementsOnly = false\n            end\n        end\n        for c in this.children do\n            if elementsOnly do\n                out += \"\\n\" + c.write(indent, depth + 1)\n            else do\n                out += c.write(0, 0)\n            end\n        end\n        if elementsOnly do\n            out += \"\\n\" + pad\n        end\n        return out + \"</\" + this.name + \">\"\n    end\n\n    function to_string returns string\n        return this.encode()\n    end\nend\n\n# A new element.\nfunction element(string name, map<string, string> attributes = {}) returns node\n    return node(name, attributes)\nend\n\n# A text node.\nfunction text(string value) returns node\n    return node(\"\", {}, [], value)\nend\n\n# `value` with &, <, and > escaped (and quotes, for attribute values).\nfunction escape(string value, bool quotes = false) returns string\n    var out = value.replace(\"&\", \"&amp;\").replace(\"<\", \"&lt;\").replace(\">\", \"&gt;\")\n    if quotes do\n        out = out.replace(\"\\\"\", \"&quot;\").replace(\"'\", \"&apos;\")\n    end\n    return out\nend\n\n# Decodes entity and character references.\nfunction unescape(string value) returns string\n    if not value.contains(\"&\") do\n        return value\n    end\n    var out = \"\"\n    var chars = value.chars()\n    int i = 0\n    while i < chars.length do\n        if chars[i] != '&' do\n            out += chars[i]\n            i += 1\n            continue\n        end\n        int end_at = i + 1\n        while end_at < chars.length and chars[end_at] != ';' and end_at - i < 12 do\n            end_at += 1\n        end\n        if end_at >= chars.length or chars[end_at] != ';' do\n            out += chars[i]\n            i += 1\n            continue\n        end\n        var name = \"\".join(chars[i + 1..<end_at])\n        var decoded = entity(name)\n        if decoded == null do\n            out += \"&\" + name + \";\"\n        else do\n            out += decoded\n        end\n        i = end_at + 1\n    end\n    return out\nend\n\nprivate function entity(string name) returns string?\n    if name == \"amp\" do\n        return \"&\"\n    else if name == \"lt\" do\n        return \"<\"\n    else if name == \"gt\" do\n        return \">\"\n    else if name == \"quot\" do\n        return \"\\\"\"\n    else if name == \"apos\" do\n        return \"'\"\n    end\n    if name.starts_with(\"#x\") or name.starts_with(\"#X\") do\n        int code = 0\n        for c in name.slice(2).lower().chars() do\n            var digit = \"0123456789abcdef\".find(string(c))\n            if digit < 0 do\n                return null\n            end\n            code = code * 16 + digit\n        end\n        return string(char(code))\n    end\n    if name.starts_with(\"#\") do\n        try\n            return string(char(int(name.slice(1))))\n        catch CastError e\n            return null\n        end\n    end\n    return null\nend\n\n# Reads a document and returns its root element.\nfunction parse(string source) returns node\n    var reader = parser(source.chars())\n    return reader.document()\nend\n\n# The parser's state: the characters and the position in them.\nprivate class parser\n    char[] chars\n    int at = 0\n\n    function fail(string message) returns void\n        int line = 1\n        for i in 0..<this.at do\n            if i < this.chars.length and this.chars[i] == '\\n' do\n                line += 1\n            end\n        end\n        throw ValueError(\"XML line \" + string(line) + \": \" + message)\n    end\n\n    function starts(string text) returns bool\n        var cs = text.chars()\n        if this.at + cs.length > this.chars.length do\n            return false\n        end\n        for i in 0..<cs.length do\n            if this.chars[this.at + i] != cs[i] do\n                return false\n            end\n        end\n        return true\n    end\n\n    # Moves past `text`, which must come next.\n    function skip_past(string text) returns void\n        while this.at < this.chars.length and not this.starts(text) do\n            this.at += 1\n        end\n        if this.at >= this.chars.length do\n            this.fail(\"expected '\" + text + \"'\")\n        end\n        this.at += text.length\n    end\n\n    function spaces\n        while this.at < this.chars.length and (this.chars[this.at] == ' ' or this.chars[this.at] == '\\n' or\n                                               this.chars[this.at] == '\\t' or this.chars[this.at] == '\\r') do\n            this.at += 1\n        end\n    end\n\n    # Skips comments, processing instructions, and DOCTYPE declarations.\n    function misc\n        while true do\n            this.spaces()\n            if this.starts(\"<!--\") do\n                this.skip_past(\"-->\")\n            else if this.starts(\"<?\") do\n                this.skip_past(\"?>\")\n            else if this.starts(\"<!DOCTYPE\") or this.starts(\"<!doctype\") do\n                int depth = 0\n                while this.at < this.chars.length do\n                    var c = this.chars[this.at]\n                    this.at += 1\n                    if c == '[' do\n                        depth += 1\n                    else if c == ']' do\n                        depth -= 1\n                    else if c == '>' and depth <= 0 do\n                        break\n                    end\n                end\n            else do\n                return\n            end\n        end\n    end\n\n    function document returns node\n        this.misc()\n        if not this.starts(\"<\") do\n            this.fail(\"expected the root element\")\n        end\n        var root = this.element()\n        this.misc()\n        if this.at < this.chars.length do\n            this.fail(\"unexpected content after the root element\")\n        end\n        return root\n    end\n\n    function name returns string\n        var start = this.at\n        while this.at < this.chars.length do\n            var c = this.chars[this.at]\n            if c == ' ' or c == '\\n' or c == '\\t' or c == '\\r' or c == '/' or c == '>' or c == '=' or\n               c == '<' or c == '\"' or c == APOSTROPHE do\n                break\n            end\n            this.at += 1\n        end\n        if this.at == start do\n            this.fail(\"expected a name\")\n        end\n        return \"\".join(this.chars[start..<this.at])\n    end\n\n    function element returns node\n        this.at += 1 # <\n        var result = node(this.name())\n        while true do\n            this.spaces()\n            if this.at >= this.chars.length do\n                this.fail(\"unterminated tag <\" + result.name + \">\")\n            end\n            if this.starts(\"/>\") do\n                this.at += 2\n                return result\n            end\n            if this.chars[this.at] == '>' do\n                this.at += 1\n                break\n            end\n            var key = this.name()\n            this.spaces()\n            if this.at >= this.chars.length or this.chars[this.at] != '=' do\n                this.fail(\"attribute \" + key + \" needs a value\")\n            end\n            this.at += 1\n            this.spaces()\n            if this.at >= this.chars.length do\n                this.fail(\"attribute \" + key + \" needs a value\")\n            end\n            var quote = this.chars[this.at]\n            if quote != '\"' and quote != APOSTROPHE do\n                this.fail(\"attribute \" + key + \" needs a quoted value\")\n            end\n            this.at += 1\n            var start = this.at\n            while this.at < this.chars.length and this.chars[this.at] != quote do\n                this.at += 1\n            end\n            if this.at >= this.chars.length do\n                this.fail(\"unterminated attribute \" + key)\n            end\n            result.attributes[key] = unescape(\"\".join(this.chars[start..<this.at]))\n            this.at += 1\n        end\n        # Content up to the closing tag.\n        var buffer = \"\"\n        while true do\n            if this.at >= this.chars.length do\n                this.fail(\"missing </\" + result.name + \">\")\n            end\n            if this.starts(\"</\") do\n                if buffer.trim() != \"\" do\n                    result.children.push(node(\"\", {}, [], unescape(buffer)))\n                end\n                this.at += 2\n                var closing = this.name()\n                if closing != result.name do\n                    this.fail(\"</\" + closing + \"> closes <\" + result.name + \">\")\n                end\n                this.spaces()\n                if this.at >= this.chars.length or this.chars[this.at] != '>' do\n                    this.fail(\"expected '>' after </\" + closing)\n                end\n                this.at += 1\n                return result\n            end\n            if this.starts(\"<!--\") do\n                this.skip_past(\"-->\")\n            else if this.starts(\"<![CDATA[\") do\n                this.at += 9\n                var start = this.at\n                this.skip_past(\"]]>\")\n                if buffer.trim() != \"\" do\n                    result.children.push(node(\"\", {}, [], unescape(buffer)))\n                    buffer = \"\"\n                end\n                result.children.push(node(\"\", {}, [], \"\".join(this.chars[start..<this.at - 3])))\n            else if this.starts(\"<?\") do\n                this.skip_past(\"?>\")\n            else if this.chars[this.at] == '<' do\n                if buffer.trim() != \"\" do\n                    result.children.push(node(\"\", {}, [], unescape(buffer)))\n                    buffer = \"\"\n                end\n                result.children.push(this.element())\n            else do\n                var start = this.at\n                while this.at < this.chars.length and this.chars[this.at] != '<' do\n                    this.at += 1\n                end\n                buffer += \"\".join(this.chars[start..<this.at])\n            end\n        end\n        return result\n    end\nend\n",
  markdown: "# Markdown to HTML.\n#\n#     import markdown\n#     import html\n#     print markdown.render(\"# Notes\\n\\nSome *emphasis* and `code`.\")\n#     var page = <html.article>{markdown.tree(\"- one\\n- two\")}</html.article>\n#\n# Covers what most documents use: ATX (`#`) and underlined headings, paragraphs, line breaks\n# (two trailing spaces or a backslash), emphasis (`*a*`, `_a_`, `**b**`, `__b__`, `~~s~~`),\n# code spans, fenced code blocks (with a `language-` class) and indented code, block quotes,\n# nested bullet and numbered lists (including `- [ ]` task items), links, images, autolinks\n# (`<https://...>`), tables with alignment, horizontal rules, and backslash escapes. Raw HTML\n# is escaped as text, so rendering untrusted Markdown is safe.\nimport html\n\n# The HTML for Markdown text.\nfunction render(string text) returns string\n    var lines = text.replace(\"\\t\", \"    \").lines()\n    return blocks(lines, 0, lines.length)\nend\n\n# The rendered HTML as markup nodes, to place inside other markup.\nfunction tree(string text) returns fragment\n    return html.parse(render(text))\nend\n\n# `text` with &, <, >, and \" escaped.\nfunction escape(string text) returns string\n    return text.replace(\"&\", \"&amp;\").replace(\"<\", \"&lt;\").replace(\">\", \"&gt;\").replace(\"\\\"\", \"&quot;\")\nend\n\nprivate function indentation(string line) returns int\n    int n = 0\n    for c in line.chars() do\n        if c != ' ' do\n            break\n        end\n        n += 1\n    end\n    return n\nend\n\nprivate function blank(string line) returns bool\n    return line.trim() == \"\"\nend\n\nprivate function heading_level(string line) returns int\n    var t = line.trim_start()\n    int n = 0\n    while n < t.length and n < 7 and t[n] == '#' do\n        n += 1\n    end\n    if n >= 1 and n <= 6 and (t.length == n or t[n] == ' ') do\n        return n\n    end\n    return 0\nend\n\nprivate function is_rule(string line) returns bool\n    var t = line.replace(\" \", \"\")\n    if t.length < 3 do\n        return false\n    end\n    for mark in [\"-\", \"*\", \"_\"] do\n        if t == mark.repeat(t.length) do\n            return true\n        end\n    end\n    return false\nend\n\nprivate function is_fence(string line) returns bool\n    var t = line.trim_start()\n    return t.starts_with(\"```\") or t.starts_with(\"~~~\")\nend\n\n# The marker of a list item (\"-\", \"*\", \"+\", or \"1.\" style) and the text after it, or null.\nprivate function list_marker(string line) returns string[]?\n    var t = line.trim_start()\n    if t.length >= 2 and (t[0] == '-' or t[0] == '*' or t[0] == '+') and t[1] == ' ' do\n        return [string(t[0]), t.slice(2)]\n    end\n    int n = 0\n    while n < t.length and t[n] >= '0' and t[n] <= '9' do\n        n += 1\n    end\n    if n > 0 and n < 10 and n + 1 < t.length and (t[n] == '.' or t[n] == ')') and t[n + 1] == ' ' do\n        return [t.slice(0, n + 1), t.slice(n + 2)]\n    end\n    return null\nend\n\nprivate function is_table_divider(string line) returns bool\n    var t = line.trim()\n    for c in t.chars() do\n        if c != '|' and c != '-' and c != ':' and c != ' ' do\n            return false\n        end\n    end\n    return t.contains(\"-\")\nend\n\nprivate function table_cells(string line) returns string[]\n    var t = line.trim()\n    if t.starts_with(\"|\") do\n        t = t.slice(1)\n    end\n    if t.ends_with(\"|\") and not t.ends_with(\"\\\\|\") do\n        t = t.slice(0, t.length - 1)\n    end\n    string[] cells = []\n    var cell = \"\"\n    var chars = t.chars()\n    int i = 0\n    while i < chars.length do\n        if chars[i] == '\\\\' and i + 1 < chars.length and chars[i + 1] == '|' do\n            cell += \"|\"\n            i += 2\n            continue\n        end\n        if chars[i] == '|' do\n            cells.push(cell.trim())\n            cell = \"\"\n        else do\n            cell += chars[i]\n        end\n        i += 1\n    end\n    cells.push(cell.trim())\n    return cells\nend\n\n# Block structure of lines[start..<stop].\nprivate function blocks(string[] lines, int start, int stop) returns string\n    var out = \"\"\n    int i = start\n    while i < stop do\n        var line = lines[i]\n        if blank(line) do\n            i += 1\n            continue\n        end\n        # Fenced code.\n        if is_fence(line) do\n            var fence = line.trim_start().slice(0, 3)\n            var language = line.trim_start().slice(3).trim()\n            string[] code = []\n            i += 1\n            while i < stop and not lines[i].trim_start().starts_with(fence) do\n                code.push(lines[i])\n                i += 1\n            end\n            i += 1\n            var cls = \"\"\n            if language != \"\" do\n                cls = \" class=\\\"language-\" + escape(language.split()[0]) + \"\\\"\"\n            end\n            out += \"<pre><code\" + cls + \">\" + escape(\"\\n\".join(code)) + (\"\\n\" if code.length > 0 else \"\") + \"</code></pre>\\n\"\n            continue\n        end\n        # Indented code.\n        if indentation(line) >= 4 do\n            string[] code = []\n            while i < stop and (indentation(lines[i]) >= 4 or blank(lines[i])) do\n                code.push(lines[i].slice(4) if lines[i].length >= 4 else \"\")\n                i += 1\n            end\n            while code.length > 0 and code[code.length - 1].trim() == \"\" do\n                code.pop()\n            end\n            out += \"<pre><code>\" + escape(\"\\n\".join(code)) + \"\\n</code></pre>\\n\"\n            continue\n        end\n        var level = heading_level(line)\n        if level > 0 do\n            var content = line.trim().slice(level).trim()\n            while content.ends_with(\"#\") do\n                content = content.slice(0, content.length - 1)\n            end\n            out += \"<h\" + string(level) + \">\" + inline(content.trim()) + \"</h\" + string(level) + \">\\n\"\n            i += 1\n            continue\n        end\n        if is_rule(line) do\n            out += \"<hr>\\n\"\n            i += 1\n            continue\n        end\n        # Block quotes.\n        if line.trim_start().starts_with(\">\") do\n            string[] inner = []\n            while i < stop and not blank(lines[i]) do\n                var t = lines[i].trim_start()\n                if t.starts_with(\">\") do\n                    t = t.slice(1)\n                    if t.starts_with(\" \") do\n                        t = t.slice(1)\n                    end\n                end\n                inner.push(t)\n                i += 1\n            end\n            out += \"<blockquote>\\n\" + blocks(inner, 0, inner.length) + \"</blockquote>\\n\"\n            continue\n        end\n        # Lists.\n        var marker = list_marker(line)\n        if marker != null do\n            var ordered = marker[0].length > 1\n            var base = indentation(line)\n            var items = \"\"\n            var first = marker[0]\n            while i < stop do\n                var m = list_marker(lines[i])\n                if m == null or indentation(lines[i]) != base or (m[0].length > 1) != ordered do\n                    break\n                end\n                string[] body = [m[1]]\n                i += 1\n                var loose = false\n                while i < stop do\n                    if blank(lines[i]) do\n                        if i + 1 < stop and indentation(lines[i + 1]) > base do\n                            body.push(\"\")\n                            loose = true\n                            i += 1\n                            continue\n                        end\n                        break\n                    end\n                    if indentation(lines[i]) > base do\n                        var cut = base + 2\n                        if ordered do\n                            cut = base + m[0].length + 1\n                        end\n                        body.push(lines[i].slice(cut) if indentation(lines[i]) >= cut else lines[i].trim_start())\n                        i += 1\n                        continue\n                    end\n                    if list_marker(lines[i]) == null and not blank(lines[i]) and heading_level(lines[i]) == 0 do\n                        body[body.length - 1] += \"\\n\" + lines[i].trim()\n                        i += 1\n                        continue\n                    end\n                    break\n                end\n                var head = body[0]\n                var check = \"\"\n                if head.starts_with(\"[ ] \") or head.starts_with(\"[x] \") or head.starts_with(\"[X] \") do\n                    check = \"<input type=\\\"checkbox\\\" disabled\" + (\" checked\" if head[1] != ' ' else \"\") + \"> \"\n                    body[0] = head.slice(4)\n                end\n                var inner = blocks(body, 0, body.length)\n                if not loose and inner.starts_with(\"<p>\") do\n                    # Tight items hold their text without a paragraph.\n                    var close = inner.find(\"</p>\")\n                    inner = inner.slice(3, close) + inner.slice(close + 4)\n                end\n                items += \"<li>\" + check + inner.trim() + \"</li>\\n\"\n                while i < stop and blank(lines[i]) and i + 1 < stop and list_marker(lines[i + 1]) != null and indentation(lines[i + 1]) == base do\n                    i += 1\n                end\n            end\n            if ordered do\n                var number = first.slice(0, first.length - 1)\n                var attr_start = \"\"\n                if number != \"1\" do\n                    attr_start = \" start=\\\"\" + number + \"\\\"\"\n                end\n                out += \"<ol\" + attr_start + \">\\n\" + items + \"</ol>\\n\"\n            else do\n                out += \"<ul>\\n\" + items + \"</ul>\\n\"\n            end\n            continue\n        end\n        # Tables: a header row, a divider, then rows.\n        if line.contains(\"|\") and i + 1 < stop and is_table_divider(lines[i + 1]) do\n            var header = table_cells(line)\n            var divider = table_cells(lines[i + 1])\n            string[] aligns = []\n            for d in divider do\n                var left = d.starts_with(\":\")\n                var right = d.ends_with(\":\")\n                aligns.push(\" style=\\\"text-align: center\\\"\" if left and right else (\" style=\\\"text-align: right\\\"\" if right else (\" style=\\\"text-align: left\\\"\" if left else \"\")))\n            end\n            var table = \"<table>\\n<thead>\\n<tr>\"\n            for c in 0..<header.length do\n                table += \"<th\" + (aligns[c] if c < aligns.length else \"\") + \">\" + inline(header[c]) + \"</th>\"\n            end\n            table += \"</tr>\\n</thead>\\n<tbody>\\n\"\n            i += 2\n            while i < stop and lines[i].contains(\"|\") and not blank(lines[i]) do\n                var cells = table_cells(lines[i])\n                table += \"<tr>\"\n                for c in 0..<header.length do\n                    var cell = cells[c] if c < cells.length else \"\"\n                    table += \"<td\" + (aligns[c] if c < aligns.length else \"\") + \">\" + inline(cell) + \"</td>\"\n                end\n                table += \"</tr>\\n\"\n                i += 1\n            end\n            out += table + \"</tbody>\\n</table>\\n\"\n            continue\n        end\n        # Setext headings: text underlined with === or ---.\n        if i + 1 < stop and lines[i + 1].trim() != \"\" and (lines[i + 1].trim().replace(\"=\", \"\") == \"\" or lines[i + 1].trim().replace(\"-\", \"\") == \"\") and list_marker(line) == null do\n            var tag = \"h1\" if lines[i + 1].trim()[0] == '=' else \"h2\"\n            out += \"<\" + tag + \">\" + inline(line.trim()) + \"</\" + tag + \">\\n\"\n            i += 2\n            continue\n        end\n        # A paragraph: lines up to a blank line or another block.\n        string[] para = []\n        while i < stop and not blank(lines[i]) do\n            var l = lines[i]\n            if para.length > 0 and (heading_level(l) > 0 or is_fence(l) or l.trim_start().starts_with(\">\") or\n                                    (list_marker(l) != null and indentation(l) < 4) or is_rule(l)) do\n                break\n            end\n            para.push(l)\n            i += 1\n        end\n        var joined = \"\"\n        for k in 0..<para.length do\n            var l = para[k]\n            var hard = l.ends_with(\"  \") or (l.ends_with(\"\\\\\") and not l.ends_with(\"\\\\\\\\\"))\n            var t = l.trim()\n            if t.ends_with(\"\\\\\") and hard do\n                t = t.slice(0, t.length - 1)\n            end\n            joined += inline(t)\n            if k + 1 < para.length do\n                joined += \"<br>\\n\" if hard else \"\\n\"\n            end\n        end\n        out += \"<p>\" + joined + \"</p>\\n\"\n    end\n    return out\nend\n\n# Inline markup: code spans, emphasis, links, images, autolinks, and escapes.\nfunction inline(string text) returns string\n    var chars = text.chars()\n    var out = \"\"\n    int i = 0\n    while i < chars.length do\n        var c = chars[i]\n        # Backslash escapes of punctuation.\n        if c == '\\\\' and i + 1 < chars.length and \"\\\\`*_{{}}[]()#+-.!|~<>\\\"\".contains(string(chars[i + 1])) do\n            out += escape(string(chars[i + 1]))\n            i += 2\n            continue\n        end\n        # Code spans: `code` or ``code with ` inside``.\n        if c == '`' do\n            int ticks = 0\n            while i + ticks < chars.length and chars[i + ticks] == '`' do\n                ticks += 1\n            end\n            var fence = \"`\".repeat(ticks)\n            var rest = \"\".join(chars[i + ticks..<chars.length])\n            var close = rest.find(fence)\n            if close >= 0 do\n                out += \"<code>\" + escape(rest.slice(0, close).trim()) + \"</code>\"\n                i += ticks + close + ticks\n                continue\n            end\n            out += fence\n            i += ticks\n            continue\n        end\n        # Autolinks: <https://...> and <name@example.com>.\n        if c == '<' do\n            var rest = \"\".join(chars[i + 1..<chars.length])\n            var close = rest.find(\">\")\n            if close > 0 do\n                var target = rest.slice(0, close)\n                if (target.starts_with(\"http://\") or target.starts_with(\"https://\") or target.starts_with(\"mailto:\")) and not target.contains(\" \") do\n                    out += \"<a href=\\\"\" + escape(target) + \"\\\">\" + escape(target) + \"</a>\"\n                    i += close + 2\n                    continue\n                end\n                if target.contains(\"@\") and not target.contains(\" \") and not target.contains(\":\") do\n                    out += \"<a href=\\\"mailto:\" + escape(target) + \"\\\">\" + escape(target) + \"</a>\"\n                    i += close + 2\n                    continue\n                end\n            end\n        end\n        # Images and links: ![alt](src \"title\") and [text](href \"title\").\n        if (c == '!' and i + 1 < chars.length and chars[i + 1] == '[') or c == '[' do\n            var image = c == '!'\n            var open = i + 1 if image else i\n            var link = link_at(chars, open)\n            if link != null do\n                var label = link[0]\n                var target = link[1]\n                var title = link[2]\n                var title_attr = \"\"\n                if title != \"\" do\n                    title_attr = \" title=\\\"\" + escape(title) + \"\\\"\"\n                end\n                if image do\n                    out += \"<img src=\\\"\" + escape(target) + \"\\\" alt=\\\"\" + escape(label) + \"\\\"\" + title_attr + \">\"\n                else do\n                    out += \"<a href=\\\"\" + escape(target) + \"\\\"\" + title_attr + \">\" + inline(label) + \"</a>\"\n                end\n                i = int(link[3])\n                continue\n            end\n        end\n        # Strong, emphasis, and strikethrough.\n        if c == '*' or c == '_' or c == '~' do\n            int run = 0\n            while i + run < chars.length and chars[i + run] == c do\n                run += 1\n            end\n            var word_inside = c == '_' and i > 0 and is_word(chars[i - 1])\n            if (c != '~' or run == 2) and not word_inside and i + run < chars.length and chars[i + run] != ' ' do\n                var width = 2 if run >= 2 else 1\n                var marker = string(c).repeat(width)\n                var rest = \"\".join(chars[i + width..<chars.length])\n                var close = closing(rest, marker, c)\n                if close > 0 do\n                    var tag = \"del\" if c == '~' else (\"strong\" if width == 2 else \"em\")\n                    out += \"<\" + tag + \">\" + inline(rest.slice(0, close)) + \"</\" + tag + \">\"\n                    i += width + close + width\n                    continue\n                end\n            end\n            out += escape(string(c).repeat(run))\n            i += run\n            continue\n        end\n        out += escape(string(c))\n        i += 1\n    end\n    return out\nend\n\nprivate function is_word(char c) returns bool\n    return (c >= 'a' and c <= 'z') or (c >= 'A' and c <= 'Z') or (c >= '0' and c <= '9')\nend\n\n# Where `marker` closes emphasis in `rest` (not after a space), or -1.\nprivate function closing(string rest, string marker, char c) returns int\n    int from = 0\n    while true do\n        var at = rest.slice(from).find(marker)\n        if at < 0 do\n            return -1\n        end\n        at += from\n        var after = at + marker.length\n        var before_ok = at > 0 and rest[at - 1] != ' '\n        var after_ok = after >= rest.length or rest[after] != c\n        if c == '_' and after < rest.length and is_word(rest[after]) do\n            after_ok = false\n        end\n        if before_ok and after_ok do\n            return at\n        end\n        from = at + 1\n    end\n    return -1\nend\n\n# A link starting at the `[` at `open`: [label, target, title, the index after it], or null.\nprivate function link_at(char[] chars, int open) returns string[]?\n    int depth = 0\n    int k = open\n    while k < chars.length do\n        if chars[k] == '\\\\' do\n            k += 2\n            continue\n        end\n        if chars[k] == '[' do\n            depth += 1\n        else if chars[k] == ']' do\n            depth -= 1\n            if depth == 0 do\n                break\n            end\n        end\n        k += 1\n    end\n    if k >= chars.length or k + 1 >= chars.length or chars[k + 1] != '(' do\n        return null\n    end\n    var label = \"\".join(chars[open + 1..<k])\n    int j = k + 2\n    int parens = 0\n    var inside = \"\"\n    while j < chars.length do\n        if chars[j] == '(' do\n            parens += 1\n        else if chars[j] == ')' do\n            if parens == 0 do\n                break\n            end\n            parens -= 1\n        end\n        inside += chars[j]\n        j += 1\n    end\n    if j >= chars.length do\n        return null\n    end\n    var target = inside.trim()\n    var title = \"\"\n    var space = target.find(\" \\\"\")\n    if space > 0 and target.ends_with(\"\\\"\") do\n        title = target.slice(space + 2, target.length - 1)\n        target = target.slice(0, space)\n    end\n    if target.starts_with(\"<\") and target.ends_with(\">\") do\n        target = target.slice(1, target.length - 1)\n    end\n    return [label, target, title, string(j + 1)]\nend\n",
  bench: "# Timing and comparing code.\n#\n#     import bench\n#     var fast = bench.run(\"join\", function()\n#         var s = \"-\".join([\"a\", \"b\", \"c\"])\n#     end)\n#     var slow = bench.run(\"concat\", function()\n#         var s = \"a\" + \"-\" + \"b\" + \"-\" + \"c\"\n#     end)\n#     print bench.compare([fast, slow])\n#\n# `run` warms the code up, then repeats it in batches until about `seconds` have passed, so\n# quick and slow code both get a steady reading. Each batch is timed with the monotonic clock;\n# the result keeps the per-call time of every batch for the mean, median, best, and spread.\nimport time\nimport math\n\n# The timings of one benchmark, in seconds per call.\nclass result\n    string name\n    int calls\n    double mean\n    double median\n    double best\n    double worst\n    double deviation\n\n    # Calls per second at the median time.\n    function per_second returns double\n        if this.median <= 0.0 do\n            return 0.0\n        end\n        return 1.0 / this.median\n    end\n\n    # The spread as a percentage of the mean.\n    function spread returns double\n        if this.mean <= 0.0 do\n            return 0.0\n        end\n        return this.deviation / this.mean * 100.0\n    end\n\n    function to_string returns string\n        return this.name + \": \" + duration(this.median) + \"/call (best \" + duration(this.best) +\n            \", +-\" + string(math.round(this.spread() * 10.0) / 10.0) + \"%, \" + string(this.calls) +\n            \" calls)\"\n    end\nend\n\n# A stopwatch: `var t = bench.timer()`, then `t.lap()` and `t.elapsed()`.\nclass timer\n    double started = time.monotonic()\n    double last = time.monotonic()\n\n    # Seconds since the previous lap (or the start), starting a new lap.\n    function lap returns double\n        var now = time.monotonic()\n        var seconds = now - this.last\n        this.last = now\n        return seconds\n    end\n\n    # Seconds since the start.\n    function elapsed returns double\n        return time.monotonic() - this.started\n    end\n\n    function reset\n        this.started = time.monotonic()\n        this.last = this.started\n    end\nend\n\n# The seconds one call of `work` takes.\nfunction seconds(function() returns void work) returns double\n    var start = time.monotonic()\n    work()\n    return time.monotonic() - start\nend\n\n# A duration in the largest unit that keeps it above 1: ns, us, ms, or s.\nfunction duration(double seconds) returns string\n    var value = seconds\n    var unit = \"s\"\n    if seconds < 0.000001 do\n        value = seconds * 1000000000.0\n        unit = \"ns\"\n    else if seconds < 0.001 do\n        value = seconds * 1000000.0\n        unit = \"us\"\n    else if seconds < 1.0 do\n        value = seconds * 1000.0\n        unit = \"ms\"\n    end\n    var digits = 2\n    if value >= 100.0 do\n        digits = 0\n    else if value >= 10.0 do\n        digits = 1\n    end\n    var scale = math.pow(10.0, double(digits))\n    var rounded = math.round(value * scale) / scale\n    if digits == 0 do\n        return string(int(rounded)) + \" \" + unit\n    end\n    return string(rounded) + \" \" + unit\nend\n\n# Times `work` for about `seconds` (after a short warm-up) and returns the result.\nfunction measure(string name, function() returns void work, double seconds = 1.0) returns result\n    # Warm up, and find a batch size that takes about 10 ms.\n    int batch = 1\n    while true do\n        var start = time.monotonic()\n        for i in 0..<batch do\n            work()\n        end\n        var took = time.monotonic() - start\n        if took >= 0.01 or batch >= 1000000000 do\n            break\n        end\n        if took < 0.001 do\n            batch *= 10\n        else do\n            batch *= 2\n        end\n    end\n    double[] samples = []\n    int calls = 0\n    var begin = time.monotonic()\n    while samples.length < 5 or (time.monotonic() - begin < seconds and samples.length < 10000) do\n        var start = time.monotonic()\n        for i in 0..<batch do\n            work()\n        end\n        samples.push((time.monotonic() - start) / double(batch))\n        calls += batch\n    end\n    return summarize(name, samples, calls)\nend\n\n# Times `work`, prints the result, and returns it.\nfunction run(string name, function() returns void work, double seconds = 1.0) returns result\n    var r = measure(name, work, seconds)\n    print r\n    return r\nend\n\n# Statistics of per-call times.\nfunction summarize(string name, double[] samples, int calls) returns result\n    var sorted = samples.copy()\n    sorted.sort()\n    double total = 0.0\n    for s in sorted do\n        total += s\n    end\n    var mean = total / double(sorted.length)\n    double squares = 0.0\n    for s in sorted do\n        squares += (s - mean) * (s - mean)\n    end\n    var middle = sorted.length // 2\n    var median = sorted[middle]\n    if sorted.length % 2 == 0 do\n        median = (sorted[middle - 1] + sorted[middle]) / 2.0\n    end\n    return result(name, calls, mean, median, sorted[0], sorted[sorted.length - 1],\n                  math.sqrt(squares / double(sorted.length)))\nend\n\n# A table of results, fastest first, with each one's speed relative to the fastest.\nfunction compare(result[] results) returns string\n    if results.length == 0 do\n        return \"\"\n    end\n    var sorted = results.copy()\n    sorted.sort(function(result a, result b) => a.median < b.median)\n    var fastest = sorted[0].median\n    int width = 4\n    for r in sorted do\n        if r.name.length > width do\n            width = r.name.length\n        end\n    end\n    var out = \"name\".pad_end(width) + \"  \" + \"median\".pad_start(10) + \"  \" + \"best\".pad_start(10) + \"  relative\\n\"\n    for r in sorted do\n        var relative = \"fastest\"\n        if r != sorted[0] and fastest > 0.0 do\n            relative = string(math.round(r.median / fastest * 100.0) / 100.0) + \"x slower\"\n        end\n        out += r.name.pad_end(width) + \"  \" + duration(r.median).pad_start(10) + \"  \" +\n            duration(r.best).pad_start(10) + \"  \" + relative + \"\\n\"\n    end\n    return out\nend\n",
  ansi: "# Colors, styles, cursor control, and prompts for terminal programs.\n#\n#     import ansi\n#     print ansi.green(\"ok\"), ansi.bold(\"3 files\"), ansi.rgb(\"warm\", 255, 160, 60)\n#     var name = ansi.prompt(\"Name\", \"world\")\n#     if ansi.confirm(\"Overwrite?\") do\n#         print ansi.progress(3, 10)\n#     end\n#\n# Styling functions return strings, so they compose: `ansi.bold(ansi.red(\"x\"))`. Colors are left\n# out (the text is returned unchanged) when the NO_COLOR environment variable is set or TERM is\n# \"dumb\"; `ansi.set_enabled(true)` forces them on, as for FORCE_COLOR.\nimport io\nimport os\n\nconst string ESC = \"\\u{1B}[\"\n\nbool active = detect()\n\nprivate function detect returns bool\n    if os.env(\"FORCE_COLOR\") != \"\" do\n        return true\n    end\n    return os.env(\"NO_COLOR\") == \"\" and os.env(\"TERM\") != \"dumb\"\nend\n\n# Whether styling functions add escape codes.\nfunction enabled returns bool\n    return active\nend\n\n# Turns escape codes on or off for every later call.\nfunction set_enabled(bool on)\n    active = on\nend\n\n# `text` wrapped in the SGR codes `codes` (such as \"1;31\") and a reset.\nfunction style(string text, string codes) returns string\n    if not active or codes == \"\" do\n        return text\n    end\n    return ESC + codes + \"m\" + text + ESC + \"0m\"\nend\n\nfunction bold(string text) returns string\n    return style(text, \"1\")\nend\nfunction dim(string text) returns string\n    return style(text, \"2\")\nend\nfunction italic(string text) returns string\n    return style(text, \"3\")\nend\nfunction underline(string text) returns string\n    return style(text, \"4\")\nend\nfunction inverse(string text) returns string\n    return style(text, \"7\")\nend\nfunction strike(string text) returns string\n    return style(text, \"9\")\nend\n\nfunction black(string text) returns string\n    return style(text, \"30\")\nend\nfunction red(string text) returns string\n    return style(text, \"31\")\nend\nfunction green(string text) returns string\n    return style(text, \"32\")\nend\nfunction yellow(string text) returns string\n    return style(text, \"33\")\nend\nfunction blue(string text) returns string\n    return style(text, \"34\")\nend\nfunction magenta(string text) returns string\n    return style(text, \"35\")\nend\nfunction cyan(string text) returns string\n    return style(text, \"36\")\nend\nfunction white(string text) returns string\n    return style(text, \"37\")\nend\nfunction gray(string text) returns string\n    return style(text, \"90\")\nend\n\n# A named color: black, red, green, yellow, blue, magenta, cyan, white, gray, or a bright_\n# variant (bright_red); with `background`, the background color instead.\nfunction color(string text, string name, bool background = false) returns string\n    var names = [\"black\", \"red\", \"green\", \"yellow\", \"blue\", \"magenta\", \"cyan\", \"white\"]\n    var bright = name.starts_with(\"bright_\")\n    var base = name\n    if bright do\n        base = name.slice(7)\n    end\n    if base == \"gray\" or base == \"grey\" do\n        return style(text, \"100\" if background else \"90\")\n    end\n    for i in 0..<names.length do\n        if names[i] == base do\n            var code = (40 if background else 30) + i + (60 if bright else 0)\n            return style(text, string(code))\n        end\n    end\n    throw ValueError(\"unknown color '\" + name + \"'\")\nend\n\n# 24-bit color (most terminals); `background` colors behind the text.\nfunction rgb(string text, int r, int g, int b, bool background = false) returns string\n    return style(text, (\"48\" if background else \"38\") + \";2;\" + string(r) + \";\" + string(g) + \";\" + string(b))\nend\n\n# One of the 256 palette colors.\nfunction color256(string text, int index, bool background = false) returns string\n    return style(text, (\"48\" if background else \"38\") + \";5;\" + string(index))\nend\n\n# `text` without escape sequences.\nfunction strip(string text) returns string\n    var out = \"\"\n    var chars = text.chars()\n    int i = 0\n    while i < chars.length do\n        if chars[i] == '\\u{1B}' and i + 1 < chars.length and chars[i + 1] == '[' do\n            i += 2\n            while i < chars.length and not ((chars[i] >= 'A' and chars[i] <= 'Z') or (chars[i] >= 'a' and chars[i] <= 'z')) do\n                i += 1\n            end\n            i += 1\n            continue\n        end\n        out += chars[i]\n        i += 1\n    end\n    return out\nend\n\n# The number of characters `text` shows, without escape sequences.\nfunction width(string text) returns int\n    return strip(text).length\nend\n\n# `text` padded with spaces to show `columns` characters (styled text keeps its codes).\nfunction pad(string text, int columns) returns string\n    var shown = width(text)\n    return text if shown >= columns else text + \" \".repeat(columns - shown)\nend\n\n# Cursor and screen control sequences, to write with io.write.\nfunction up(int n = 1) returns string\n    return ESC + string(n) + \"A\"\nend\nfunction down(int n = 1) returns string\n    return ESC + string(n) + \"B\"\nend\nfunction forward(int n = 1) returns string\n    return ESC + string(n) + \"C\"\nend\nfunction back(int n = 1) returns string\n    return ESC + string(n) + \"D\"\nend\n# Moves to a 1-based row and column.\nfunction move_to(int row, int column) returns string\n    return ESC + string(row) + \";\" + string(column) + \"H\"\nend\nfunction clear_screen returns string\n    return ESC + \"2J\" + ESC + \"H\"\nend\nfunction clear_line returns string\n    return \"\\r\" + ESC + \"2K\"\nend\nfunction hide_cursor returns string\n    return ESC + \"?25l\"\nend\nfunction show_cursor returns string\n    return ESC + \"?25h\"\nend\nfunction save_cursor returns string\n    return \"\\u{1B}7\"\nend\nfunction restore_cursor returns string\n    return \"\\u{1B}8\"\nend\n\n# Writes `text` over the current line, as for a status that keeps changing.\nfunction status(string text)\n    io.write(clear_line() + text)\n    io.flush()\nend\n\n# A progress bar such as `[#########-----------]  45%`.\nfunction progress(int done, int total, int columns = 30) returns string\n    var fraction = 1.0 if total <= 0 else double(done) / double(total)\n    if fraction < 0.0 do\n        fraction = 0.0\n    end\n    if fraction > 1.0 do\n        fraction = 1.0\n    end\n    var filled = int(fraction * double(columns))\n    var percent = string(int(fraction * 100.0)).pad_start(3)\n    return \"[\" + green(\"#\".repeat(filled)) + dim(\"-\".repeat(columns - filled)) + \"] \" + percent + \"%\"\nend\n\n# Asks a question and returns the answer, or `default_value` for an empty answer or the end\n# of input.\nfunction prompt(string question, string default_value = \"\") returns string\n    var shown = bold(question)\n    if default_value != \"\" do\n        shown += \" \" + dim(\"(\" + default_value + \")\")\n    end\n    io.write(shown + \": \")\n    io.flush()\n    var line = io.read_line()\n    if line == null do\n        return default_value\n    end\n    var answer = line.trim()\n    return default_value if answer == \"\" else answer\nend\n\n# Asks a yes/no question; an empty answer is `default_value`.\nfunction confirm(string question, bool default_value = false) returns bool\n    while true do\n        io.write(bold(question) + \" \" + dim(\"[Y/n]\" if default_value else \"[y/N]\") + \" \")\n        io.flush()\n        var line = io.read_line()\n        if line == null do\n            return default_value\n        end\n        var answer = line.trim().lower()\n        if answer == \"\" do\n            return default_value\n        end\n        if answer == \"y\" or answer == \"yes\" do\n            return true\n        end\n        if answer == \"n\" or answer == \"no\" do\n            return false\n        end\n        print yellow(\"Please answer y or n.\")\n    end\n    return default_value\nend\n\n# Shows numbered options and returns the index chosen (`default_index` for an empty answer).\nfunction choose(string question, string[] options, int default_index = 0) returns int\n    print bold(question)\n    for i in 0..<options.length do\n        var marker = cyan(\">\") if i == default_index else \" \"\n        print \" \" + marker + \" \" + string(i + 1) + \". \" + options[i]\n    end\n    while true do\n        io.write(dim(\"choose 1-\" + string(options.length)) + \" \" + dim(\"(\" + string(default_index + 1) + \")\") + \": \")\n        io.flush()\n        var line = io.read_line()\n        if line == null or line.trim() == \"\" do\n            return default_index\n        end\n        try\n            var n = int(line.trim())\n            if n >= 1 and n <= options.length do\n                return n - 1\n            end\n        catch CastError e\n        end\n        for i in 0..<options.length do\n            if options[i].lower() == line.trim().lower() do\n                return i\n            end\n        end\n        print yellow(\"Enter a number from 1 to \" + string(options.length) + \".\")\n    end\n    return default_index\nend\n\n# Rows of cells as aligned columns; the first row is bold when `header` is true.\nfunction table(string[][] rows, bool header = true) returns string\n    int[] widths = []\n    for row in rows do\n        for i in 0..<row.length do\n            if i >= widths.length do\n                widths.push(0)\n            end\n            if width(row[i]) > widths[i] do\n                widths[i] = width(row[i])\n            end\n        end\n    end\n    var out = \"\"\n    for r in 0..<rows.length do\n        var line = \"\"\n        for i in 0..<rows[r].length do\n            var cell = pad(rows[r][i], widths[i]) if i + 1 < rows[r].length else rows[r][i]\n            line += (\"  \" if i > 0 else \"\") + (bold(cell) if header and r == 0 else cell)\n        end\n        out += line + \"\\n\"\n    end\n    return out\nend\n",
  cli: "# Command-line programs: flags, options, positional arguments, and subcommands, with generated\n# --help (and --version when the program has one).\n#\n#     import cli\n#     var app = cli.app(\"notes\", \"Keeps notes.\", \"1.2.0\")\n#     app.flag(\"verbose\", \"v\", \"print more\")\n#     var add = app.command(\"add\", \"add a note\")\n#     add.option(\"tag\", \"t\", \"a tag for the note\", \"misc\")\n#     add.positional(\"text\", \"the note\")\n#     var list = app.command(\"list\", \"show notes\")\n#     list.option(\"limit\", \"n\", \"how many to show\", \"10\")\n#\n#     var args = app.parse()             # os.args() by default\n#     match args.command\n#         case \"add\" do\n#             print \"adding\", args.get(\"text\"), \"tagged\", args.get(\"tag\")\n#         case \"list\" do\n#             print \"showing\", args.integer(\"limit\")\n#         else do\n#             print app.help()\n#     end\n#\n# Flags and options of a program also apply after its subcommands (`notes add -v hi`). `--x=1`,\n# `-x 1`, `-x1`, combined flags (`-vq`), and `--` (everything after it is positional) work as in\n# most tools. `parse` prints help and exits 0 for -h/--help, prints the version for --version,\n# and prints the problem with a usage line to standard error and exits 2 for a bad command line;\n# `parse_or_throw` raises `cli.usage_error` instead.\nimport io\nimport os\n\n# Raised by parse_or_throw for an invalid command line; `help` is the text to show with it.\nclass usage_error\n    string message\n    string help = \"\"\nend\n\n# One declared flag, option, or positional argument.\nclass argument\n    string name\n    string short = \"\"\n    string help = \"\"\n    bool takes_value = false\n    string default_value = \"\"\n    bool required = false\n    bool many = false\n    string env = \"\"\nend\n\n# The parsed command line.\nclass result\n    # The subcommand chosen, \"\" for none; nested subcommands are joined by spaces (\"remote add\").\n    string command = \"\"\n    map<string, string> values = {}\n    map<string, bool> flags = {}\n    map<string, string[]> lists = {}\n\n    # Whether a flag was given.\n    function flag(string name) returns bool\n        if name in this.flags do\n            return this.flags[name]\n        end\n        return false\n    end\n\n    # An option or positional value: the last one given, its default, or \"\".\n    function get(string name) returns string\n        if name in this.values do\n            return this.values[name]\n        end\n        return \"\"\n    end\n\n    # Whether an option or positional has a value (given or by default).\n    function has(string name) returns bool\n        return name in this.values\n    end\n\n    # A value as an int; raises ValueError for other text.\n    function integer(string name) returns int\n        var text = this.get(name)\n        try\n            return int(text)\n        catch CastError e\n            throw ValueError(name + \" expects a whole number, got '\" + text + \"'\")\n        end\n    end\n\n    # A value as a double; raises ValueError for other text.\n    function number(string name) returns double\n        var text = this.get(name)\n        try\n            return double(text)\n        catch CastError e\n            throw ValueError(name + \" expects a number, got '\" + text + \"'\")\n        end\n    end\n\n    # Every value of a repeated option or of a positional that takes several.\n    function list(string name) returns string[]\n        if name in this.lists do\n            return this.lists[name]\n        end\n        if name in this.values do\n            return [this.values[name]]\n        end\n        return []\n    end\nend\n\n# A program, or one of its subcommands.\nclass app\n    string name\n    string description = \"\"\n    string version = \"\"\n    argument[] options = []\n    argument[] positionals = []\n    app[] commands = []\n    string path = \"\"\n\n    # A switch: --name, or -s with a one-letter short name.\n    function flag(string name, string short = \"\", string help = \"\") returns app\n        this.options.push(argument(name, short, help))\n        return this\n    end\n\n    # An option with a value: --name value, --name=value, -s value, or -svalue. With `env`, an\n    # environment variable supplies the value when the option is not given.\n    function option(string name, string short = \"\", string help = \"\", string default_value = \"\",\n                    bool required = false, string env = \"\") returns app\n        this.options.push(argument(name, short, help, true, default_value, required, false, env))\n        return this\n    end\n\n    # A positional argument; `many` takes every remaining one (it must come last).\n    function positional(string name, string help = \"\", bool many = false, bool required = true,\n                        string default_value = \"\") returns app\n        this.positionals.push(argument(name, \"\", help, true, default_value, required, many))\n        return this\n    end\n\n    # Declares a subcommand and returns it, to declare its own arguments.\n    function command(string name, string help = \"\") returns app\n        var sub = app(name, help)\n        sub.path = (this.path + \" \" if this.path != \"\" else this.name + \" \") + name\n        this.commands.push(sub)\n        return sub\n    end\n\n    # The usage line, such as `usage: notes add [options] TEXT`.\n    function usage returns string\n        var line = \"usage: \" + (this.path if this.path != \"\" else this.name)\n        if this.options.length > 0 do\n            line += \" [options]\"\n        end\n        if this.commands.length > 0 do\n            line += \" <command>\"\n        end\n        for p in this.positionals do\n            var shown = p.name.upper() + (\"...\" if p.many else \"\")\n            line += (\" \" + shown if p.required else \" [\" + shown + \"]\")\n        end\n        return line\n    end\n\n    # The help text: usage, description, commands, arguments, and options.\n    function help returns string\n        var out = this.usage() + \"\\n\"\n        if this.description != \"\" do\n            out += \"\\n\" + this.description + \"\\n\"\n        end\n        if this.commands.length > 0 do\n            out += \"\\ncommands:\\n\"\n            for c in this.commands do\n                out += \"  \" + c.name.pad_end(24) + c.description + \"\\n\"\n            end\n        end\n        if this.positionals.length > 0 do\n            out += \"\\narguments:\\n\"\n            for p in this.positionals do\n                var text = p.help\n                if p.default_value != \"\" do\n                    text += \" (default: \" + p.default_value + \")\"\n                end\n                out += \"  \" + p.name.upper().pad_end(24) + text + \"\\n\"\n            end\n        end\n        out += \"\\noptions:\\n\"\n        out += \"  \" + \"-h, --help\".pad_end(24) + \"show this help and exit\\n\"\n        if this.version != \"\" do\n            out += \"  \" + \"--version\".pad_end(24) + \"show the version and exit\\n\"\n        end\n        for o in this.options do\n            var names = \"    --\" + o.name\n            if o.short != \"\" do\n                names = \"-\" + o.short + \", --\" + o.name\n            end\n            if o.takes_value do\n                names += \" \" + o.name.upper()\n            end\n            var text = o.help\n            if o.default_value != \"\" do\n                text += \" (default: \" + o.default_value + \")\"\n            end\n            if o.env != \"\" do\n                text += \" [$\" + o.env + \"]\"\n            end\n            if o.required do\n                text += \" (required)\"\n            end\n            out += \"  \" + names.pad_end(24) + text + \"\\n\"\n        end\n        if this.commands.length > 0 do\n            out += \"\\nRun '\" + (this.path if this.path != \"\" else this.name) + \" <command> --help' for a command's options.\\n\"\n        end\n        return out\n    end\n\n    # Parses arguments (the program's own by default), raising usage_error for an invalid\n    # command line. For --help the message is \"help\", for --version \"version\".\n    function parse_or_throw(string[] arguments = os.args()) returns result\n        var out = result()\n        argument[] known = []\n        this.parse_into(arguments, 0, out, known)\n        return out\n    end\n\n    # Parses arguments (the program's own by default); see the module comment for what it\n    # prints and when it exits.\n    function parse(string[] arguments = os.args()) returns result\n        try\n            return this.parse_or_throw(arguments)\n        catch usage_error problem\n            if problem.message == \"help\" do\n                io.write(problem.help)\n                os.exit(0)\n            end\n            if problem.message == \"version\" do\n                print this.name + \" \" + this.version\n                os.exit(0)\n            end\n            io.write_error(this.name + \": \" + problem.message + \"\\n\" + problem.help.lines()[0] + \"\\n\")\n            io.write_error(\"Try '\" + this.name + \" --help' for more information.\\n\")\n            os.exit(2)\n        end\n        return result()\n    end\n\n    private function find(argument[] known, string name, bool short) returns argument?\n        for i in 0..<known.length do\n            var o = known[known.length - 1 - i]\n            if (short and o.short == name) or (not short and o.name == name) do\n                return o\n            end\n        end\n        return null\n    end\n\n    private function store(result out, argument o, string value, string[] given)\n        if o.name in given do\n            out.lists[o.name].push(value)\n        else do\n            given.push(o.name)\n            out.lists[o.name] = [value]\n        end\n        out.values[o.name] = value\n    end\n\n    private function parse_into(string[] arguments, int first, result out, argument[] known) returns void\n        for o in this.options do\n            known.push(o)\n            if o.takes_value and o.default_value != \"\" do\n                out.values[o.name] = o.default_value\n            end\n            if o.takes_value and o.env != \"\" and os.env(o.env) != \"\" do\n                out.values[o.name] = os.env(o.env)\n            end\n        end\n        for p in this.positionals do\n            if p.default_value != \"\" do\n                out.values[p.name] = p.default_value\n            end\n        end\n        string[] loose = []\n        string[] given = []\n        bool literal = false\n        int i = first\n        while i < arguments.length do\n            var a = arguments[i]\n            i += 1\n            if literal or a == \"-\" or not a.starts_with(\"-\") do\n                # The first positional word may name a subcommand.\n                if not literal and loose.length == 0 and this.commands.length > 0 do\n                    for c in this.commands do\n                        if c.name == a do\n                            out.command = (out.command + \" \" if out.command != \"\" else \"\") + a\n                            this.check_required(out, given)\n                            c.parse_into(arguments, i, out, known)\n                            return\n                        end\n                    end\n                    throw usage_error(\"unknown command '\" + a + \"'\", this.help())\n                end\n                loose.push(a)\n                continue\n            end\n            if a == \"--\" do\n                literal = true\n                continue\n            end\n            if a == \"-h\" or a == \"--help\" do\n                throw usage_error(\"help\", this.help())\n            end\n            if a == \"--version\" and this.version != \"\" do\n                throw usage_error(\"version\", this.help())\n            end\n            if a.starts_with(\"--\") do\n                var body = a.slice(2)\n                var equals = body.find(\"=\")\n                var name = body\n                if equals >= 0 do\n                    name = body.slice(0, equals)\n                end\n                var found = this.find(known, name, false)\n                if found == null do\n                    throw usage_error(\"unknown option --\" + name + this.suggest(known, name), this.help())\n                end\n                if not found.takes_value do\n                    if equals >= 0 do\n                        throw usage_error(\"--\" + name + \" does not take a value\", this.help())\n                    end\n                    out.flags[name] = true\n                    continue\n                end\n                var value = \"\"\n                if equals >= 0 do\n                    value = body.slice(equals + 1)\n                else do\n                    if i >= arguments.length do\n                        throw usage_error(\"--\" + name + \" needs a value\", this.help())\n                    end\n                    value = arguments[i]\n                    i += 1\n                end\n                this.store(out, found, value, given)\n                continue\n            end\n            # Short options: -v, -vq (several flags), -o value, -ovalue.\n            var letters = a.slice(1).chars()\n            int k = 0\n            while k < letters.length do\n                var letter = string(letters[k])\n                var found = this.find(known, letter, true)\n                if found == null do\n                    throw usage_error(\"unknown option -\" + letter, this.help())\n                end\n                if not found.takes_value do\n                    out.flags[found.name] = true\n                    k += 1\n                    continue\n                end\n                var rest = a.slice(k + 2)\n                if rest == \"\" do\n                    if i >= arguments.length do\n                        throw usage_error(\"-\" + letter + \" needs a value\", this.help())\n                    end\n                    rest = arguments[i]\n                    i += 1\n                end\n                this.store(out, found, rest, given)\n                k = letters.length\n            end\n        end\n        int next = 0\n        for p in this.positionals do\n            if p.many do\n                string[] rest = []\n                while next < loose.length do\n                    rest.push(loose[next])\n                    next += 1\n                end\n                if rest.length == 0 and p.required and p.default_value == \"\" do\n                    throw usage_error(\"missing \" + p.name.upper(), this.help())\n                end\n                if rest.length > 0 do\n                    out.lists[p.name] = rest\n                    out.values[p.name] = rest[rest.length - 1]\n                end\n            else if next < loose.length do\n                out.values[p.name] = loose[next]\n                next += 1\n            else if p.required and p.default_value == \"\" do\n                throw usage_error(\"missing \" + p.name.upper(), this.help())\n            end\n        end\n        if next < loose.length do\n            throw usage_error(\"unexpected argument '\" + loose[next] + \"'\", this.help())\n        end\n        this.check_required(out, given)\n    end\n\n    private function check_required(result out, string[] given) returns void\n        for o in this.options do\n            if o.required and not (o.name in out.values) do\n                throw usage_error(\"--\" + o.name + \" is required\", this.help())\n            end\n        end\n    end\n\n    # \" (did you mean --verbose?)\" for a close option name, or \"\".\n    private function suggest(argument[] known, string name) returns string\n        for o in known do\n            if o.name.starts_with(name) or name.starts_with(o.name) or\n               (o.name.length > 2 and name.contains(o.name.slice(0, 3))) do\n                return \" (did you mean --\" + o.name + \"?)\"\n            end\n        end\n        return \"\"\n    end\nend\n",
/* END LIBRARIES */
};

/* =========================================================================================
 * public API
 * ========================================================================================= */
function run(source, opts) {
  opts = opts || {};
  const I = new Interp(opts);
  if (opts.stdin) I.stdin = opts.stdin.slice();
  I.mainName = opts.name || "main.fw"; I.mainSource = source;
  const r = I.run(source, opts.name);
  r.interp = I;
  // an app: a top-level returned element, a served "/" route, or a desktop window
  if (r.status === 0 && !(r.value instanceof FwElement)) {
    const root = I.routes.find(x => x.route === "/") || I.routes[0];
    if (root) {
      try {
        const v = I.call(root.handler, root.handler instanceof FwFunc && root.handler.params.length ? [requestFor(I, root.route)] : []);
        if (v instanceof FwElement) r.value = v;
        else if (v instanceof Instance && v.cls.name === "web.response") r.html = str(I, v.f.get("body"));
        else if (typeof v === "string") r.text = v;
        r.served = root.route;
      } catch (e) {
        if (e instanceof FwThrow) { I.report(I.runtimeReport(e)); r.status = 1; } else throw e;
      }
    } else if (I.windows.length && I.windows[0].tree) { r.value = I.windows[0].tree; r.window = I.windows[0]; }
  }
  return r;
}
function requestFor(I, path) {
  const c = new FwClass("web.request");
  c.ownFields = ["method", "path", "query", "headers", "body", "params", "form"].map(name => ({ name }));
  const r = new Instance(c);
  r.f.set("method", "GET"); r.f.set("path", path); r.f.set("query", ""); r.f.set("headers", new FwMap());
  r.f.set("body", ""); r.f.set("params", new FwMap()); r.f.set("form", new FwMap());
  return r;
}

class Session {
  constructor(opts) { this.I = new Interp(opts || {}); }
  exec(source) { return this.I.run(source, "repl", true); }
}

const api = { run, parse, bareCalls, Session, Interp, FwElement, FwFunc, Bound, Native, CompileError, formatDiagnostic, compileReport, excerptParts, version: VERSION_NUMBER + " (beta-21) flywheel.js" };
root.Flywheel = api;
if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof self !== "undefined" ? self : typeof globalThis !== "undefined" ? globalThis : this);
