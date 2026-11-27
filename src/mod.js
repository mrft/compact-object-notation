import { parse as parseGenerated } from "./parser.js";

export function parse(source) {
  return parseGenerated(source);
}
