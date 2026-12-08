import * as mathjs from "mathjs";

import * as localSettings from "./localSettings";
import { MathValue, Scope } from "./types";

interface OverlayText {
  type: "invisible" | "variable" | "comment";
  text: string;
}

/** All the available highlight colors */
const highlightColors = [
  "orange" as const,
  "blue" as const,
  "red" as const,
  "green" as const,
];

type HighlightColor = (typeof highlightColors)[number];

interface OverlayLine {
  parts: OverlayText[];
  highlight?: HighlightColor;
}

/**
 * This returns a string containing all the matching variables from `input` with the appropriate
 * amount of whitespace in-between.
 */
const calcOverlayLine = function (input: string, scope: Scope): OverlayLine {
  let overlayParts: OverlayText[] = [];
  let lastIndex = 0;
  let match;

  const { preComment, comment } = (() => {
    const commentIndex = input.indexOf("#");
    if (commentIndex === -1) {
      // No comment
      return {
        preComment: input,
        comment: "",
      };
    }

    return {
      preComment: input.substring(0, commentIndex),
      comment: input.substring(commentIndex),
    };
  })();

  var regex = /[a-zA-Z_\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF][a-zA-Z0-9_\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF]*/g;

  while ((match = regex.exec(preComment)) !== null) {
    overlayParts.push({
      type: "invisible",
      text: input.substring(lastIndex, match.index),
    });
    if (match[0] in scope) {
      overlayParts.push({
        type: "variable",
        text: match[0],
      });
    } else {
      overlayParts.push({
        type: "invisible",
        text: match[0],
      });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < preComment.length) {
    overlayParts.push({
      type: "invisible",
      text: preComment.substring(lastIndex, preComment.length),
    });
  }

  if (comment.length > 0) {
    overlayParts.push({
      type: "comment",
      text: comment,
    });
  }

  const highlight: OverlayLine["highlight"] | undefined = (() => {
    const highlightRegex = new RegExp(`#.*!(${highlightColors.join("|")})$`);
    const highlightMatch = highlightRegex.exec(input);
    const highlightColor = highlightMatch
      ? (highlightMatch[1] as HighlightColor)
      : undefined;
    if (highlightColor && new Set(highlightColors).has(highlightColor)) {
      return highlightColor as OverlayLine["highlight"];
    }
    return undefined;
  })();

  return {
    parts: overlayParts,
    highlight,
  };
};

const solveEquation = (
  input: string,
  scope: Scope
): { variable: string; value: MathValue } | undefined => {
  const equationParts = input.split("<=>");
  if (
    equationParts.length !== 2 ||
    equationParts[0].trim().length === 0 ||
    equationParts[1].trim().length === 0
  ) {
    return undefined;
  }

  const equation = mathjs.parse(`(${equationParts[0]}) - (${equationParts[1]})`);
  const unknowns = new Set<string>();

  equation.traverse((node, path, parent) => {
    if (
      mathjs.isSymbolNode(node) &&
      !(parent.type === "FunctionNode" && path === "fn") &&
      !(node.name in scope) &&
      !Object.prototype.hasOwnProperty.call(mathjs, node.name)
    ) {
      unknowns.add(node.name);
    }
  });

  if (unknowns.size !== 1) {
    return undefined;
  }

  const variable = Array.from(unknowns)[0];
  const derivative = mathjs.derivative(equation, variable);
  let derivativeDependsOnVariable = false;
  derivative.traverse((node) => {
    if (mathjs.isSymbolNode(node) && node.name === variable) {
      derivativeDependsOnVariable = true;
    }
  });

  if (derivativeDependsOnVariable) {
    return undefined;
  }

  const coefficient = derivative.evaluate(scope);
  const constant = equation.evaluate({ ...scope, [variable]: 0 });
  const isMathValue = (value: unknown): value is MathValue =>
    typeof value === "number" || mathjs.isUnit(value);

  if (
    !isMathValue(coefficient) ||
    !isMathValue(constant) ||
    (typeof coefficient === "number"
      ? coefficient === 0
      : coefficient.value === 0)
  ) {
    return undefined;
  }

  const value = mathjs.divide(mathjs.unaryMinus(constant), coefficient);
  if (
    !isMathValue(value) ||
    (typeof value === "number" && !Number.isFinite(value))
  ) {
    return undefined;
  }

  return { variable, value };
};

/**
 * Given an input string, this will calculate both the overlay and the contents of the answers
 * column.
 */
export const calculate = (
  input: string
  // This approach will break if wrapping lines containing variables since using blank space isn't
  // equivalent to text when it comes to wrapping.
): { overlayLines: OverlayLine[]; answerLines: string[]; scope: Scope } => {
  const binaryOperators: {
    [operator: string]: (a: number, b: number) => number;
  } = {
    "+": function (a, b) {
      return a + b;
    },
    "-": function (a, b) {
      return a - b;
    },
    "/": function (a, b) {
      return a / b;
    },
    "*": function (a, b) {
      return a * b;
    },
  };

  const lines = input.split("\n");

  const answers: (number | mathjs.Unit | undefined | mathjs.Matrix)[] = [];
  const solutionVariables: (string | undefined)[] = [];
  const overlayLines: OverlayLine[] = [];

  /** A block is an unbroken list of consecutive answers */
  const blocks: (number | mathjs.Unit)[][] = [];
  let withinBlock = false;

  let previousAnswerIndex: number | undefined;
  var index = -1;
  const scope: Scope = {};

  // Calculate answers using math.eval()
  for (const line of lines) {
    index++;
    let overlayLine: OverlayLine = {
      parts: [{ type: "invisible", text: line.length === 0 ? " " : line }],
    };

    // Populate 'aboveList' as appropriate within scope
    if (withinBlock && blocks.length > 1) {
      scope["above"] = blocks[blocks.length - 2];
    } else if (blocks.length > 0) {
      scope["above"] = blocks[blocks.length - 1];
    }

    if (line.length > 0) {
      // If the line starts with an operator (+, -, *, /), prepend the previous answer
      const calculation = (() => {
        if (
          binaryOperators[line.replace(/^ +/, "")[0]] &&
          previousAnswerIndex !== undefined &&
          answers[previousAnswerIndex] !== undefined
        ) {
          return answers[previousAnswerIndex] + line;
        }
        return line;
      })();

      try {
        const equationSolution = line.includes("<=>")
          ? solveEquation(line, scope)
          : undefined;
        const answer = line.includes("<=>")
          ? equationSolution?.value
          : mathjs.evaluate(calculation, scope);

        if (equationSolution) {
          scope[equationSolution.variable] = equationSolution.value;
        } else if (line.includes("<=>")) {
          answers[index] = undefined;
        }

        if (typeof answer === "number" || mathjs.isUnit(answer)) {
          answers[index] = answer;
          solutionVariables[index] = equationSolution?.variable;
          scope.ans = answer;
          previousAnswerIndex = index;

          // Add to block
          if (withinBlock) {
            blocks[blocks.length - 1].push(answer);
          } else {
            blocks.push([answer]);
            withinBlock = true;
          }
        } else {
          withinBlock = false;
        }

        if (mathjs.isArray(answer) || mathjs.isMatrix(answer)) {
          // Clone answer in case it's an array or other type which could be mutated
          answers[index] = mathjs.clone(answer) as any;
          scope.ans = answer;
        }

        overlayLine = calcOverlayLine(line, scope);
        overlayLines.push(overlayLine);
      } catch (error) {
        withinBlock = false;
        answers[index] = undefined;
        overlayLine = calcOverlayLine(line, scope);
        overlayLines.push(overlayLine);
      }
    } else {
      withinBlock = false;
      answers[index] = undefined;
      overlayLines.push(overlayLine);
    }
  }

  return {
    overlayLines,
    answerLines: answers.map((answer, answerIndex) => {
      if (answer === undefined) {
        return "";
      }

      const localeOverride = localSettings.locale();

      const formattedAnswer = mathjs.format(answer, (value) => {
        if (
          (Math.abs(value) < 0.0001 || Math.abs(value) > 1e12) &&
          value !== 0
        ) {
          return value.toLocaleString(localeOverride, {
            maximumFractionDigits: 7,
            notation: "scientific",
          });
        }

        return value.toLocaleString(localeOverride, {
          maximumFractionDigits: 6,
        });
      });

      const variable = solutionVariables[answerIndex];
      return variable ? `${variable} = ${formattedAnswer}` : formattedAnswer;
    }),
    scope,
  };
};
