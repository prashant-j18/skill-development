/* ============================================================
   NumConvert - Educational Content, Reference Table & Quiz Data
   ============================================================ */
(function (global) {
  'use strict';

  const SYSTEMS_INFO = [
    {
      base: 2,
      name: 'Binary',
      short: 'BIN',
      color: 'bin',
      digits: '0, 1',
      radixName: 'Base 2',
      tagline: 'The native language of every computer and digital circuit.',
      description:
        'Binary uses only two symbols (0 and 1), representing the OFF and ON voltage states of transistors inside processors, memory, and storage devices.',
      weights: ['2⁰ = 1', '2¹ = 2', '2² = 4', '2³ = 8', '2⁴ = 16', '2⁵ = 32'],
      uses: ['CPU logic & registers', 'Machine code & memory bits', 'Boolean algebra & digital gates', 'Network IP subnets'],
      sampleInput: '11001',
      sampleDec: '25',
      sampleBreakdown: '1×16 + 1×8 + 0×4 + 0×2 + 1×1 = 25'
    },
    {
      base: 8,
      name: 'Octal',
      short: 'OCT',
      color: 'oct',
      digits: '0, 1, 2, 3, 4, 5, 6, 7',
      radixName: 'Base 8',
      tagline: 'Compact shorthand grouping binary bits three at a time.',
      description:
        'Because 8 = 2³, every octal digit maps cleanly to exactly three binary bits (000 through 111). Historically popular in early computing and still used in Unix permissions.',
      weights: ['8⁰ = 1', '8¹ = 8', '8² = 64', '8³ = 512'],
      uses: ['Linux/Unix file permissions (e.g., 755)', 'Compact 3-bit binary notation', 'Legacy minicomputers & aviation transponders'],
      sampleInput: '31',
      sampleDec: '25',
      sampleBreakdown: '3×8 + 1×1 = 24 + 1 = 25'
    },
    {
      base: 10,
      name: 'Decimal',
      short: 'DEC',
      color: 'dec',
      digits: '0, 1, 2, 3, 4, 5, 6, 7, 8, 9',
      radixName: 'Base 10',
      tagline: 'Our everyday human counting system powered by ten digits.',
      description:
        'Decimal evolved from counting on ten fingers. Each position to the left multiplies its place value by 10: ones, tens, hundreds, thousands, and beyond.',
      weights: ['10⁰ = 1', '10¹ = 10', '10² = 100', '10³ = 1,000'],
      uses: ['Everyday math & finance', 'Scientific measurement', 'User-facing interfaces & displays'],
      sampleInput: '25',
      sampleDec: '25',
      sampleBreakdown: '2×10 + 5×1 = 20 + 5 = 25'
    },
    {
      base: 16,
      name: 'Hexadecimal',
      short: 'HEX',
      color: 'hex',
      digits: '0–9 and A–F (A=10 … F=15)',
      radixName: 'Base 16',
      tagline: 'Developer-friendly compact form of 4-bit binary nibbles.',
      description:
        'Because 16 = 2⁴, one hex digit represents exactly four binary bits (one nibble), and two hex digits represent one full byte (00 to FF = 0 to 255).',
      weights: ['16⁰ = 1', '16¹ = 16', '16² = 256', '16³ = 4,096'],
      uses: ['Web colors (#4F46E5)', 'Memory addresses & stack dumps', 'MAC addresses & IPv6', 'Unicode code points (U+0041)'],
      sampleInput: 'A5',
      sampleDec: '165',
      sampleBreakdown: '10×16 + 5×1 = 160 + 5 = 165'
    }
  ];

  // Required test cases from the specification
  const REQUIRED_TESTS = [
    { fromBase: 2, toBase: 10, input: '1010', expected: '10', label: 'Binary → Decimal' },
    { fromBase: 10, toBase: 2, input: '25', expected: '11001', label: 'Decimal → Binary' },
    { fromBase: 10, toBase: 8, input: '25', expected: '31', label: 'Decimal → Octal' },
    { fromBase: 10, toBase: 16, input: '255', expected: 'FF', label: 'Decimal → Hexadecimal' },
    { fromBase: 16, toBase: 10, input: 'A5', expected: '165', label: 'Hexadecimal → Decimal' },
    { fromBase: 8, toBase: 2, input: '17', expected: '1111', label: 'Octal → Binary' }
  ];

  // Quick example chips on Home page
  const QUICK_EXAMPLES = [
    { label: '25 (Dec → Bin)', input: '25', fromBase: 10, toBase: 2 },
    { label: '255 (Dec → Hex)', input: '255', fromBase: 10, toBase: 16 },
    { label: '1010 (Bin → Dec)', input: '1010', fromBase: 2, toBase: 10 },
    { label: 'A5 (Hex → Dec)', input: 'A5', fromBase: 16, toBase: 10 },
    { label: '17 (Oct → Bin)', input: '17', fromBase: 8, toBase: 2 },
    { label: '−42 (Negative)', input: '-42', fromBase: 10, toBase: 2 },
    { label: 'Big 64-bit', input: '18446744073709551615', fromBase: 10, toBase: 16 }
  ];

  // All 12 conversion pairs with curated sample inputs
  const ALL_PAIRS = [
    { from: 2, to: 10, sample: '11001' },
    { from: 2, to: 8, sample: '110110' },
    { from: 2, to: 16, sample: '11111010' },
    { from: 8, to: 2, sample: '17' },
    { from: 8, to: 10, sample: '145' },
    { from: 8, to: 16, sample: '255' },
    { from: 10, to: 2, sample: '25' },
    { from: 10, to: 8, sample: '25' },
    { from: 10, to: 16, sample: '255' },
    { from: 16, to: 2, sample: '2F' },
    { from: 16, to: 8, sample: '3C' },
    { from: 16, to: 10, sample: 'A5' }
  ];

  // Build 0-15 equivalence table dynamically
  const REF_TABLE_0_15 = Array.from({ length: 16 }, (_, n) => ({
    dec: String(n),
    bin: n.toString(2).padStart(4, '0'),
    binShort: n.toString(2),
    oct: n.toString(8),
    hex: n.toString(16).toUpperCase()
  }));

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /**
   * Generate a random quiz question with guaranteed exact answer.
   */
  function generateQuizQuestion(options) {
    const opts = options || {};
    const pairKey = opts.pair || 'all';
    const difficulty = opts.difficulty || 'medium';

    let fromBase, toBase;
    if (pairKey === 'all') {
      const pair = ALL_PAIRS[randInt(0, ALL_PAIRS.length - 1)];
      fromBase = pair.from;
      toBase = pair.to;
    } else {
      const parts = pairKey.split('-').map(Number);
      fromBase = parts[0];
      toBase = parts[1];
    }

    let min = 4;
    let max = 31;
    if (difficulty === 'easy') {
      min = 2;
      max = 15;
    } else if (difficulty === 'medium') {
      min = 12;
      max = 63;
    } else if (difficulty === 'hard') {
      min = 50;
      max = 255;
    } else if (difficulty === 'boss') {
      min = 200;
      max = 1024;
    }

    const decVal = randInt(min, max);
    const input = decVal.toString(fromBase).toUpperCase();
    const expected = decVal.toString(toBase).toUpperCase();
    const fromMeta = global.NumConvert.getBaseMeta(fromBase);
    const toMeta = global.NumConvert.getBaseMeta(toBase);

    return {
      input,
      fromBase,
      toBase,
      fromMeta,
      toMeta,
      decimalValue: String(decVal),
      expected,
      difficulty
    };
  }

  global.NumConvert = global.NumConvert || {};
  global.NumConvert.data = {
    SYSTEMS_INFO,
    REQUIRED_TESTS,
    QUICK_EXAMPLES,
    ALL_PAIRS,
    REF_TABLE_0_15,
    generateQuizQuestion
  };
})(typeof window !== 'undefined' ? window : globalThis);
