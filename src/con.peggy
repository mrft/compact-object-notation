{
  function parseBareValue(text) {
    if (text === "|true|") return true;
    if (text === "|false|") return false;
    if (text === "|null|") return null;

    // JSON number syntax: no leading +, no leading zeros,
    // and at least one digit after a decimal point.
    if (/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/.test(text)) {
      var number = Number(text);

      if (!Number.isFinite(number)) {
        error("Number is outside the supported range: " + text);
      }

      return number;
    }

    return text;
  }

  function dedentBlock(text) {
    // Line endings in block strings are normalized to LF.
    var lines = text.replace(/\r\n|\r/g, "\n").split("\n");

    var nonEmptyLines = lines.filter(function(line) {
      return /[^ \t]/.test(line);
    });

    if (nonEmptyLines.length === 0) {
      return lines.map(function() { return ""; }).join("\n");
    }

    // Determine the common sequence of spaces and tabs.
    var indent = nonEmptyLines[0].match(/^[ \t]*/)[0];

    for (var i = 1; i < nonEmptyLines.length; i++) {
      var currentIndent = nonEmptyLines[i].match(/^[ \t]*/)[0];
      var length = 0;

      while (
        length < indent.length &&
        length < currentIndent.length &&
        indent.charAt(length) === currentIndent.charAt(length)
      ) {
        length++;
      }

      indent = indent.slice(0, length);
    }

    return lines.map(function(line) {
      // An empty line contains no meaningful indentation.
      if (!/[^ \t]/.test(line)) return "";

      return line.slice(indent.length);
    }).join("\n");
  }

  function makeObject(pairs) {
    var result = {};

    pairs.forEach(function(pair) {
      var key = pair[0];

      if (Object.prototype.hasOwnProperty.call(result, key)) {
        error("Duplicate object key: " + key);
      }

      // defineProperty behandelt ook "__proto__" als gewone sleutel.
      Object.defineProperty(result, key, {
        value: pair[1],
        enumerable: true,
        writable: true,
        configurable: true
      });
    });

    return result;
  }

  function parseDelimited(text, delimiter, hasHeader) {
    var rows = [];
    var row = [];
    var field = "";
    var quoted = false;
    var fieldWasQuoted = false;
    var afterQuote = false;
    var recordStarted = false;

    function finishField() {
      row.push(fieldWasQuoted ? field : field.replace(/[ \t]+$/, ""));
      field = "";
      fieldWasQuoted = false;
      afterQuote = false;
    }

    function finishRecord() {
      if (!recordStarted) return;
      finishField();
      rows.push(row);
      row = [];
      recordStarted = false;
    }

    for (var index = 0; index < text.length; index++) {
      var character = text.charAt(index);

      if (quoted) {
        if (character === '"') {
          if (text.charAt(index + 1) === '"') {
            field += '"';
            index++;
          } else {
            quoted = false;
            afterQuote = true;
          }
        } else {
          field += character;
        }
        continue;
      }

      if (!recordStarted && row.length === 0 && field.length === 0 && /[ \t]/.test(character)) {
        continue;
      }

      if (afterQuote && character !== delimiter && character !== "\r" && character !== "\n") {
        if (character === " " || character === "\t") continue;
        error("Unexpected character after a quoted CSV field.");
      }

      if (character === delimiter) {
        finishField();
        recordStarted = true;
      } else if (character === "\r" || character === "\n") {
        finishRecord();
        if (character === "\r" && text.charAt(index + 1) === "\n") index++;
      } else if (character === '"') {
        if (field.length !== 0) {
          if (delimiter === "\t") {
            field += '"';
          } else {
            error("A CSV quote must be at the start of a field.");
          }
        } else if (afterQuote) {
          error("Unexpected character after a quoted CSV field.");
        } else {
          quoted = true;
          fieldWasQuoted = true;
          recordStarted = true;
        }
      } else {
        field += character;
        recordStarted = true;
      }
    }

    finishRecord();

    if (!hasHeader || rows.length === 0) return rows;

    var headers = rows.shift();
    return rows.map(function(values) {
      var pairs = headers.map(function(header, index) {
        return [header, values[index] === undefined ? "" : values[index]];
      });
      return makeObject(pairs);
    });
  }

  function makeTable(rows) {
    if (rows.length === 0) return [];

    var headers = rows[0].map(function(header) {
      return String(header);
    });

    return rows.slice(1).map(function(values) {
      var pairs = headers.map(function(header, index) {
        return [header, values[index] === undefined ? "" : values[index]];
      });
      return makeObject(pairs);
    });
  }
}

Start
  = WS value:Value WS !. {
      return value;
    }
  / WS value:RootBareString WS !. {
      return value;
    }

Value
  = Object
  / Table
  / Matrix
  / JsonContainer
  / JsonLinesContainer
  / CsvObject
  / CsvArray
  / TsvObject
  / TsvArray
  / Array
  / BlockString
  / BacktickString
  / BareArrayValue

RootBareString
  = !ReservedToken
    &((![ \t\r\n\f\v] .)* [ \t\r\n\f\v]+ ![ \t\r\n\f\v])
    text:$(.* ![ \t\r\n\f\v]) {
      return parseBareValue(text);
    }

Object
  = "|::" WS1 pairs:(
      first:Member
      rest:(WS1 member:Member { return member; })*
      WS1
      {
        return [first].concat(rest);
      }
    )? "::|" Boundary {
      return makeObject(pairs || []);
    }

Member
  = key:Key value:(
      WS1 !(KeyStart / ObjectEnd) parsed:ObjectValue { return [true, parsed]; }
    )? {
      return [key, value ? value[1] : ""];
    }

Key
  = !ObjectEnd parsed:(
      ":" key:KeyBacktickString ":" &WS {
        return key;
      }
    / ":" key:$((!":" .)*) ":" &WS {
        return key;
      }
    ) {
      return parsed;
    }

KeyBacktickString
  = "`" !"`" chars:BacktickCharacter* "`" {
      return chars.join("");
    }
  / "``" {
      return "";
    }

ObjectValue
  = Object
  / Table
  / Matrix
  / JsonContainer
  / JsonLinesContainer
  / CsvObject
  / CsvArray
  / TsvObject
  / TsvArray
  / Array
  / BlockString
  / BacktickString
  / BareObjectValue

BareObjectValue
  = text:$((
      (
        !(WS1 (KeyStart / ObjectEnd))
        .
      )+
    )) {
      var value = text.trim();

      if (value.length === 0) {
        error("An object value may not be empty. Use `` for an empty string.");
      }

      return parseBareValue(value);
    }

KeyStart
  = !ObjectEnd
    (
      ":" KeyBacktickString ":" &WS
    / ":" (!":" .)* ":" &WS
    )

ObjectEnd
  = "::|" Boundary

Matrix
  = "|||:" Newline rows:(
      first:MatrixRow
      rest:(Newline row:MatrixRow { return row; })*
      {
        return [first].concat(rest);
      }
    )? Newline? HWS ":|||" Boundary {
      return rows || [];
    }

MatrixRow
  = HWS first:MatrixCell
    rest:(HWS1 value:MatrixCell { return value; })*
    HWS {
      return [first].concat(rest);
    }

MatrixCell
  = !":|||" value:Value {
      return value;
    }

Table
  = "|||::" Newline rows:(
      first:TableHeaderRow
      rest:(Newline row:TableRow { return row; })*
      {
        return [first, ...rest];
      }
    ) Newline? HWS "::|||" Boundary {
      return makeTable(rows || []);
    }

TableHeaderRow
  = HWS !TableEnd first:Key rest:(HWS1 key:Key { return key; })* HWS {
      return [first].concat(rest);
    }

TableRow
  = HWS !TableEnd row:MatrixRow {
      return row;
    }

TableEnd
  = "::|||" Boundary

JsonContainer
  = "|json|:" content:JsonContent ":|json|" Boundary {
      return JSON.parse(content);
    }

JsonLinesContainer
  = "|jsonl|:" content:JsonContent ":|jsonl|" Boundary {
      return content.split(/\r\n|\r|\n/)
        .filter(function(line) { return line.trim().length > 0; })
        .map(function(line) { return JSON.parse(line); });
    }

JsonContent
  = text:$((JsonString / !JsonContainerEnd .)*) {
      return text;
    }

JsonString
  = '"' ('\\' . / !'"' .)* '"'

JsonContainerEnd
  = (":|jsonl|" / ":|json|") Boundary

CsvObject
  = "|csv|::" content:DelimitedContent "::|csv|" Boundary {
      return parseDelimited(content, ",", true);
    }

CsvArray
  = "|csv|:" content:DelimitedContent ":|csv|" Boundary {
      return parseDelimited(content, ",", false);
    }

TsvObject
  = "|tsv|::" content:DelimitedContent "::|tsv|" Boundary {
      return parseDelimited(content, "\t", true);
    }

TsvArray
  = "|tsv|:" content:DelimitedContent ":|tsv|" Boundary {
      return parseDelimited(content, "\t", false);
    }

DelimitedContent
  = text:$((DelimitedQuotedField / !DelimitedEnd !'"' .)*) {
      return text;
    }

DelimitedQuotedField
  = '"' ('""' / !'"' .)* '"'

DelimitedEnd
  = ("::|csv|" / ":|csv|" / "::|tsv|" / ":|tsv|") Boundary

Array
  = "|:" WS1 values:(
      first:Value
      rest:(WS1 value:Value { return value; })*
      WS1
      {
        return [first].concat(rest);
      }
    )? ":|" Boundary {
      return values || [];
    }

BareArrayValue
  = !ReservedToken
    text:$([^ \t\r\n\f\v]+) {
      return parseBareValue(text);
    }

ReservedToken
  = ("|:" / ":|" / "|::" / "::|" / "|||::" / "::|||") Boundary
  / "`"

BacktickString
  = "`" !"`" chars:BacktickCharacter* "`" Boundary {
      return chars.join("");
    }
  / "``" Boundary {
      return "";
    }

BacktickCharacter
  = "\\`"  { return "`"; }
  / "\\\\" { return "\\"; }
  / "\\n"  { return "\n"; }
  / "\\r"  { return "\r"; }
  / "\\t"  { return "\t"; }
  / "\\b"  { return "\b"; }
  / "\\f"  { return "\f"; }
  / "\\u" digits:$([0-9a-fA-F]{4}) {
      return String.fromCharCode(parseInt(digits, 16));
    }
  / !"\\" !"`" char:. {
      return char;
    }

BlockString
  = "```" Newline
    text:$((!BlockEnd .)*)
    BlockEnd {
      return dedentBlock(text);
    }

BlockEnd
  = Newline [ \t]* "```" Boundary

Newline
  = "\r\n"
  / "\n"
  / "\r"

Boundary
  = &([ \t\r\n\f\v] / !.)

WS
  = [ \t\r\n\f\v]*

WS1
  = [ \t\r\n\f\v]+

HWS
  = [ \t]*

HWS1
  = [ \t]+