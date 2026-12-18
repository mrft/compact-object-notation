import { parse as parseGenerated } from "./parser.js";

const numberPattern = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/;
const reservedTokenPattern =
  /^(?:\|:|:\||\|::|::\||\|true\||\|false\||\|null\|)$/;
const whitespacePattern = /[ \t\r\n\f\v]/;

export function parse(source) {
  return parseGenerated(source);
}

/**
 * 
 * @param {*} value 
 * @returns a CON stringified string
 */
export function stringify(value) {
  return stringifyValue(value, "", new Set(), "root");
}

function stringifyValue(value, key, ancestors, position) {
  if (
    (typeof value === "object" && value !== null) || typeof value === "function"
  ) {
    if (typeof value.toJSON === "function") {
      value = value.toJSON(key);
    }
  }

  if (value === null) return "|null|";

  switch (typeof value) {
    case "string":
      return stringifyString(value);
    case "number":
      if (!Number.isFinite(value)) return "|null|";
      return Object.is(value, -0) ? "-0" : String(value);
    case "boolean":
      return value ? "|true|" : "|false|";
    case "undefined":
    case "function":
    case "symbol":
      return position === "array" ? "|null|" : undefined;
    case "bigint":
      throw new TypeError("Cannot stringify a BigInt value");
    case "object":
      return stringifyContainer(value, ancestors);
  }
}

function stringifyContainer(value, ancestors) {
  if (ancestors.has(value)) {
    throw new TypeError("Cannot stringify a circular structure");
  }

  ancestors.add(value);

  try {
    if (Array.isArray(value)) {
      const items = [];

      for (let index = 0; index < value.length; index++) {
        items.push(
          stringifyValue(value[index], String(index), ancestors, "array"),
        );
      }

      return items.length === 0 ? "|: :|" : `|: ${items.join(" ")} :|`;
    }

    const members = [];

    for (const key of Object.keys(value)) {
      const item = stringifyValue(value[key], key, ancestors, "object");

      if (item !== undefined) {
        members.push(`${stringifyKey(key)} ${item}`);
      }
    }

    return members.length === 0 ? "|:: ::|" : `|:: ${members.join(" ")} ::|`;
  } finally {
    ancestors.delete(value);
  }
}

function stringifyKey(key) {
  if (!key.includes(":") && !key.startsWith("`")) {
    return `:${key}:`;
  }

  return `:\`${escapeString(key)}\`:`;
}

function stringifyString(value) {
  if (
    value.length > 0 &&
    !whitespacePattern.test(value) &&
    !value.startsWith("`") &&
    !numberPattern.test(value) &&
    !reservedTokenPattern.test(value)
  ) {
    return value;
  }

  return `\`${escapeString(value)}\``;
}

function escapeString(value) {
  let escaped = "";

  for (let index = 0; index < value.length; index++) {
    const character = value[index];

    switch (character) {
      case "\\":
        escaped += "\\\\";
        continue;
      case "`":
        escaped += "\\`";
        continue;
      case "\b":
        escaped += "\\b";
        continue;
      case "\f":
        escaped += "\\f";
        continue;
      case "\n":
        escaped += "\\n";
        continue;
      case "\r":
        escaped += "\\r";
        continue;
      case "\t":
        escaped += "\\t";
        continue;
    }

    escaped += character;
  }

  return escaped;
}
