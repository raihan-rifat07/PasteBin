"use strict";

const LANGUAGES = [
  { id: "markdown", label: "Markdown" },
  { id: "plaintext", label: "Plain text" },
  { id: "bash", label: "Bash / Shell" },
  { id: "shell", label: "Shell session" },
  { id: "c", label: "C" },
  { id: "cpp", label: "C++" },
  { id: "csharp", label: "C#" },
  { id: "css", label: "CSS" },
  { id: "diff", label: "Diff" },
  { id: "dockerfile", label: "Dockerfile" },
  { id: "go", label: "Go" },
  { id: "graphql", label: "GraphQL" },
  { id: "html", label: "HTML / XML" },
  { id: "http", label: "HTTP" },
  { id: "ini", label: "INI / TOML" },
  { id: "java", label: "Java" },
  { id: "javascript", label: "JavaScript" },
  { id: "json", label: "JSON" },
  { id: "jsx", label: "JSX" },
  { id: "kotlin", label: "Kotlin" },
  { id: "less", label: "Less" },
  { id: "lua", label: "Lua" },
  { id: "makefile", label: "Makefile" },
  { id: "nginx", label: "Nginx config" },
  { id: "objectivec", label: "Objective-C" },
  { id: "perl", label: "Perl" },
  { id: "php", label: "PHP" },
  { id: "powershell", label: "PowerShell" },
  { id: "properties", label: "Properties" },
  { id: "python", label: "Python" },
  { id: "r", label: "R" },
  { id: "ruby", label: "Ruby" },
  { id: "rust", label: "Rust" },
  { id: "scala", label: "Scala" },
  { id: "scss", label: "SCSS" },
  { id: "sql", label: "SQL" },
  { id: "swift", label: "Swift" },
  { id: "toml", label: "TOML" },
  { id: "tsx", label: "TSX" },
  { id: "typescript", label: "TypeScript" },
  { id: "yaml", label: "YAML" },
  { id: "ada", label: "Ada" },
  { id: "apache", label: "Apache config" },
  { id: "arduino", label: "Arduino" },
  { id: "asm", label: "Assembly" },
  { id: "awk", label: "AWK" },
  { id: "basic", label: "BASIC" },
  { id: "clojure", label: "Clojure" },
  { id: "cmake", label: "CMake" },
  { id: "coffeescript", label: "CoffeeScript" },
  { id: "crystal", label: "Crystal" },
  { id: "d", label: "D" },
  { id: "dart", label: "Dart" },
  { id: "delphi", label: "Delphi / Pascal" },
  { id: "django", label: "Django template" },
  { id: "elixir", label: "Elixir" },
  { id: "elm", label: "Elm" },
  { id: "erlang", label: "Erlang" },
  { id: "fortran", label: "Fortran" },
  { id: "fsharp", label: "F#" },
  { id: "gherkin", label: "Gherkin" },
  { id: "glsl", label: "GLSL" },
  { id: "gradle", label: "Gradle" },
  { id: "groovy", label: "Groovy" },
  { id: "haml", label: "Haml" },
  { id: "handlebars", label: "Handlebars" },
  { id: "haskell", label: "Haskell" },
  { id: "haxe", label: "Haxe" },
  { id: "julia", label: "Julia" },
  { id: "latex", label: "LaTeX" },
  { id: "lisp", label: "Lisp" },
  { id: "livescript", label: "LiveScript" },
  { id: "matlab", label: "MATLAB" },
  { id: "mips", label: "MIPS assembly" },
  { id: "nix", label: "Nix" },
  { id: "ocaml", label: "OCaml" },
  { id: "openscad", label: "OpenSCAD" },
  { id: "pgsql", label: "PostgreSQL" },
  { id: "protobuf", label: "Protocol Buffers" },
  { id: "puppet", label: "Puppet" },
  { id: "purebasic", label: "PureBasic" },
  { id: "reasonml", label: "ReasonML" },
  { id: "scheme", label: "Scheme" },
  { id: "smalltalk", label: "Smalltalk" },
  { id: "stylus", label: "Stylus" },
  { id: "tcl", label: "Tcl" },
  { id: "twig", label: "Twig" },
  { id: "vala", label: "Vala" },
  { id: "vbnet", label: "VB.NET" },
  { id: "verilog", label: "Verilog" },
  { id: "vhdl", label: "VHDL" },
  { id: "vim", label: "Vim script" },
  { id: "wasm", label: "WebAssembly" },
  { id: "x86asm", label: "x86 assembly" },
  { id: "xml", label: "XML" },
  { id: "zsh", label: "Zsh" },
];

const DEFAULT_LANGUAGE = "markdown";

const IDS = new Set(LANGUAGES.map((l) => l.id));

const ALIASES = {
  js: "javascript", mjs: "javascript", cjs: "javascript", ts: "typescript", py: "python", rb: "ruby",
  sh: "bash", yml: "yaml", md: "markdown", txt: "plaintext", text: "plaintext", rs: "rust", cs: "csharp",
  "c++": "cpp", htm: "html", kt: "kotlin", ps1: "powershell", golang: "go", docker: "dockerfile", pl: "perl",
};

function normalizeLanguage(input) {
  if (!input) return null;
  const id = String(input).trim().toLowerCase();
  if (IDS.has(id)) return id;
  return ALIASES[id] || null;
}

const RULES = [
  [/^\s*#!.*\b(bash|sh|zsh)\b/m, "bash"],
  [/^\s*#!.*\bpython/m, "python"],
  [/^\s*#!.*\bnode/m, "javascript"],
  [/^\s*#!.*\bruby/m, "ruby"],
  [/^\s*#!.*\bperl/m, "perl"],
  [/^\s*<\?php/m, "php"],
  [/^\s*<!doctype html|^\s*<html[\s>]/im, "html"],
  [/^\s*(\{|\[)[\s\S]*(\}|\])\s*$/, "json"],
  [/^FROM\s+\S+/m, "dockerfile"],
  [/^\s*package\s+\w+[\s\S]*\bfunc\s+\w+\(/m, "go"],
  [/\bfn\s+\w+\s*\(.*\)\s*(->\s*[\w<>&\[\]]+\s*)?\{|\blet\s+mut\s/m, "rust"],
  [/^\s*(public|private|protected)?\s*(static\s+)?class\s+\w+[\s\S]*\bSystem\.out\.print/m, "java"],
  [/^\s*using\s+System[;.]|\bConsole\.Write/m, "csharp"],
  [/^\s*#include\s*<[\w./]+>[\s\S]*(std::|cout|class\s)/m, "cpp"],
  [/^\s*#include\s*<[\w./]+>/m, "c"],
  [/^\s*(import|from)\s+[\w.]+(\s+import\s+|\s*$)|^\s*def\s+\w+\(.*\):\s*$|^\s*print\(/m, "python"],
  [/\binterface\s+\w+\s*\{|:\s*(string|number|boolean)\b[\s\S]*(=>|;)|\bimport\s+type\b/m, "typescript"],
  [/\b(const|let|var)\s+\w+\s*=|=>\s*[{(]|\bfunction\s+\w*\(|\bconsole\.log\(|\brequire\(|\bimport\s+.*\sfrom\s+['"]/m, "javascript"],
  [/^\s*(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE)\b/im, "sql"],
  [/^\s*[\w.-]+\s*\{[^}]*:[^}]*;[^}]*\}/m, "css"],
  [/^\s*[\w-]+:\s+.+$(\n^\s*[\w-]+:\s+.*$){2,}/m, "yaml"],
  [/^\s*\[[\w.-]+\]\s*$[\s\S]*^\s*\w+\s*=\s*/m, "toml"],
  [/^(diff --git|@@ .* @@|\+\+\+ |--- )/m, "diff"],
  [/^\s*(#{1,6}\s+\S|[-*]\s+\S|>\s+\S|```)/m, "markdown"],
  [/^\s*(\$ |sudo |apt |npm |git |curl |cd |ls |echo |export )/m, "bash"],
];

function detectLanguage(content) {
  const sample = String(content || "").slice(0, 20000);
  if (!sample.trim()) return DEFAULT_LANGUAGE;
  for (const [re, id] of RULES) {
    if (re.test(sample)) return id;
  }
  return "plaintext";
}

function isKnownLanguage(id) {
  return IDS.has(id);
}

module.exports = { LANGUAGES, DEFAULT_LANGUAGE, normalizeLanguage, detectLanguage, isKnownLanguage };
