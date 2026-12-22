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
export function stringify(value, options = {}) {
  if (options === null || typeof options !== "object") {
    throw new TypeError("Stringify options must be an object");
  }

  const mode = options.mode === undefined ? "single-line" : options.mode;
  if (mode !== "single-line" && mode !== "readable") {
    throw new RangeError(`Unknown stringify mode: ${String(mode)}`);
  }

  return stringifyValue(value, "", new Set(), "root", mode, 0);
}

function stringifyValue(value, key, ancestors, position, mode, indent) {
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
      if (mode === "readable" && /\n/.test(value) && !/[\r`]/.test(value) && !value.includes("```")) {
        return stringifyBlockString(value, indent);
      }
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
      return mode === "readable"
        ? stringifyReadableContainer(value, ancestors, indent)
        : stringifyContainer(value, ancestors);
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

function stringifyReadableContainer(value, ancestors, indent) {
  if (ancestors.has(value)) {
    throw new TypeError("Cannot stringify a circular structure");
  }

  ancestors.add(value);

  try {
    if (Array.isArray(value)) {
      if (value.length === 0) return "|: :|";

      if (isReadableTable(value)) {
        const headers = Object.keys(value[0]);
        const rows = [
          headers.map((header) => stringifyString(header)).join(" "),
          ...value.map((row) =>
            headers.map((header) =>
              stringifyValue(row[header], header, ancestors, "array", "single-line", 0)
            ).join(" ")
          ),
        ];
        const currentIndent = " ".repeat(indent);
        const rowIndent = " ".repeat(indent + 2);
        return `|||::\n${rowIndent}${rows.join(`\n${rowIndent}`)}\n${currentIndent}::|||`;
      }

      if (isReadableMatrix(value)) {
        const rows = value.map((row) =>
          row.map((item, column) =>
            stringifyValue(item, String(column), ancestors, "array", "single-line", 0)
          ).join(" ")
        );
        const currentIndent = " ".repeat(indent);
        const rowIndent = " ".repeat(indent + 2);
        return `|||:\n${rowIndent}${rows.join(`\n${rowIndent}`)}\n${currentIndent}:|||`;
      }

      const items = [];
      for (let index = 0; index < value.length; index++) {
        items.push(
          stringifyValue(value[index], String(index), ancestors, "array", "readable", indent + 2),
        );
      }

      const itemIndent = " ".repeat(indent + 2);
      const currentIndent = " ".repeat(indent);
      return `|:\n${itemIndent}${items.join(`\n${itemIndent}`)}\n${currentIndent}:|`;
    }

    const members = [];
    for (const key of Object.keys(value)) {
      const item = stringifyValue(value[key], key, ancestors, "object", "readable", indent + 2);
      if (item !== undefined) {
        members.push(`${" ".repeat(indent + 2)}${stringifyKey(key)} ${item}`);
      }
    }

    if (members.length === 0) return "|:: ::|";

    return `|::\n${members.join("\n")}\n${" ".repeat(indent)}::|`;
  } finally {
    ancestors.delete(value);
  }
}

function isReadableMatrix(value) {
  if (value.length === 0 || !value.every(Array.isArray)) return false;

  const width = value[0].length;
  if (width === 0 || value.some((row) => row.length !== width)) return false;

  return value.every((row) => row.every((item) => {
    if (item === null) return true;

    switch (typeof item) {
      case "string":
        return !/[\r\n]/.test(item);
      case "number":
      case "boolean":
      case "undefined":
      case "function":
      case "symbol":
        return true;
      case "object":
        return !Array.isArray(item);
      default:
        return false;
    }
  }));
}

function isReadableTable(value) {
  if (value.length === 0 || !value.every((item) =>
    item !== null && typeof item === "object" && !Array.isArray(item)
  )) {
    return false;
  }

  const headers = Object.keys(value[0]);
  if (headers.length === 0) return false;

  return value.every((item) => {
    const keys = Object.keys(item);
    if (keys.length !== headers.length) return false;

    return headers.every((header) => {
      if (!Object.prototype.hasOwnProperty.call(item, header)) return false;
      const itemValue = item[header];
      if (typeof itemValue === "string") return !/[\r\n]/.test(itemValue);
      return itemValue === null || ["number", "boolean", "undefined", "function", "symbol"].includes(typeof itemValue);
    });
  });
}

function stringifyBlockString(value, indent) {
  const normalized = value.replace(/\r\n|\r/g, "\n");
  const lines = normalized.split("\n");
  const contentIndent = " ".repeat(indent + 2);
  const closingIndent = " ".repeat(indent);

  return `\`\`\`\n${contentIndent}${lines.join(`\n${contentIndent}`)}\n${closingIndent}\`\`\``;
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
