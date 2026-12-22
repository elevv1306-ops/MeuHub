// Gera o index.html do Criô HUB (arquivo único) a partir de src/.
// Uso: npm install  →  npm run build
import { build } from "esbuild";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";

const HUB = "src/hub";
const files = readdirSync(HUB).sort();
const read = (f) => readFileSync(`${HUB}/${f}`, "utf8");

// 1) Módulo Financeiro (React + TypeScript) → um bundle IIFE que expõe window.ElevFinance
const fin = await build({
  entryPoints: ["src/finance/src/hub.tsx"], bundle: true, minify: true, write: false, format: "iife", target: "es2020",
  jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, legalComments: "none", logLevel: "warning",
});
const finJs = fin.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");

// 2) Scripts do HUB, na ordem dos prefixos numéricos (99-boot.js por último)
const js = files.filter((f) => f.endsWith(".js") && f !== "99-boot.js").concat("99-boot.js").map(read).join("");
writeFileSync(".app-check.js", js);
execFileSync(process.execPath, ["--check", ".app-check.js"], { stdio: "inherit" });

// 3) Estilos na ordem dos prefixos
const css = files.filter((f) => f.endsWith(".css")).map(read).join("");

const html = read("01-head.html") + css + "</style>\n</head><body>\n<script>\n" + finJs + "</script>\n<script>\n" + js + "</script>\n</body></html>\n";
writeFileSync("index.html", html);

// 4) Regras dos lembretes de pagamento → mesma lógica para a rotina do servidor (sem tela e sem rede)
writeFileSync("server/lembretes-whatsapp/src/core.mjs", "// GERADO por build.mjs a partir de src/hub/17-lembretes-core.js — não edite aqui.\n" + read("17-lembretes-core.js") + "\nexport default LB;\n");
writeFileSync("server/criohub-api/src/ios.mjs", "// GERADO por build.mjs a partir de src/hub/19-ios-core.js — não edite aqui.\n" + read("19-ios-core.js") + "\nexport default IOS;\n");
console.log(`index.html gerado (${(html.length / 1024).toFixed(0)} KB)`);
