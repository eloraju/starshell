// plugins/hud/src/index.ts
import { atom, read } from "claude-code";

// shared/run.ts
class CommandError extends Error {
  _tag = "CommandError";
  reason;
  exitCode;
  constructor({ reason, message, exitCode }) {
    super(message);
    this.reason = reason;
    this.exitCode = exitCode;
  }
}
var TIMEOUT_MS = 120000;
function programRunner($, program) {
  return async (args) => {
    const ran = await $.process.run([program, ...args], { timeoutMs: TIMEOUT_MS }).catch((error) => {
      throw new CommandError({
        reason: "stopped",
        message: `${program} did not start, or was stopped before it ended: ${error instanceof Error ? error.message : String(error)}`
      });
    });
    if (ran.exitCode !== 0) {
      const message = ran.stderr.trim() || ran.stdout.trim() || `${program} exited with ${ran.exitCode}`;
      throw new CommandError({ reason: "exit", message, exitCode: ran.exitCode });
    }
    if (ran.isStdoutTruncated) {
      throw new CommandError({ reason: "cut", message: `the output of ${program} is too long to read whole` });
    }
    return ran.stdout;
  };
}

// plugins/hud/src/drawn.ts
var VIM_LABEL = /^-- ([A-Z ]+) --(?: · )? ?/;
function vimMode(hint) {
  return VIM_LABEL.exec(hint)?.[1] ?? "NORMAL";
}
function hintsOf(hint) {
  return hint.replace(VIM_LABEL, "").replace(/^\(shift\+tab to cycle\)(?: · )?/, "");
}
function headerEffort(model) {
  return / with (\w+) effort$/.exec(model)?.[1];
}
var MODE_LABELS = {
  default: "⏸ manual mode on",
  plan: "⏸ plan mode on",
  acceptEdits: "⏵⏵ accept edits on",
  auto: "⏵⏵ auto mode on"
};
function modeLabelWidth(mode) {
  const label = MODE_LABELS[mode];
  return label === undefined ? undefined : label.length + " · ".length;
}

// node_modules/.bun/ansi-regex@6.6.0/node_modules/ansi-regex/index.js
var ST = String.raw`(?:\u001B\u005C|\u009C)`;
var stringControls = String.raw`\u0018\u001A\u001B\u0080-\u009F`;
var osc = String.raw`(?:\u001B\]|\u009D)[^\u0007${stringControls}]*(?:\u0007|${ST})`;
var controlString = String.raw`(?:\u001B[PX^_k]|[\u0090\u0098\u009E\u009F])[^${stringControls}]*${ST}`;
var linuxPalette = String.raw`\u001B\](?:P[\dA-Fa-f]{7}|R)(?:\u0007|${ST})?`;
var csi = String.raw`(?:\u001B\[|\u009B)[\u0030-\u003F]*[\u0020-\u002F]*[\u0040-\u007E]`;
var escape = String.raw`\u001B(?:[\u0020-\u002F]+[\u0030-\u007E]|[\dA-PR-TZcf-oq-uy=><~|}])`;
var pattern = `${linuxPalette}|${osc}|${controlString}|${csi}|${escape}`;
function ansiRegex({ onlyFirst = false } = {}) {
  return new RegExp(pattern, onlyFirst ? undefined : "g");
}

// node_modules/.bun/strip-ansi@7.2.0/node_modules/strip-ansi/index.js
var regex = ansiRegex();
function stripAnsi(string) {
  if (typeof string !== "string") {
    throw new TypeError(`Expected a \`string\`, got \`${typeof string}\``);
  }
  if (!string.includes("\x1B") && !string.includes("")) {
    return string;
  }
  return string.replace(regex, "");
}

// node_modules/.bun/get-east-asian-width@1.7.0/node_modules/get-east-asian-width/lookup-data.js
var ambiguousMinimalCodePoint = 161;
var ambiguousMaximumCodePoint = 1114109;
var ambiguousRanges = [161, 161, 164, 164, 167, 168, 170, 170, 173, 174, 176, 180, 182, 186, 188, 191, 198, 198, 208, 208, 215, 216, 222, 225, 230, 230, 232, 234, 236, 237, 240, 240, 242, 243, 247, 250, 252, 252, 254, 254, 257, 257, 273, 273, 275, 275, 283, 283, 294, 295, 299, 299, 305, 307, 312, 312, 319, 322, 324, 324, 328, 331, 333, 333, 338, 339, 358, 359, 363, 363, 462, 462, 464, 464, 466, 466, 468, 468, 470, 470, 472, 472, 474, 474, 476, 476, 593, 593, 609, 609, 708, 708, 711, 711, 713, 715, 717, 717, 720, 720, 728, 731, 733, 733, 735, 735, 768, 879, 913, 929, 931, 937, 945, 961, 963, 969, 1025, 1025, 1040, 1103, 1105, 1105, 8208, 8208, 8211, 8214, 8216, 8217, 8220, 8221, 8224, 8226, 8228, 8231, 8240, 8240, 8242, 8243, 8245, 8245, 8251, 8251, 8254, 8254, 8308, 8308, 8319, 8319, 8321, 8324, 8364, 8364, 8451, 8451, 8453, 8453, 8457, 8457, 8467, 8467, 8470, 8470, 8481, 8482, 8486, 8486, 8491, 8491, 8531, 8532, 8539, 8542, 8544, 8555, 8560, 8569, 8585, 8585, 8592, 8601, 8632, 8633, 8658, 8658, 8660, 8660, 8679, 8679, 8704, 8704, 8706, 8707, 8711, 8712, 8715, 8715, 8719, 8719, 8721, 8721, 8725, 8725, 8730, 8730, 8733, 8736, 8739, 8739, 8741, 8741, 8743, 8748, 8750, 8750, 8756, 8759, 8764, 8765, 8776, 8776, 8780, 8780, 8786, 8786, 8800, 8801, 8804, 8807, 8810, 8811, 8814, 8815, 8834, 8835, 8838, 8839, 8853, 8853, 8857, 8857, 8869, 8869, 8895, 8895, 8978, 8978, 9312, 9449, 9451, 9547, 9552, 9587, 9600, 9615, 9618, 9621, 9632, 9633, 9635, 9641, 9650, 9651, 9654, 9655, 9660, 9661, 9664, 9665, 9670, 9672, 9675, 9675, 9678, 9681, 9698, 9701, 9711, 9711, 9733, 9734, 9737, 9737, 9742, 9743, 9756, 9756, 9758, 9758, 9792, 9792, 9794, 9794, 9824, 9825, 9827, 9829, 9831, 9834, 9836, 9837, 9839, 9839, 9886, 9887, 9919, 9919, 9926, 9933, 9935, 9939, 9941, 9953, 9955, 9955, 9960, 9961, 9963, 9969, 9972, 9972, 9974, 9977, 9979, 9980, 9982, 9983, 10045, 10045, 10102, 10111, 11094, 11097, 12872, 12879, 57344, 63743, 65024, 65039, 65533, 65533, 127232, 127242, 127248, 127277, 127280, 127337, 127344, 127373, 127375, 127376, 127387, 127404, 917760, 917999, 983040, 1048573, 1048576, 1114109];
var fullwidthMinimalCodePoint = 12288;
var fullwidthMaximumCodePoint = 65510;
var fullwidthRanges = [12288, 12288, 65281, 65376, 65504, 65510];
var wideMinimalCodePoint = 4352;
var wideMaximumCodePoint = 262141;
var wideRanges = [4352, 4447, 8986, 8987, 9001, 9002, 9193, 9196, 9200, 9200, 9203, 9203, 9725, 9726, 9748, 9749, 9776, 9783, 9800, 9811, 9855, 9855, 9866, 9871, 9875, 9875, 9889, 9889, 9898, 9899, 9917, 9918, 9924, 9925, 9934, 9934, 9940, 9940, 9962, 9962, 9970, 9971, 9973, 9973, 9978, 9978, 9981, 9981, 9989, 9989, 9994, 9995, 10024, 10024, 10060, 10060, 10062, 10062, 10067, 10069, 10071, 10071, 10133, 10135, 10160, 10160, 10175, 10175, 11035, 11036, 11088, 11088, 11093, 11093, 11904, 11929, 11931, 12019, 12032, 12245, 12272, 12287, 12289, 12350, 12353, 12438, 12441, 12543, 12549, 12591, 12593, 12686, 12688, 12773, 12783, 12830, 12832, 12871, 12880, 42124, 42128, 42182, 43360, 43388, 44032, 55203, 63744, 64255, 65040, 65049, 65072, 65106, 65108, 65126, 65128, 65131, 94176, 94180, 94192, 94198, 94208, 101594, 101631, 101664, 101760, 101874, 101888, 102801, 102816, 102866, 110576, 110579, 110581, 110587, 110589, 110590, 110592, 110888, 110898, 110898, 110928, 110930, 110933, 110933, 110948, 110952, 110960, 111355, 119552, 119638, 119648, 119670, 126980, 126980, 127183, 127183, 127374, 127374, 127377, 127386, 127406, 127406, 127488, 127490, 127504, 127547, 127552, 127560, 127568, 127569, 127584, 127589, 127744, 127776, 127789, 127797, 127799, 127868, 127870, 127891, 127904, 127946, 127951, 127955, 127968, 127984, 127988, 127988, 127992, 128062, 128064, 128064, 128066, 128252, 128255, 128317, 128331, 128334, 128336, 128359, 128378, 128378, 128405, 128406, 128420, 128420, 128507, 128591, 128640, 128709, 128716, 128716, 128720, 128722, 128725, 128729, 128732, 128735, 128747, 128748, 128756, 128764, 128986, 128986, 128992, 129003, 129008, 129008, 129292, 129338, 129340, 129349, 129351, 129535, 129648, 129660, 129664, 129734, 129736, 129736, 129740, 129757, 129759, 129771, 129775, 129786, 131072, 196605, 196608, 262141];

// node_modules/.bun/get-east-asian-width@1.7.0/node_modules/get-east-asian-width/utilities.js
var isInRange = (ranges, codePoint) => {
  let low = 0;
  let high = Math.floor(ranges.length / 2) - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const i = mid * 2;
    if (codePoint < ranges[i]) {
      high = mid - 1;
    } else if (codePoint > ranges[i + 1]) {
      low = mid + 1;
    } else {
      return true;
    }
  }
  return false;
};

// node_modules/.bun/get-east-asian-width@1.7.0/node_modules/get-east-asian-width/lookup.js
var commonCjkCodePoint = 19968;
var [wideFastPathStart, wideFastPathEnd] = /* @__PURE__ */ findWideFastPathRange(wideRanges);
function findWideFastPathRange(ranges) {
  let fastPathStart = ranges[0];
  let fastPathEnd = ranges[1];
  for (let index = 0;index < ranges.length; index += 2) {
    const start = ranges[index];
    const end = ranges[index + 1];
    if (commonCjkCodePoint >= start && commonCjkCodePoint <= end) {
      return [start, end];
    }
    if (end - start > fastPathEnd - fastPathStart) {
      fastPathStart = start;
      fastPathEnd = end;
    }
  }
  return [fastPathStart, fastPathEnd];
}
var isAmbiguous = (codePoint) => {
  if (codePoint < ambiguousMinimalCodePoint || codePoint > ambiguousMaximumCodePoint) {
    return false;
  }
  return isInRange(ambiguousRanges, codePoint);
};
var isFullwidth = (codePoint) => {
  if (codePoint < fullwidthMinimalCodePoint || codePoint > fullwidthMaximumCodePoint) {
    return false;
  }
  return isInRange(fullwidthRanges, codePoint);
};
var isWide = (codePoint) => {
  if (codePoint >= wideFastPathStart && codePoint <= wideFastPathEnd) {
    return true;
  }
  if (codePoint < wideMinimalCodePoint || codePoint > wideMaximumCodePoint) {
    return false;
  }
  return isInRange(wideRanges, codePoint);
};

// node_modules/.bun/get-east-asian-width@1.7.0/node_modules/get-east-asian-width/index.js
function validate(codePoint) {
  if (!Number.isSafeInteger(codePoint)) {
    throw new TypeError(`Expected a code point, got \`${typeof codePoint}\`.`);
  }
}
function eastAsianWidth(codePoint, { ambiguousAsWide = false } = {}) {
  validate(codePoint);
  if (isFullwidth(codePoint) || isWide(codePoint) || ambiguousAsWide && isAmbiguous(codePoint)) {
    return 2;
  }
  return 1;
}

// node_modules/.bun/string-width@9.0.0/node_modules/string-width/index.js
var segmenter = new Intl.Segmenter;
var nonAsciiOrControlRegex = /[^\u{20}-\u{7E}]/v;
var prependedConcatenationMarks = String.raw`\u{600}-\u{605}\u{6DD}\u{890}\u{891}\u{8E2}\u{110BD}\u{110CD}`;
var prependedConcatenationMarksRegex = new RegExp(`^[${prependedConcatenationMarks}]+`, "v");
var visibleCharacterRegex = new RegExp(String.raw`[^\p{Default_Ignorable_Code_Point}\p{Control}\p{Enclosing_Mark}\p{Nonspacing_Mark}[\p{Format}--[${prependedConcatenationMarks}]]]`, "v");
var emojiPrefixRegex = /^(?:\p{RGI_Emoji}|\p{Regional_Indicator}{1,2}|[\d#*]\u{FE0F})/v;
var textPresentationEmojiRegex = /^[\p{Emoji_Presentation}--[\u{10000}-\u{10FFFF}]]\u{FE0E}/v;
function strayEmojiModifierCount(string, fromIndex) {
  if (fromIndex >= string.length) {
    return 0;
  }
  const modifierRegex = /(?<![\p{Emoji_Modifier_Base}\u{200D}])\p{Emoji_Modifier}/gv;
  modifierRegex.lastIndex = fromIndex;
  let count = 0;
  while (modifierRegex.test(string)) {
    count++;
  }
  return count;
}
var emojiZwjSequenceRegex = /\u{200D}\p{Extended_Pictographic}/v;
function baseVisible(segment) {
  const index = segment.search(visibleCharacterRegex);
  return index === -1 ? undefined : segment.slice(index);
}
function isHangul(codePoint) {
  return codePoint >= 4352 && codePoint <= 4607 || codePoint >= 43360 && codePoint <= 43388 || codePoint >= 44032 && codePoint <= 55203 || codePoint >= 55216 && codePoint <= 55238 || codePoint >= 55243 && codePoint <= 55291;
}
function visibleCodePointsWidth(visibleSegment, eastAsianWidthOptions) {
  let width = 0;
  for (const character of visibleSegment) {
    if (character === "‍") {
      break;
    }
    if (visibleCharacterRegex.test(character)) {
      width += eastAsianWidth(character.codePointAt(0), eastAsianWidthOptions);
    }
  }
  return width;
}
function clusterWidth(segment, eastAsianWidthOptions) {
  const firstCodePoint = segment.codePointAt(0);
  const marks = firstCodePoint === 69821 || firstCodePoint === 69837 || firstCodePoint >= 1536 && firstCodePoint <= 2303 ? prependedConcatenationMarksRegex.exec(segment) : undefined;
  if (marks) {
    const rest = segment.slice(marks[0].length);
    const restWidth = clusterWidth(rest, eastAsianWidthOptions);
    const visibleRest = baseVisible(rest);
    const isWideGlyph = restWidth >= 2 && (eastAsianWidth(visibleRest.codePointAt(0), eastAsianWidthOptions) === 2 || emojiPrefixRegex.test(visibleRest) || emojiZwjSequenceRegex.test(visibleRest));
    return isWideGlyph ? restWidth : [...marks[0]].length + restWidth;
  }
  const visibleSegment = baseVisible(segment);
  if (visibleSegment === undefined) {
    return 0;
  }
  if (isHangul(firstCodePoint)) {
    return eastAsianWidth(firstCodePoint, eastAsianWidthOptions) + strayEmojiModifierCount(segment, 1) * 2;
  }
  if (textPresentationEmojiRegex.test(visibleSegment)) {
    return 1;
  }
  const emoji = emojiPrefixRegex.exec(visibleSegment);
  if (emoji) {
    return 2 + strayEmojiModifierCount(visibleSegment, emoji[0].length) * 2;
  }
  const zwjSequence = emojiZwjSequenceRegex.exec(visibleSegment);
  return zwjSequence ? 2 + strayEmojiModifierCount(visibleSegment, zwjSequence.index + zwjSequence[0].length) * 2 : visibleCodePointsWidth(visibleSegment, eastAsianWidthOptions);
}
function unicodeWidth(string, ambiguousIsNarrow) {
  let width = 0;
  const firstNonAsciiIndex = string.search(nonAsciiOrControlRegex);
  if (firstNonAsciiIndex > 1) {
    width = firstNonAsciiIndex - 1;
    string = string.slice(width);
  }
  let suffixStart = string.length;
  while (suffixStart > 0) {
    const codePoint = string.codePointAt(suffixStart - 1);
    if (codePoint < 32 || codePoint > 126) {
      break;
    }
    suffixStart--;
  }
  if (suffixStart + 1 < string.length) {
    width += string.length - suffixStart - 1;
    string = string.slice(0, suffixStart + 1);
  }
  if (!/[^\u{20}-\u{7E}\u{4E00}-\u{9FFF}\u{AC00}-\u{D7A3}]/v.test(string)) {
    return width + string.length + string.replaceAll(/[\u{20}-\u{7E}]/gv, "").length;
  }
  string = string.toWellFormed();
  string = string.replaceAll(/(?<=[\u{16D63}-\u{16D6A}])[\u{16D63}-\u{16D6A}]+/gv, "");
  const eastAsianWidthOptions = { ambiguousAsWide: !ambiguousIsNarrow };
  for (const { segment } of segmenter.segment(string)) {
    if (segment.length === 1) {
      if (visibleCharacterRegex.test(segment)) {
        width += eastAsianWidth(segment.codePointAt(0), eastAsianWidthOptions);
      }
      continue;
    }
    width += clusterWidth(segment, eastAsianWidthOptions);
  }
  return width;
}
function stringWidth(input, options = {}) {
  if (typeof input !== "string" || input.length === 0) {
    return 0;
  }
  const {
    ambiguousIsNarrow = true,
    countAnsiEscapeCodes = false
  } = options;
  let string = input;
  if (!countAnsiEscapeCodes && (string.includes("\x1B") || string.includes(""))) {
    string = stripAnsi(string);
  }
  return nonAsciiOrControlRegex.test(string) ? unicodeWidth(string, ambiguousIsNarrow) : string.length;
}

// plugins/hud/src/line.ts
var BAR_WIDTH = 12;
var VIM_MODES = {
  NORMAL: { label: "N", color: "1;33" },
  INSERT: { label: "I", color: "1;32" },
  VISUAL: { label: "V", color: "1;31" },
  "VISUAL LINE": { label: "VL", color: "1;31" }
};
var style = (codes, text) => `\x1B[${codes}m${text}\x1B[0m`;
function formatTokens(n) {
  if (n < 1000)
    return `${n}`;
  if (n < 9995)
    return `${(n / 1000).toFixed(2).replace(".00", "")}k`;
  if (n < 999500)
    return `${Math.round(n / 1000)}k`;
  return `${(n / 1e6).toFixed(2).replace(".00", "")}m`;
}
function contextBar(pct, markerPct = 100) {
  const label = `${Math.round(pct)}%`;
  const marker = markerPct < 100 ? Math.floor(markerPct * BAR_WIDTH / 100) : -1;
  let start = Math.floor((BAR_WIDTH - label.length) / 2);
  if (marker >= start && marker < start + label.length)
    start = marker + 1;
  const cells = label.padStart(start + label.length).padEnd(BAR_WIDTH);
  const filled = Math.round(pct * BAR_WIDTH / 100);
  return [...cells].map((char, i) => {
    const isFilled = i < filled;
    if (i === marker)
      return style(isFilled ? "1;93;45" : "1;93;100", "│");
    return style(isFilled ? "1;30;45" : "0;97;100", char);
  }).join("");
}
function line(snapshot, width, vimMode = "") {
  const { model, isThinking, effort, path, tokens, window, compactAt, agents = 0, shells = 0, selected } = snapshot;
  const left = [];
  const vim = VIM_MODES[vimMode];
  if (vim)
    left.push(style(vim.color, `[${vim.label}]`));
  left.push(style("1;34", model));
  if (!isThinking)
    left.push(style("2;34", "(no thinking)"));
  else if (effort)
    left.push(style("2;34", `(${effort})`));
  if (agents > 0)
    left.push(style(selected === "agents" ? "0;7;36" : "0;36", `${agents} ${agents === 1 ? "agent" : "agents"}`));
  if (shells > 0)
    left.push(style(selected === "shells" ? "0;7;33" : "0;33", `${shells} ${shells === 1 ? "shell" : "shells"}`));
  const leftText = left.join(" ");
  const bar = contextBar(tokens / window * 100, compactAt && compactAt / window * 100);
  const context = `${bar} ${style("0;35", `${formatTokens(tokens)}/${formatTokens(window)}`)}`;
  const leftWidth = stringWidth(leftText);
  const pathWidth = stringWidth(path);
  const pathStart = Math.max(Math.floor((width - pathWidth) / 2), leftWidth + 1);
  const gap = Math.max(1, width - pathStart - pathWidth - stringWidth(context));
  return leftText + " ".repeat(pathStart - leftWidth) + style("0;36", path) + " ".repeat(gap) + context;
}

// plugins/hud/src/links.ts
function issueInBranch(branch) {
  const found = /(?:^|\/)(?:issue-|gh-)?(\d+)(?:[-_]|$)/i.exec(branch)?.[1];
  return found === undefined ? undefined : Number(found);
}
async function currentBranch(git) {
  return git(["branch", "--show-current"]).then((out) => out.trim(), () => "");
}
async function ask(gh, args) {
  try {
    return JSON.parse(await gh(args));
  } catch {
    return;
  }
}
async function findLinks(branch, gh) {
  const prs = [];
  const issues = [];
  if (branch === "")
    return [];
  const pr = await ask(gh, ["pr", "view", branch, "--json", "number,url,state,isDraft,closingIssuesReferences"]);
  if (pr) {
    const state = pr.state !== "OPEN" ? ` ${pr.state.toLowerCase()}` : pr.isDraft ? " draft" : "";
    prs.push({ label: `PR #${pr.number}${state}`, url: pr.url });
    for (const issue of pr.closingIssuesReferences)
      issues.push({ label: `Issue #${issue.number}`, url: issue.url });
  }
  const named = issueInBranch(branch);
  if (named !== undefined && issues.length === 0) {
    const issue = await ask(gh, ["issue", "view", String(named), "--json", "number,url"]);
    if (issue?.url.includes("/issues/"))
      issues.push({ label: `Issue #${issue.number}`, url: issue.url });
  }
  return [...issues, ...prs];
}

// plugins/hud/src/path.ts
async function displayPath(cwd, home, git) {
  const root = await git(["-C", cwd, "rev-parse", "--show-toplevel"]).then((out) => out.trim(), () => "");
  if (root)
    return root.slice(root.lastIndexOf("/") + 1) + (cwd.startsWith(root) ? cwd.slice(root.length) : "");
  return home && (cwd === home || cwd.startsWith(`${home}/`)) ? `~${cwd.slice(home.length)}` : cwd;
}

// plugins/hud/src/row.ts
var SEPARATOR = " · ";
var linksWidth = (links) => links.reduce((sum, { label }) => sum + stringWidth(label), 0) + SEPARATOR.length * Math.max(0, links.length - 1);
function fit(links, hints, width) {
  const free = width - linksWidth(links);
  if (hints !== "" && free >= stringWidth(hints) + 2)
    return { links, hints, gap: free - stringWidth(hints) };
  let shown = links;
  while (shown.length > 0 && linksWidth(shown) > width)
    shown = shown.slice(0, -1);
  return { links: shown, hints: "", gap: width - linksWidth(shown) };
}
var drawLink = ({ label, url }) => `\x1B]8;;${url}\x1B\\${label}\x1B]8;;\x1B\\`;
function linksRow(links, hints, width, selected) {
  const row = fit(links, hints, width);
  return row.links.map((link, i) => `link:${i}` === selected ? style("7", drawLink(link)) : drawLink(link)).join(style("2", SEPARATOR)) + (row.hints ? " ".repeat(row.gap) + style("2", row.hints) : "");
}

// plugins/hud/src/running.ts
function countAgents(agents) {
  return agents.filter(({ status }) => ["pending", "running", "waiting"].includes(status)).length;
}
function countOthers(tasks) {
  return tasks.filter(({ type }) => type !== "shell" && type !== "subagent").length;
}
function countShells(hints, agents, others) {
  if (/^(! for shell mode|↑\/↓ to select|enter to view)/.test(hints))
    return;
  const shells = /\b(\d+) shells?\b/.exec(hints)?.[1];
  if (shells !== undefined)
    return Number(shells);
  const tasks = /\b(\d+) background tasks?\b/.exec(hints)?.[1];
  return tasks === undefined ? 0 : Math.max(0, Number(tasks) - agents - others);
}

// plugins/hud/src/selection.ts
var KEYS = ["down", "up", "left", "right", "return", "escape"];
function itemRows(agents, shells, links) {
  const counts = [];
  if (agents > 0)
    counts.push("agents");
  if (shells > 0)
    counts.push("shells");
  return [counts, Array.from({ length: links }, (_, i) => `link:${i}`)].filter((row) => row.length > 0);
}
function press(e, selected, rows, draft, isListOpen = false) {
  if (draft !== "" || e.ctrl || e.shift || e.meta)
    return { isTaken: false };
  const y = selected === undefined ? -1 : rows.findIndex((row) => row.includes(selected));
  const row = rows[y];
  if (selected === undefined || row === undefined) {
    const first = e.key === "down" && e.action === "history:next" ? rows[0]?.[0] : undefined;
    return first === undefined ? { isTaken: false } : { selected: first, isTaken: true };
  }
  const x = row.indexOf(selected);
  switch (e.key) {
    case "left":
      return { selected: row[x - 1] ?? selected, isTaken: true };
    case "right":
      return { selected: row[x + 1] ?? selected, isTaken: true };
    case "return":
      return { ...selected === "agents" && { selected }, isTaken: true, opens: selected };
    case "up":
      return { selected: rows[y - 1]?.[0], isTaken: true };
    case "escape":
      return { isTaken: true };
    default: {
      const below = selected === "agents" && isListOpen ? undefined : rows[y + 1]?.[0];
      if (below !== undefined)
        return { selected: below, isTaken: true };
      return isListOpen ? { isTaken: false } : { selected, isTaken: true };
    }
  }
}
function itemHints(selected, isListOpen) {
  if (selected === "agents")
    return isListOpen ? "enter to hide agents · ↓↓ to select one" : "enter to show agents";
  if (selected === "shells")
    return "enter to view background tasks";
  return "←/→ to select · enter to open";
}

// plugins/hud/src/index.ts
var LINKS_FRESH_MS = 30000;
var MARGIN = 4;
var permissionMode = atom({ plugin: "engine", key: "mode" }, "");
var snapshot;
var hasVim = false;
var hint;
var header;
var ran;
var shells = 0;
var others = 0;
var links = [];
var linksFor = { key: "", at: 0 };
var selected;
var inView = [];
var hasList = false;
var isListOpen = false;
var isDrawn = false;
var running = false;
var isStale = false;
async function take($) {
  const [{ context }, config, settings, cwd, home, model] = await Promise.all([
    $.session.usage({ breakdown: "summary" }),
    $.config.list(),
    $.settings.read(),
    $.session.cwd(),
    $.env.get("HOME"),
    $.session.model()
  ]);
  const isHidden = settings.statusLine?.hideVimModeIndicator === true;
  hasVim = !isHidden && config.find((row) => row.key === "editor")?.value === "vim";
  const path = await displayPath(cwd, home ?? "", programRunner($, "git"));
  const { breakdown } = context;
  return {
    model: breakdown?.modelLabel ?? model,
    isThinking: config.find((row) => row.key === "thinking")?.value !== false,
    path,
    tokens: context.tokens ?? 0,
    window: context.window,
    compactAt: breakdown?.isAutoCompactEnabled ? breakdown.autoCompactThreshold : undefined
  };
}
async function refreshLinks($) {
  const branch = await currentBranch(programRunner($, "git"));
  const key = `${await $.session.cwd()} ${branch}`;
  const at = await $.clock.now();
  if (linksFor.key === key && at - linksFor.at < LINKS_FRESH_MS)
    return;
  if (linksFor.key !== key)
    links = [];
  linksFor = { key, at };
  const found = await findLinks(branch, programRunner($, "gh"));
  if (linksFor.key !== key)
    return;
  links = found;
  $.ui.invalidate("ui.render");
}
async function openLink($, { label, url }) {
  for (const command of ["open", "xdg-open"]) {
    const result = await $.process.run([command, url]).catch(() => {
      return;
    });
    if (result?.exitCode === 0)
      return;
  }
  $.ui.toast(`Could not open ${label}: ${url}`);
}
var rowHints = () => selected === undefined ? hintsOf(hint ?? "") : itemHints(selected, isListOpen);
async function fillTasks($) {
  return (await $.prompt.fill({ text: "/tasks" })).isFilled;
}
async function coverWidth($, viewport) {
  return viewport?.isFullscreen ? modeLabelWidth(await read($, permissionMode)) : undefined;
}
async function refresh($) {
  isStale = true;
  if (running)
    return;
  running = true;
  try {
    while (isStale) {
      isStale = false;
      snapshot = await take($);
      $.ui.invalidate("ui.render");
      refreshLinks($).catch(() => {});
    }
  } catch (error) {
    $.ui.log(`hud: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    running = false;
  }
}
function register(on) {
  on("session.start", async ($, e, next) => {
    const started = await next(e);
    refresh($);
    return started;
  });
  on("classic.SessionStart", async ($, e, next) => {
    const result = await next(e);
    refresh($);
    return result;
  });
  on("session.measure", async ($, e, next) => {
    refresh($);
    return next(e);
  });
  on("classic.CwdChanged", async ($, e, next) => {
    refresh($);
    return next(e);
  });
  on("command.run", async ($, e, next) => {
    const result = await next(e);
    refresh($);
    return result;
  });
  on("config.set", async ($, e, next) => {
    const result = await next(e);
    refresh($);
    return result;
  });
  on("classic.PostModelSwitch", async ($, e, next) => {
    refresh($);
    return next(e);
  });
  on("classic.SubagentStart", async ($, e, next) => {
    const result = await next(e);
    $.ui.invalidate("ui.render");
    return result;
  });
  on("classic.SubagentStop", async ($, e, next) => {
    const result = await next(e);
    $.ui.invalidate("ui.render");
    return result;
  });
  on("classic.Stop", async ($, e, next) => {
    others = countOthers(e.background_tasks ?? []);
    return next(e);
  });
  on("turn.step", async function* ($, e, next) {
    const effort = e.effort === undefined ? undefined : String(e.effort);
    if (e.agentId === undefined && ran !== effort) {
      ran = effort;
      $.ui.invalidate("ui.render");
    }
    return yield* next(e);
  });
  on("ui.key", { component: "Prompt", key: KEYS }, async ($, e, next) => {
    if (selected === undefined && e.key !== "down")
      return next(e);
    const { text } = await $.prompt.read();
    const { selected: moved, isTaken, opens } = press(e, selected, inView, text, isListOpen);
    const opensList = opens === "agents" && hasList;
    if (opensList)
      isListOpen = !isListOpen;
    if (selected !== moved || opensList) {
      selected = moved;
      $.ui.invalidate("ui.render");
    }
    if (opens === undefined)
      return isTaken ? {} : next(e);
    if (opens === "shells" || opens === "agents" && !hasList)
      return await fillTasks($) ? next(e) : {};
    const link = links[Number(opens.replace("link:", ""))];
    if (link)
      openLink($, link);
    return {};
  });
  on("ui.render", { component: "AgentRow" }, ($, e, next) => isDrawn && !isListOpen ? next({ ...e, props: { ...e.props, isHidden: true } }) : next(e));
  on("ui.render", { component: "PromptHint" }, async ($, e, next) => {
    if (e.props.isDraft && selected !== undefined) {
      selected = undefined;
      $.ui.invalidate("ui.render");
    }
    if (hint !== e.props.hint) {
      hint = e.props.hint;
      $.ui.invalidate("ui.render");
    }
    if (!isDrawn)
      return next(e);
    const { Box, Link, Text } = $.ui.resolve(e);
    const cover = await coverWidth($, e.viewport);
    if (cover === undefined || e.viewport === undefined)
      return h(Box, { height: 0 });
    const width = e.viewport.columns - MARGIN;
    const row = fit(links, rowHints(), width);
    return h(Box, { height: 1, width: 0 }, h(Box, { position: "absolute", left: e.props.isShellMode ? 0 : -cover, width }, ...row.links.flatMap(({ label, url }, i) => [
      ...i > 0 ? [h(Text, { dimColor: true }, SEPARATOR)] : [],
      h(Link, { href: url }, h(Text, { inverse: selected === `link:${i}` }, label))
    ]), h(Text, null, " ".repeat(row.gap)), h(Text, { dimColor: true }, row.hints)));
  });
  on("ui.render", { component: "Welcome" }, ($, e, next) => {
    if (e.props.isLive && header !== e.props.model) {
      header = e.props.model;
      ran = undefined;
      $.ui.invalidate("ui.render");
    }
    return next(e);
  });
  on("ui.render", { component: "StatusLine" }, async ($, e, next) => {
    if (snapshot === undefined)
      return next(e);
    const effort = headerEffort(header ?? "") ?? ran;
    const mode = hasVim && hint !== undefined ? vimMode(hint) : undefined;
    const list = await $.agent.list();
    const agents = countAgents(list);
    const hints = hintsOf(hint ?? "");
    const { columns, maxRows } = e.props;
    shells = countShells(hints, agents, others) ?? shells;
    hasList = list.some(({ hasRow }) => hasRow);
    if (!hasList)
      isListOpen = false;
    const hasBoth = await coverWidth($, e.viewport) === undefined;
    inView = itemRows(agents, shells, hasBoth && maxRows < 2 ? 0 : fit(links, hints, columns).links.length);
    if (selected !== undefined && !inView.flat().includes(selected))
      selected = undefined;
    isDrawn = true;
    const rows = [line({ ...snapshot, effort, agents, shells, selected }, columns, mode)];
    if (hasBoth)
      rows.push(linksRow(links, rowHints(), columns, selected));
    return next({ ...e, props: { ...e.props, text: rows.slice(0, Math.max(1, maxRows)).join(`
`) } });
  });
}
export {
  register
};
