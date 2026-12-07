// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
import type { ComponentChildren } from 'preact';

const prose = new Set(['h1', 'h2', 'h3', 'p', 'li']);
const inline = new Set(['strong', 'em', 'b', 'i', 'code', 'span', 'sup', 'sub', 'a']);

// Only text and recognized inline formatting contribute to a cell or paragraph.
function readText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE)
    return node.textContent ?? '';
  if (!(node instanceof Element) || node.namespaceURI) return '';
  if (node.localName === 'br') return '\n';
  if (!inline.has(node.localName)) return '';
  return textOfChildren(node);
}

function textOfChildren(element: Element): string {
  return Array.from(element.childNodes, readText).join('');
}

function reportTable(table: Element, key: number) {
  const children = Array.from(table.children).filter(node => !node.namespaceURI);
  const caption = children.find(node => node.localName === 'caption');
  const preceding = table.previousElementSibling;
  const heading = preceding && !preceding.namespaceURI && /^h[1-6]$/.test(preceding.localName)
    ? textOfChildren(preceding).trim() : undefined;

  const cellStyle = { padding: '0.3rem clamp(0.15rem, 0.65vw, 0.45rem)', verticalAlign: 'top', textAlign: 'left',
    borderBottom: '1px solid var(--border-strong)' } as const;
  function row(tr: Element, index: number, head: boolean) {
    return <tr key={index}>{Array.from(tr.children).map((cell, i) => {
      if (cell.namespaceURI) return null;
      const value = textOfChildren(cell);
      if (cell.localName === 'th')
        return <th key={i} style={cellStyle} scope={head ? 'col' : cell.getAttribute('scope') === 'row' ? 'row' : undefined}>{value}</th>;
      if (cell.localName === 'td') return <td key={i} style={cellStyle}>{value}</td>;
      return null;
    })}</tr>;
  }

  return <div key={key} style={{ maxWidth: '100%', overflowX: 'auto' }}>
    <table aria-label={caption ? undefined : heading} style={{ width: '100%', borderCollapse: 'collapse' }}>
      {caption && <caption>{textOfChildren(caption)}</caption>}
      {children.map((section, i) => {
        const tag = section.localName;
        if (tag === 'tr') return <tbody key={i}>{row(section, 0, false)}</tbody>;
        if (tag !== 'thead' && tag !== 'tbody' && tag !== 'tfoot') return null;
        const Section = tag;
        const rows = Array.from(section.children).filter(el => !el.namespaceURI && el.localName === 'tr');
        return <Section key={i}>{rows.map((tr, j) => row(tr, j, tag === 'thead'))}</Section>;
      })}
    </table>
  </div>;
}

export function readHistoricalReport(data: unknown): { title: string; blocks: ComponentChildren[] } | null {
  if (!data || typeof data !== 'object' || !('reports' in data) || !Array.isArray(data.reports))
    return null;
  const entry = data.reports.find(r =>
    r && typeof r === 'object' && typeof r.title === 'string' && typeof r.content === 'string');
  if (!entry || /<!(?:doctype|entity)\b/i.test(entry.content)) return null;
  const doc = new DOMParser().parseFromString(`<report>${entry.content}</report>`, 'application/xml');
  if (doc.querySelector('parsererror')) return null;

  const blocks: ComponentChildren[] = [];
  function walk(parent: Element) {
    for (const node of Array.from(parent.children)) {
      if (node.namespaceURI) continue;
      if (node.localName === 'table') {
        blocks.push(reportTable(node, blocks.length));
      } else if (prose.has(node.localName)) {
        const value = textOfChildren(node).trim();
        if (value) blocks.push(<p key={blocks.length}>{value}</p>);
      } else if (['ul', 'ol', 'section', 'article', 'div'].includes(node.localName)) {
        walk(node);
      }
    }
  }
  walk(doc.documentElement);
  return { title: entry.title, blocks };
}
