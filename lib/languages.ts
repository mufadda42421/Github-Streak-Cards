const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "#5BA8F5",
  JavaScript: "#F1E05A",
  Python: "#5AA9E6",
  HTML: "#FF7A59",
  CSS: "#9B7BFF",
  SCSS: "#F06292",
  Sass: "#F06292",
  Less: "#A78BFA",
  Shell: "#89E051",
  Bash: "#89E051",
  Java: "#F89820",
  Kotlin: "#C084FC",
  "C": "#A7B4C2",
  "C++": "#F34B7D",
  "C#": "#68D391",
  Go: "#00ADD8",
  Rust: "#FF9A62",
  Ruby: "#FF5C6C",
  PHP: "#A78BFA",
  Swift: "#FF8A5B",
  Dart: "#00D2C6",
  Vue: "#63E2B7",
  Svelte: "#FF6B4A",
  Astro: "#FF5D01",
  "Jupyter Notebook": "#F7A35C",
  MDX: "#F9AC00",
  Dockerfile: "#4FB6FF",
  Solidity: "#B4A0FF",
  Lua: "#7BA7FF",
  PowerShell: "#7AA6FF",
  R: "#8AB4F8",
  Perl: "#8FC7FF",
  Haskell: "#B69CFF",
  Elixir: "#B58BFF",
  Erlang: "#FF6B8A",
  Clojure: "#8FD694",
  Scala: "#FF6B6B",
  Zig: "#FFB86B",
  Nix: "#8AB4F8",
  Makefile: "#B7C4CE",
  Objective: "#5BA8F5",
  "Objective-C": "#5BA8F5",
  Julia: "#B58BFF",
  OCaml: "#FFB86B",
  Elm: "#7FDBCA",
  "F#": "#63B3ED",
  CoffeeScript: "#F1E05A",
  HCL: "#B58BFF",
  Terraform: "#B58BFF",
  Handlebars: "#FFB86B",
  EJS: "#C6E86B",
  Pug: "#D4B483",
  "PLpgSQL": "#8AB4F8",
  TSQL: "#F89820",
  Visual: "#F89872",
  "Vim Script": "#89E051",
  Batchfile: "#C6E86B",
  GDScript: "#7AA6FF",
  Gleam: "#FF8FB1",
  Mojo: "#FF9A62",
};

const FALLBACK_COLORS = [
  "#5BA8F5",
  "#F1E05A",
  "#89E051",
  "#FF9A62",
  "#C084FC",
  "#00D2C6",
  "#FF6B9A",
  "#B58BFF",
  "#63E2B7",
  "#F9AC00",
];

function hashName(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

export function languageColor(name: string): string {
  const exact = LANGUAGE_COLORS[name];
  if (exact) return exact;

  const lower = name.toLowerCase();
  const match = Object.keys(LANGUAGE_COLORS).find((key) => key.toLowerCase() === lower);
  if (match) return LANGUAGE_COLORS[match];

  return FALLBACK_COLORS[hashName(name) % FALLBACK_COLORS.length];
}
