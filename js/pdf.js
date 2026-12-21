/* ============================================================
   NumConvert - Pure JavaScript PDF 1.4 Generator
   Produces a real, crisp, downloadable PDF document with ZERO
   external dependencies (works offline and on any browser).
   ============================================================ */
(function (global) {
  'use strict';

  function sanitizeAscii(str) {
    return String(str == null ? '' : str)
      .replace(/÷/g, '/')
      .replace(/×/g, 'x')
      .replace(/−/g, '-')
      .replace(/–|—/g, '-')
      .replace(/→/g, '->')
      .replace(/•/g, '*')
      .replace(/₀/g, '_0')
      .replace(/₁/g, '_1')
      .replace(/₂/g, '_2')
      .replace(/₃/g, '_3')
      .replace(/₄/g, '_4')
      .replace(/₅/g, '_5')
      .replace(/₆/g, '_6')
      .replace(/₇/g, '_7')
      .replace(/₈/g, '_8')
      .replace(/₉/g, '_9')
      .replace(/⁰/g, '^0')
      .replace(/¹/g, '^1')
      .replace(/²/g, '^2')
      .replace(/³/g, '^3')
      .replace(/⁴/g, '^4')
      .replace(/[^\x20-\x7E]/g, '');
  }

  function pdfEscape(str) {
    return sanitizeAscii(str)
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  function wrapLine(text, maxChars) {
    const clean = sanitizeAscii(text);
    if (clean.length <= maxChars) return [clean];
    const words = clean.split(' ');
    const lines = [];
    let current = '';
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (!current) {
        if (w.length <= maxChars) {
          current = w;
        } else {
          for (let j = 0; j < w.length; j += maxChars) {
            lines.push(w.slice(j, j + maxChars));
          }
        }
      } else if ((current + ' ' + w).length <= maxChars) {
        current += ' ' + w;
      } else {
        lines.push(current);
        if (w.length <= maxChars) {
          current = w;
        } else {
          for (let j = 0; j < w.length; j += maxChars) {
            const chunk = w.slice(j, j + maxChars);
            if (j + maxChars >= w.length) current = chunk;
            else lines.push(chunk);
          }
        }
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function createPdfBytes(pages) {
    // Letter size: 612 x 792 pt
    const objects = [];
    const addObj = (body) => {
      objects.push(body);
      return objects.length; // 1-indexed object id
    };

    const catalogId = addObj(''); // placeholder 1
    const pagesId = addObj('');   // placeholder 2
    const fontRegId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
    const fontMonoId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');

    const pageIds = [];
    pages.forEach((streamContent) => {
      const len = streamContent.length;
      const contentId = addObj(`<< /Length ${len} >>\nstream\n${streamContent}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontRegId} 0 R /F2 ${fontBoldId} 0 R /F3 ${fontMonoId} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      pageIds.push(pageId);
    });

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    for (let i = 0; i < objects.length; i++) {
      offsets.push(pdf.length);
      pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    }

    const xrefStart = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += '0000000000 65535 f \n';
    for (let i = 1; i <= objects.length; i++) {
      pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) {
      bytes[i] = pdf.charCodeAt(i) & 0xff;
    }
    return bytes;
  }

  function buildConversionPdf(conversion, methodIndex) {
    const method = conversion.methods[methodIndex || 0] || conversion.methods[0];
    const MARGIN = 44;
    const PAGE_W = 612;
    const CONTENT_W = PAGE_W - MARGIN * 2;
    const BOTTOM = 52;
    const pages = [];
    let ops = [];
    let y = 740;

    function newPage() {
      if (ops.length) pages.push(ops.join('\n'));
      ops = [];
      // Top thin accent bar on continuation pages
      ops.push('0.31 0.27 0.90 rg');
      ops.push(`0 784 ${PAGE_W} 8 re f`);
      y = 748;
    }

    function ensureSpace(height) {
      if (y - height < BOTTOM) {
        newPage();
      }
    }

    function drawText(text, x, ty, font, size, color) {
      ops.push(color || '0.08 0.10 0.18 rg');
      ops.push(`BT /${font} ${size} Tf ${x} ${ty} Td (${pdfEscape(text)}) Tj ET`);
    }

    // --- Page 1 Hero Header ---
    ops.push('0.31 0.27 0.90 rg');
    ops.push(`0 704 ${PAGE_W} 88 re f`);
    drawText('NumConvert', MARGIN, 748, 'F2', 24, '1 1 1 rg');
    drawText('Number System Converter — Step-by-Step Solution Report', MARGIN, 726, 'F1', 11, '0.88 0.90 1 rg');
    drawText(`Generated: ${new Date().toLocaleString()}`, PAGE_W - MARGIN - 165, 726, 'F1', 8.5, '0.82 0.85 1 rg');
    y = 678;

    // --- Summary Card ---
    ops.push('0.96 0.97 0.99 rg');
    ops.push(`${MARGIN} ${y - 68} ${CONTENT_W} 80 re f`);
    ops.push('0.84 0.87 0.93 RG 0.8 w');
    ops.push(`${MARGIN} ${y - 68} ${CONTENT_W} 80 re S`);

    drawText(`${conversion.fromMeta.label}  ->  ${conversion.toMeta.label}`, MARGIN + 16, y - 8, 'F2', 11, '0.31 0.27 0.90 rg');
    const inputLine = wrapLine(`Input:  ${conversion.cleanedInput} (Base ${conversion.fromBase})`, 76)[0];
    const resultLine = wrapLine(`Result: ${conversion.result} (Base ${conversion.toBase})`, 52)[0];
    drawText(inputLine, MARGIN + 16, y - 30, 'F3', 11, '0.16 0.20 0.30 rg');
    drawText(resultLine, MARGIN + 16, y - 54, 'F2', 15, '0.02 0.59 0.41 rg');
    y -= 94;

    // --- All 4 Systems Comparison ---
    drawText('All Number Systems Equivalent', MARGIN, y, 'F2', 12, '0.10 0.13 0.22 rg');
    y -= 18;
    const sysRows = [
      ['Binary (Base 2)', conversion.allSystems[2]],
      ['Octal (Base 8)', conversion.allSystems[8]],
      ['Decimal (Base 10)', conversion.allSystems[10]],
      ['Hexadecimal (Base 16)', conversion.allSystems[16]]
    ];
    sysRows.forEach(([label, val]) => {
      const wrapped = wrapLine(val, 58);
      ensureSpace(18 + (wrapped.length - 1) * 12);
      ops.push('0.97 0.98 1 rg');
      ops.push(`${MARGIN} ${y - 4 - (wrapped.length - 1) * 12} ${CONTENT_W} ${16 + (wrapped.length - 1) * 12} re f`);
      drawText(label, MARGIN + 8, y, 'F2', 9.5, '0.28 0.33 0.45 rg');
      wrapped.forEach((line, idx) => {
        drawText(line, MARGIN + 150, y - idx * 12, 'F3', 9.5, '0.08 0.10 0.18 rg');
      });
      y -= 18 + (wrapped.length - 1) * 12;
    });
    y -= 14;

    // --- Negative note if applicable ---
    if (conversion.isNegative) {
      ensureSpace(34);
      ops.push('1 0.97 0.90 rg');
      ops.push(`${MARGIN} ${y - 20} ${CONTENT_W} 30 re f`);
      drawText('Sign Note: Convert the positive magnitude first, then attach the minus sign (-) to the final answer.', MARGIN + 10, y - 8, 'F1', 9.5, '0.60 0.35 0.02 rg');
      y -= 36;
    }

    // --- Method Header ---
    ensureSpace(44);
    drawText(`Method: ${method.title}`, MARGIN, y, 'F2', 13, '0.10 0.13 0.22 rg');
    y -= 16;
    wrapLine(method.summary, 90).forEach((ln) => {
      ensureSpace(14);
      drawText(ln, MARGIN, y, 'F1', 10, '0.32 0.37 0.48 rg');
      y -= 13;
    });
    y -= 10;

    // --- Phases ---
    method.phases.forEach((phase) => {
      ensureSpace(36);
      ops.push('0.93 0.94 0.99 rg');
      ops.push(`${MARGIN} ${y - 6} ${CONTENT_W} 22 re f`);
      drawText(phase.title, MARGIN + 10, y + 1, 'F2', 11, '0.24 0.20 0.72 rg');
      y -= 28;

      if (phase.type === 'division') {
        ensureSpace(24);
        ops.push('0.18 0.22 0.32 rg');
        ops.push(`${MARGIN} ${y - 4} ${CONTENT_W} 18 re f`);
        drawText('Step', MARGIN + 8, y + 1, 'F2', 9, '1 1 1 rg');
        drawText('Division', MARGIN + 50, y + 1, 'F2', 9, '1 1 1 rg');
        drawText('Quotient', MARGIN + 260, y + 1, 'F2', 9, '1 1 1 rg');
        drawText('Remainder', MARGIN + 410, y + 1, 'F2', 9, '1 1 1 rg');
        y -= 18;

        phase.steps.forEach((s, idx) => {
          ensureSpace(16);
          if (idx % 2 === 1) {
            ops.push('0.97 0.98 1 rg');
            ops.push(`${MARGIN} ${y - 4} ${CONTENT_W} 15 re f`);
          }
          const remText = phase.base === 16 && s.remainder >= 10 ? `${s.remainder} (${s.digit})` : String(s.remainder);
          const divTxt = wrapLine(`${s.dividend} / ${s.divisor}`, 32)[0];
          const quoTxt = wrapLine(s.quotient, 22)[0];
          drawText(String(s.index), MARGIN + 10, y, 'F3', 9, '0.35 0.40 0.50 rg');
          drawText(divTxt, MARGIN + 50, y, 'F3', 9, '0.10 0.13 0.22 rg');
          drawText(quoTxt, MARGIN + 260, y, 'F3', 9, '0.10 0.13 0.22 rg');
          drawText(remText, MARGIN + 410, y, 'F2', 9.5, '0.31 0.27 0.90 rg');
          y -= 15;
        });

        y -= 8;
        wrapLine(`Read remainders from bottom to top: ${phase.resultMagnitude}`, 80).forEach((ln) => {
          ensureSpace(14);
          drawText(ln, MARGIN + 6, y, 'F2', 10, '0.02 0.59 0.41 rg');
          y -= 14;
        });
      } else if (phase.type === 'multiplication') {
        ensureSpace(22);
        ops.push('0.18 0.22 0.32 rg');
        ops.push(`${MARGIN} ${y - 4} ${CONTENT_W} 18 re f`);
        drawText('Digit', MARGIN + 8, y + 1, 'F2', 9, '1 1 1 rg');
        drawText('Position', MARGIN + 75, y + 1, 'F2', 9, '1 1 1 rg');
        drawText('Calculation', MARGIN + 150, y + 1, 'F2', 9, '1 1 1 rg');
        drawText('Value', MARGIN + 430, y + 1, 'F2', 9, '1 1 1 rg');
        y -= 18;

        phase.steps.forEach((s, idx) => {
          ensureSpace(16);
          if (idx % 2 === 1) {
            ops.push('0.97 0.98 1 rg');
            ops.push(`${MARGIN} ${y - 4} ${CONTENT_W} 15 re f`);
          }
          const digitLabel = phase.base === 16 && s.digitVal >= 10 ? `${s.symbol} (${s.digitVal})` : s.symbol;
          const calcTxt = wrapLine(`${s.digitVal} x ${s.base}^${s.power} = ${s.digitVal} x ${s.weight}`, 44)[0];
          const prodTxt = wrapLine(s.product, 16)[0];
          drawText(digitLabel, MARGIN + 8, y, 'F2', 9, '0.31 0.27 0.90 rg');
          drawText(String(s.position), MARGIN + 80, y, 'F3', 9, '0.35 0.40 0.50 rg');
          drawText(calcTxt, MARGIN + 150, y, 'F3', 9, '0.10 0.13 0.22 rg');
          drawText(prodTxt, MARGIN + 430, y, 'F2', 9, '0.02 0.59 0.41 rg');
          y -= 15;
        });

        y -= 8;
        wrapLine(`Sum of all weighted terms = ${phase.total}`, 80).forEach((ln) => {
          ensureSpace(14);
          drawText(ln, MARGIN + 6, y, 'F2', 10, '0.02 0.59 0.41 rg');
          y -= 14;
        });
      } else if (phase.type === 'bin-to-group') {
        if (phase.padCount > 0) {
          wrapLine(`Pad left with ${phase.padCount} zero(s): ${phase.padded}`, 82).forEach((ln) => {
            ensureSpace(14);
            drawText(ln, MARGIN + 6, y, 'F3', 9.5, '0.30 0.35 0.45 rg');
            y -= 14;
          });
        }
        phase.groups.forEach((g) => {
          ensureSpace(14);
          drawText(`Group ${g.index}:  ${g.bits}_2  =  ${g.value}_10  =  ${g.digit}_${phase.targetBase}`, MARGIN + 12, y, 'F3', 9.5, '0.10 0.13 0.22 rg');
          y -= 14;
        });
        y -= 4;
        drawText(`Combined result: ${phase.result}`, MARGIN + 6, y, 'F2', 10, '0.02 0.59 0.41 rg');
        y -= 14;
      } else if (phase.type === 'group-to-bin') {
        phase.groups.forEach((g) => {
          ensureSpace(14);
          drawText(`Digit ${g.digit}_${phase.sourceBase}  =  ${g.value}_10  =  ${g.bits}_2`, MARGIN + 12, y, 'F3', 9.5, '0.10 0.13 0.22 rg');
          y -= 14;
        });
        y -= 4;
        wrapLine(`Combined binary (leading zeros trimmed): ${phase.result}`, 80).forEach((ln) => {
          ensureSpace(14);
          drawText(ln, MARGIN + 6, y, 'F2', 10, '0.02 0.59 0.41 rg');
          y -= 14;
        });
      } else if (phase.type === 'note') {
        wrapLine(phase.text, 88).forEach((ln) => {
          ensureSpace(14);
          drawText(ln, MARGIN + 6, y, 'F1', 10, '0.20 0.24 0.34 rg');
          y -= 14;
        });
      }

      y -= 12;
    });

    // --- Footer on every page ---
    pages.push(ops.join('\n'));
    const finalized = pages.map((content, idx) => {
      const footer = [
        '0.85 0.88 0.92 RG 0.5 w',
        `${MARGIN} 36 m ${PAGE_W - MARGIN} 36 l S`,
        '0.45 0.50 0.60 rg',
        `BT /F1 8 Tf ${MARGIN} 23 Td (NumConvert - Number System Converter with Step-by-Step Solutions) Tj ET`,
        `BT /F1 8 Tf ${PAGE_W - MARGIN - 52} 23 Td (Page ${idx + 1} of ${pages.length}) Tj ET`
      ].join('\n');
      return content + '\n' + footer;
    });

    return createPdfBytes(finalized);
  }

  function downloadConversionPdf(conversion, methodIndex) {
    if (!conversion || !conversion.valid) return false;
    const bytes = buildConversionPdf(conversion, methodIndex);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const safeName = `${conversion.cleanedInput}-${conversion.fromMeta.short.toLowerCase()}-to-${conversion.toMeta.short.toLowerCase()}`
      .replace(/[^a-zA-Z0-9_-]/g, '_');
    const a = document.createElement('a');
    a.href = url;
    a.download = `NumConvert-${safeName}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  }

  global.NumConvert = global.NumConvert || {};
  global.NumConvert.pdf = {
    downloadConversionPdf,
    buildConversionPdf
  };
})(typeof window !== 'undefined' ? window : globalThis);
