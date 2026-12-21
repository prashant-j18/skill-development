/* ============================================================
   NumConvert - BigInt Number System Conversion Engine
   Supports ALL 12 combinations across bases 2, 8, 10, 16.
   Zero floating-point precision loss for huge integers.
   Dynamically generates detailed mathematical steps for every input.
   ============================================================ */
(function (global) {
  'use strict';

  const DIGITS = '0123456789ABCDEF';
  const MAX_INPUT_DIGITS = 256;

  const BASES = {
    2: {
      base: 2,
      key: 'binary',
      name: 'Binary',
      short: 'BIN',
      label: 'Binary (Base 2)',
      compact: 'Binary (2)',
      prefix: '0b',
      allowedText: '0, 1',
      allowedRegex: /^[01]+$/,
      invalidCharRegex: /[^01]/,
      example: '11001',
      color: 'bin'
    },
    8: {
      base: 8,
      key: 'octal',
      name: 'Octal',
      short: 'OCT',
      label: 'Octal (Base 8)',
      compact: 'Octal (8)',
      prefix: '0o',
      allowedText: '0–7',
      allowedRegex: /^[0-7]+$/,
      invalidCharRegex: /[^0-7]/,
      example: '31',
      color: 'oct'
    },
    10: {
      base: 10,
      key: 'decimal',
      name: 'Decimal',
      short: 'DEC',
      label: 'Decimal (Base 10)',
      compact: 'Decimal (10)',
      prefix: '',
      allowedText: '0–9',
      allowedRegex: /^[0-9]+$/,
      invalidCharRegex: /[^0-9]/,
      example: '25',
      color: 'dec'
    },
    16: {
      base: 16,
      key: 'hexadecimal',
      name: 'Hexadecimal',
      short: 'HEX',
      label: 'Hexadecimal (Base 16)',
      compact: 'Hexadecimal (16)',
      prefix: '0x',
      allowedText: '0–9, A–F',
      allowedRegex: /^[0-9A-F]+$/,
      invalidCharRegex: /[^0-9A-F]/,
      example: 'A5',
      color: 'hex'
    }
  };

  function getBaseMeta(base) {
    const num = Number(base);
    return BASES[num] || null;
  }

  function digitToValue(ch) {
    return DIGITS.indexOf(ch.toUpperCase());
  }

  function valueToDigit(val) {
    return DIGITS[Number(val)];
  }

  function normalizeInput(raw) {
    return String(raw == null ? '' : raw).replace(/[\s,_]+/g, '').toUpperCase();
  }

  /**
   * Validates user input for a given base.
   * Returns { valid, error, cleaned, magnitude, isNegative, hadLeadingZeros }
   */
  function validateInput(raw, base) {
    const meta = getBaseMeta(base);
    if (!meta) {
      return { valid: false, error: 'Unsupported number system selected.' };
    }

    const trimmed = String(raw == null ? '' : raw).trim();
    if (!trimmed) {
      return {
        valid: false,
        error: `Please enter a ${meta.name.toLowerCase()} number (allowed characters: ${meta.allowedText}).`
      };
    }

    let cleaned = normalizeInput(trimmed);
    let isNegative = false;

    if (cleaned.startsWith('-')) {
      isNegative = true;
      cleaned = cleaned.slice(1);
    } else if (cleaned.startsWith('+')) {
      cleaned = cleaned.slice(1);
    }

    if (!cleaned) {
      return {
        valid: false,
        error: `Please enter at least one digit after the sign for ${meta.name}.`
      };
    }

    // Check if user pasted a decimal point
    if (cleaned.includes('.')) {
      return {
        valid: false,
        error: `Fractional numbers (with ".") are not supported yet. Please enter a whole ${meta.name.toLowerCase()} integer.`
      };
    }

    // Check for optional standard prefix (0B, 0O, 0X) mismatch or strip if matching
    if (base === 2 && /^0B[01]+$/i.test(cleaned)) cleaned = cleaned.slice(2);
    if (base === 8 && /^0O[0-7]+$/i.test(cleaned)) cleaned = cleaned.slice(2);
    if (base === 16 && /^0X[0-9A-F]+$/i.test(cleaned)) cleaned = cleaned.slice(2);

    const badMatch = cleaned.match(meta.invalidCharRegex);
    if (badMatch) {
      const badChar = badMatch[0];
      return {
        valid: false,
        error: `Invalid ${meta.name.toLowerCase()} number. ${meta.name} only allows digits ${meta.allowedText}. Unexpected character: "${badChar}".`
      };
    }

    if (cleaned.length > MAX_INPUT_DIGITS) {
      return {
        valid: false,
        error: `Input is too long (${cleaned.length} digits). Maximum supported length is ${MAX_INPUT_DIGITS} digits.`
      };
    }

    const stripped = cleaned.replace(/^0+/, '');
    const magnitude = stripped || '0';
    const hadLeadingZeros = magnitude !== cleaned;

    // Normalize -0 to positive 0
    if (magnitude === '0') {
      isNegative = false;
    }

    return {
      valid: true,
      error: null,
      cleaned,
      magnitude,
      isNegative,
      hadLeadingZeros
    };
  }

  /**
   * Parse validated non-negative magnitude string in `base` into a BigInt.
   */
  function parseToBigInt(magnitude, base) {
    const b = BigInt(base);
    let acc = 0n;
    for (let i = 0; i < magnitude.length; i++) {
      acc = acc * b + BigInt(digitToValue(magnitude[i]));
    }
    return acc;
  }

  /**
   * Convert non-negative BigInt to uppercase string in target `base`.
   */
  function bigIntToBase(value, base) {
    if (value === 0n) return '0';
    const b = BigInt(base);
    let n = value;
    let out = '';
    while (n > 0n) {
      const rem = Number(n % b);
      out = DIGITS[rem] + out;
      n = n / b;
    }
    return out;
  }

  /**
   * Build repeated-division step array: Decimal BigInt -> Target Base
   */
  function buildDivisionSteps(decimalValue, targetBase) {
    const b = BigInt(targetBase);
    const steps = [];

    if (decimalValue === 0n) {
      steps.push({
        index: 1,
        dividend: '0',
        divisor: targetBase,
        quotient: '0',
        remainder: 0,
        digit: '0',
        equation: `0 ÷ ${targetBase} = 0, remainder 0`,
        why: `Zero divided by any base (${targetBase}) gives quotient 0 and remainder 0, so the result is simply 0.`
      });
      return steps;
    }

    let current = decimalValue;
    let idx = 1;
    while (current > 0n) {
      const quotient = current / b;
      const remainder = Number(current % b);
      const digit = valueToDigit(remainder);
      const hexNote =
        targetBase === 16 && remainder >= 10
          ? ` (hex digit ${digit})`
          : '';
      const why =
        targetBase === 16 && remainder >= 10
          ? `Each remainder is one place-value digit in Base 16. Since ${remainder} is 10 or greater, hexadecimal represents it with the letter ${digit}. The quotient ${quotient} moves to the next division.`
          : `Dividing by ${targetBase} peels off the rightmost Base ${targetBase} digit as the remainder (${remainder}). The quotient (${quotient}) represents the remaining higher-order digits to convert next.`;

      steps.push({
        index: idx,
        dividend: current.toString(10),
        divisor: targetBase,
        quotient: quotient.toString(10),
        remainder,
        digit,
        equation: `${current.toString(10)} ÷ ${targetBase} = ${quotient.toString(10)}, remainder ${remainder}${hexNote}`,
        why
      });

      current = quotient;
      idx++;
    }
    return steps;
  }

  /**
   * Build positional-multiplication step array: Source Base Magnitude -> Decimal BigInt
   */
  function buildMultiplicationSteps(magnitude, sourceBase) {
    const b = BigInt(sourceBase);
    const len = magnitude.length;
    const steps = [];
    let runningTotal = 0n;

    for (let i = 0; i < len; i++) {
      const ch = magnitude[i];
      const digitVal = digitToValue(ch);
      const power = len - 1 - i;
      const weight = b ** BigInt(power);
      const product = BigInt(digitVal) * weight;
      runningTotal += product;

      const labelDigit = sourceBase === 16 && digitVal >= 10 ? `${ch} (= ${digitVal})` : ch;
      const term = `${digitVal} × ${sourceBase}^${power}`;
      const expandedTerm = `${digitVal} × ${weight.toString(10)}`;

      steps.push({
        index: i + 1,
        position: power,
        symbol: ch,
        digitVal,
        base: sourceBase,
        power,
        weight: weight.toString(10),
        product: product.toString(10),
        runningTotal: runningTotal.toString(10),
        term,
        expandedTerm,
        equation: `${labelDigit} × ${sourceBase}^${power} = ${digitVal} × ${weight.toString(10)} = ${product.toString(10)}`,
        why: `Position ${power} (counting from 0 on the right) carries a weight of ${sourceBase}^${power} = ${weight.toString(10)}. Multiplying the digit value (${digitVal}) by its place weight contributes ${product.toString(10)} to the decimal total.`
      });
    }

    return {
      steps,
      total: runningTotal.toString(10)
    };
  }

  /**
   * Build direct bit-grouping steps (Binary <-> Octal: 3 bits, Binary <-> Hex: 4 bits)
   */
  function buildBinaryToGroupSteps(binMagnitude, targetBase) {
    const groupSize = targetBase === 8 ? 3 : 4;
    const rem = binMagnitude.length % groupSize;
    const padCount = rem === 0 ? 0 : groupSize - rem;
    const padded = '0'.repeat(padCount) + binMagnitude;
    const groups = [];

    for (let i = 0; i < padded.length; i += groupSize) {
      const bits = padded.slice(i, i + groupSize);
      const value = parseInt(bits, 2);
      const digit = valueToDigit(value);
      groups.push({
        index: i / groupSize + 1,
        bits,
        value,
        digit,
        equation: `${bits}₂ = ${value}₁₀ = ${digit}${targetBase === 16 ? '₁₆' : '₈'}`,
        why: `Because ${targetBase} = 2^${groupSize}, every group of ${groupSize} binary bits maps directly to exactly one ${getBaseMeta(targetBase).name.toLowerCase()} digit with no carries between groups.`
      });
    }

    return {
      groupSize,
      padCount,
      original: binMagnitude,
      padded,
      groups,
      result: groups.map((g) => g.digit).join('').replace(/^0+/, '') || '0'
    };
  }

  function buildGroupToBinarySteps(magnitude, sourceBase) {
    const groupSize = sourceBase === 8 ? 3 : 4;
    const groups = [];

    for (let i = 0; i < magnitude.length; i++) {
      const digit = magnitude[i];
      const value = digitToValue(digit);
      const bits = value.toString(2).padStart(groupSize, '0');
      groups.push({
        index: i + 1,
        digit,
        value,
        bits,
        equation: `${digit}${sourceBase === 16 ? '₁₆' : '₈'} = ${value}₁₀ = ${bits}₂`,
        why: `Because ${sourceBase} = 2^${groupSize}, each ${getBaseMeta(sourceBase).name.toLowerCase()} digit expands independently into a fixed ${groupSize}-bit binary group.`
      });
    }

    const joined = groups.map((g) => g.bits).join('');
    const result = joined.replace(/^0+/, '') || '0';
    return {
      groupSize,
      groups,
      paddedResult: joined,
      result
    };
  }

  /**
   * Generate a full, structured conversion object with dynamic step methods.
   */
  function convert(rawInput, fromBase, toBase) {
    const sourceBase = Number(fromBase);
    const targetBase = Number(toBase);
    const fromMeta = getBaseMeta(sourceBase);
    const toMeta = getBaseMeta(targetBase);

    if (!fromMeta || !toMeta) {
      return { valid: false, error: 'Invalid source or target number system.' };
    }

    const validation = validateInput(rawInput, sourceBase);
    if (!validation.valid) {
      return { valid: false, error: validation.error };
    }

    const { magnitude, isNegative, hadLeadingZeros, cleaned } = validation;
    const signPrefix = isNegative ? '-' : '';
    const absDecimal = parseToBigInt(magnitude, sourceBase);
    const decimalMagnitude = absDecimal.toString(10);
    const resultMagnitude = bigIntToBase(absDecimal, targetBase);
    const result = signPrefix + resultMagnitude;

    const allSystems = {
      2: signPrefix + bigIntToBase(absDecimal, 2),
      8: signPrefix + bigIntToBase(absDecimal, 8),
      10: signPrefix + decimalMagnitude,
      16: signPrefix + bigIntToBase(absDecimal, 16)
    };

    const methods = [];

    if (sourceBase === targetBase) {
      methods.push({
        id: 'same',
        title: 'Identity (Same Base)',
        badge: 'Direct',
        summary: `Source and target are both ${fromMeta.name} (Base ${sourceBase}), so the normalized value stays the same.`,
        phases: [
          {
            type: 'note',
            title: 'No Base Change Needed',
            text: `The digits of (${signPrefix}${magnitude})_${sourceBase} are already in ${toMeta.name} (Base ${targetBase}).${hadLeadingZeros ? ' Leading zeros were removed for clean formatting.' : ''}`,
            why: 'Converting a number to the same base leaves every place value and digit identical.'
          }
        ]
      });
    } else if (sourceBase === 10) {
      // Decimal -> Binary / Octal / Hex
      const divSteps = buildDivisionSteps(absDecimal, targetBase);
      methods.push({
        id: 'division',
        title: 'Repeated Division Method',
        badge: 'Standard Method',
        summary: `Repeatedly divide ${decimalMagnitude} by ${targetBase} and record each remainder. Read the remainders from bottom to top.`,
        phases: [
          {
            type: 'division',
            title: `Divide by ${targetBase} Repeatedly`,
            base: targetBase,
            dividend: decimalMagnitude,
            steps: divSteps,
            resultMagnitude,
            signPrefix,
            why: `Each division by ${targetBase} extracts the next least-significant digit in Base ${targetBase} as the remainder. Because the first remainder is the ones place (rightmost), we read all remainders from bottom to top.`
          }
        ]
      });
    } else if (targetBase === 10) {
      // Binary / Octal / Hex -> Decimal
      const mult = buildMultiplicationSteps(magnitude, sourceBase);
      methods.push({
        id: 'multiplication',
        title: 'Positional Multiplication Method',
        badge: 'Standard Method',
        summary: `Multiply each digit of ${magnitude} by ${sourceBase} raised to its position power (starting from 0 on the right), then sum the terms.`,
        phases: [
          {
            type: 'multiplication',
            title: `Expand Using Powers of ${sourceBase}`,
            base: sourceBase,
            magnitude,
            steps: mult.steps,
            total: mult.total,
            signPrefix,
            why: `Every positional number system expresses a number as a sum of digit × base^position. Adding those weighted values translates the number directly into Decimal (Base 10).`
          }
        ]
      });
    } else {
      // Non-decimal -> Non-decimal: offer BOTH Direct Grouping AND Via Decimal!
      const isDirectPair =
        (sourceBase === 2 && (targetBase === 8 || targetBase === 16)) ||
        ((sourceBase === 8 || sourceBase === 16) && targetBase === 2);
      const isOctHexPair =
        (sourceBase === 8 && targetBase === 16) ||
        (sourceBase === 16 && targetBase === 8);

      // Method 1 (Direct Grouping) — super intuitive for engineers
      if (isDirectPair) {
        if (sourceBase === 2) {
          const grouping = buildBinaryToGroupSteps(magnitude, targetBase);
          methods.push({
            id: 'grouping',
            title: `Direct ${grouping.groupSize}-Bit Grouping`,
            badge: 'Fastest Method',
            summary: `Group binary bits into sets of ${grouping.groupSize} from right to left and map each group directly to its ${toMeta.name} digit.`,
            phases: [
              {
                type: 'bin-to-group',
                title: `Group into ${grouping.groupSize}-Bit Chunks & Map`,
                sourceBase,
                targetBase,
                ...grouping,
                signPrefix,
                why: `Since ${targetBase} is an exact power of 2 (${targetBase} = 2^${grouping.groupSize}), you don't even need decimal! Pad the left with zeros if needed, split into ${grouping.groupSize}-bit groups, and convert each chunk directly.`
              }
            ]
          });
        } else {
          const grouping = buildGroupToBinarySteps(magnitude, sourceBase);
          methods.push({
            id: 'grouping',
            title: `Direct ${grouping.groupSize}-Bit Expansion`,
            badge: 'Fastest Method',
            summary: `Replace each ${fromMeta.name} digit with its exact ${grouping.groupSize}-bit binary equivalent, then join the bits together.`,
            phases: [
              {
                type: 'group-to-bin',
                title: `Expand Each Digit into ${grouping.groupSize} Bits`,
                sourceBase,
                targetBase,
                ...grouping,
                signPrefix,
                why: `Since ${sourceBase} = 2^${grouping.groupSize}, every single ${fromMeta.name.toLowerCase()} digit maps uniquely to a ${grouping.groupSize}-bit binary pattern. Concatenate them and drop any leading zeros.`
              }
            ]
          });
        }
      } else if (isOctHexPair) {
        const step1 = buildGroupToBinarySteps(magnitude, sourceBase);
        const step2 = buildBinaryToGroupSteps(step1.result, targetBase);
        methods.push({
          id: 'grouping',
          title: 'Direct Binary Bridge Method',
          badge: 'Fastest Method',
          summary: `Convert ${fromMeta.name} → Binary (${step1.groupSize}-bit expansion), then regroup Binary → ${toMeta.name} (${step2.groupSize}-bit chunks).`,
          phases: [
            {
              type: 'group-to-bin',
              title: `Step 1: ${fromMeta.name} → Binary (${step1.groupSize}-bit expansion)`,
              sourceBase,
              targetBase: 2,
              ...step1,
              signPrefix,
              why: `Binary acts as a fast bridge because both 8 (2³) and 16 (2⁴) are exact powers of 2.`
            },
            {
              type: 'bin-to-group',
              title: `Step 2: Binary → ${toMeta.name} (${step2.groupSize}-bit grouping)`,
              sourceBase: 2,
              targetBase,
              ...step2,
              signPrefix,
              why: `Now regroup the binary string from right to left into ${step2.groupSize}-bit chunks and read off each ${toMeta.name.toLowerCase()} digit.`
            }
          ]
        });
      }

      // Method 2: Via Intermediate Decimal (Always accurate & taught in exams!)
      const mult = buildMultiplicationSteps(magnitude, sourceBase);
      const divSteps = buildDivisionSteps(absDecimal, targetBase);
      methods.push({
        id: 'via-decimal',
        title: 'Via Intermediate Decimal (2 Steps)',
        badge: 'Exam Method',
        summary: `First convert ${fromMeta.name} → Decimal using positional multiplication, then convert Decimal → ${toMeta.name} using repeated division.`,
        phases: [
          {
            type: 'multiplication',
            title: `Step 1: ${fromMeta.name} → Decimal (Multiplication)`,
            base: sourceBase,
            magnitude,
            steps: mult.steps,
            total: mult.total,
            signPrefix,
            why: `Translating to Base 10 gives a familiar intermediate value (${signPrefix}${mult.total}) that works for converting between ANY two number bases.`
          },
          {
            type: 'division',
            title: `Step 2: Decimal → ${toMeta.name} (Repeated Division)`,
            base: targetBase,
            dividend: decimalMagnitude,
            steps: divSteps,
            resultMagnitude,
            signPrefix,
            why: `Now apply repeated division by ${targetBase} to ${decimalMagnitude} and read the remainders from bottom to top to reach Base ${targetBase}.`
          }
        ]
      });
    }

    // Build flat narration / printable text steps
    const plainSteps = buildPlainTextSteps({
      fromMeta,
      toMeta,
      signPrefix,
      magnitude,
      resultMagnitude,
      result,
      methods,
      isNegative,
      hadLeadingZeros,
      cleaned
    });

    return {
      valid: true,
      error: null,
      rawInput: String(rawInput).trim(),
      cleanedInput: (isNegative ? '-' : '') + magnitude,
      magnitude,
      isNegative,
      hadLeadingZeros,
      signPrefix,
      fromBase: sourceBase,
      toBase: targetBase,
      fromMeta,
      toMeta,
      decimalValue: decimalMagnitude,
      resultMagnitude,
      result,
      allSystems,
      methods,
      plainSteps,
      isLargeInteger: magnitude.length > 15 && sourceBase === 10 || absDecimal > BigInt(Number.MAX_SAFE_INTEGER),
      timestamp: Date.now()
    };
  }

  function buildPlainTextSteps(ctx) {
    const lines = [];
    lines.push(`Convert ${ctx.signPrefix}${ctx.magnitude} from ${ctx.fromMeta.label} to ${ctx.toMeta.label}.`);
    if (ctx.isNegative) {
      lines.push(`Step 0: Handle the negative sign. Convert the positive magnitude ${ctx.magnitude}, then place a minus sign (−) in front of the final answer.`);
    }
    const primary = ctx.methods[0];
    if (primary) {
      lines.push(`Method: ${primary.title}.`);
      primary.phases.forEach((phase) => {
        lines.push(phase.title);
        if (phase.type === 'division') {
          phase.steps.forEach((s) => lines.push(`  ${s.equation}`));
          lines.push(`  Read remainders from bottom to top: ${phase.steps.slice().reverse().map((s) => s.digit).join('')}`);
        } else if (phase.type === 'multiplication') {
          const expr = phase.steps.map((s) => `${s.digitVal}(${s.base}^${s.power})`).join(' + ');
          const sums = phase.steps.map((s) => s.product).join(' + ');
          lines.push(`  = ${expr}`);
          lines.push(`  = ${sums}`);
          lines.push(`  = ${phase.total}`);
        } else if (phase.type === 'bin-to-group') {
          if (phase.padCount > 0) {
            lines.push(`  Pad left with ${phase.padCount} zero(s): ${phase.padded}`);
          }
          phase.groups.forEach((g) => lines.push(`  ${g.bits} -> ${g.digit}`));
          lines.push(`  Combined result: ${phase.result}`);
        } else if (phase.type === 'group-to-bin') {
          phase.groups.forEach((g) => lines.push(`  ${g.digit} -> ${g.bits}`));
          lines.push(`  Combined binary: ${phase.result}`);
        } else if (phase.type === 'note') {
          lines.push(`  ${phase.text}`);
        }
      });
    }
    lines.push(`Final Answer: ${ctx.result} in ${ctx.toMeta.label}.`);
    return lines;
  }

  /**
   * Formats a string in readable groups for visual display (e.g., binary nibbles).
   */
  function formatGrouped(valueStr, base) {
    if (!valueStr) return '';
    const isNeg = valueStr.startsWith('-');
    const body = isNeg ? valueStr.slice(1) : valueStr;
    const size = base === 2 ? 4 : base === 10 ? 3 : 4;
    if (body.length <= size) return valueStr;
    const sep = base === 10 ? ',' : ' ';
    let out = '';
    let count = 0;
    for (let i = body.length - 1; i >= 0; i--) {
      if (count > 0 && count % size === 0) out = sep + out;
      out = body[i] + out;
      count++;
    }
    return (isNeg ? '-' : '') + out;
  }

  global.NumConvert = global.NumConvert || {};
  global.NumConvert.BASES = BASES;
  global.NumConvert.BASE_LIST = [2, 8, 10, 16];
  global.NumConvert.getBaseMeta = getBaseMeta;
  global.NumConvert.validateInput = validateInput;
  global.NumConvert.convert = convert;
  global.NumConvert.formatGrouped = formatGrouped;
  global.NumConvert.parseToBigInt = parseToBigInt;
  global.NumConvert.bigIntToBase = bigIntToBase;
})(typeof window !== 'undefined' ? window : globalThis);
