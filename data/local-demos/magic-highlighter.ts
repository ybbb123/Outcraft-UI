// Shiki's real highlighter; limit the demo bundle to the one featured language and two stated themes.
import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import ts from "@shikijs/langs/typescript";
import js from "@shikijs/langs/javascript";
import light from "@shikijs/themes/github-light";
import dark from "@shikijs/themes/github-dark";
const highlighter = createHighlighterCore({ langs:[js, ts], themes:[light, dark], engine:createJavaScriptRegexEngine() });
export async function codeToHtml(code, options) { return (await highlighter).codeToHtml(code, options); }
