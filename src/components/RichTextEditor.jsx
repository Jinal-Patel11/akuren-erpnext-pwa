import React, { useEffect, useRef, useState } from 'react';
import {
  AlignLeft,
  Bold,
  ChevronDown,
  Code,
  Eraser,
  Highlighter,
  ImagePlus,
  Indent,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Outdent,
  PaintBucket,
  Pilcrow,
  Quote,
  Strikethrough,
  Table as TableIcon,
  Underline,
} from 'lucide-react';

function normalizeEditorHtml(html) {
  const s = String(html || '');
  if (s === '<br>' || s === '<div><br></div>' || s === '<p><br></p>') return '';
  return s;
}

export default function RichTextEditor({
  value = '',
  disabled = false,
  placeholder = 'Type something...',
  onChange,
}) {
  const editorRef = useRef(null);
  const textColorRef = useRef(null);
  const bgColorRef = useRef(null);
  const [openMenu, setOpenMenu] = useState(''); // 'heading' | 'size' | 'align' | 'table' | ''
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const incoming = String(value || '');
    if (el.innerHTML !== incoming && document.activeElement !== el) {
      el.innerHTML = incoming;
    }
  }, [value]);

  const emitChange = () => {
    if (!editorRef.current || !onChange) return;
    onChange(normalizeEditorHtml(editorRef.current.innerHTML));
  };

  const exec = (cmd, arg = null) => {
    if (disabled || !editorRef.current) return;
    editorRef.current.focus();
    try {
      document.execCommand(cmd, false, arg);
    } catch {
      // Ignore unsupported execCommand in synthetic environments
    }
    emitChange();
  };

  const insertHtml = (html) => {
    if (disabled || !editorRef.current) return;
    editorRef.current.focus();
    try {
      document.execCommand('insertHTML', false, html);
    } catch {
      editorRef.current.innerHTML += html;
    }
    emitChange();
  };

  const handleLink = () => {
    if (disabled) return;
    const url = window.prompt('Enter URL (https://...)');
    if (!url) return;
    const safeUrl = /^(https?:|mailto:|\/)/i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    exec('createLink', safeUrl);
  };

  const handleImage = () => {
    if (disabled) return;
    const url = window.prompt('Enter Image URL');
    if (!url) return;
    exec('insertImage', url.trim());
  };

  const handleInsertTable = () => {
    const r = Math.max(1, Math.min(10, Number(tableRows) || 2));
    const c = Math.max(1, Math.min(10, Number(tableCols) || 2));
    let html = '<table class="rte-inserted-table"><tbody>';
    for (let i = 0; i < r; i += 1) {
      html += '<tr>';
      for (let j = 0; j < c; j += 1) {
        html += i === 0 ? '<th>&nbsp;</th>' : '<td>&nbsp;</td>';
      }
      html += '</tr>';
    }
    html += '</tbody></table><p><br></p>';
    insertHtml(html);
    setOpenMenu('');
  };

  return (
    <div className={`rte-wrapper ${disabled ? 'disabled' : ''}`}>
      <div className="rte-toolbar" role="toolbar" aria-label="Formatting toolbar">
        <div className="rte-tool-group">
          <div className="rte-dropdown-wrap">
            <button
              type="button"
              className="rte-btn rte-btn-dropdown"
              disabled={disabled}
              title="Heading"
              onClick={() => setOpenMenu((m) => (m === 'heading' ? '' : 'heading'))}
            >
              <span className="rte-text-glyph">T</span>
              <ChevronDown size={12} />
            </button>
            {openMenu === 'heading' && (
              <div className="rte-popover">
                <button type="button" onClick={() => { exec('formatBlock', 'P'); setOpenMenu(''); }}>
                  Normal Text
                </button>
                <button type="button" onClick={() => { exec('formatBlock', 'H1'); setOpenMenu(''); }}>
                  Heading 1
                </button>
                <button type="button" onClick={() => { exec('formatBlock', 'H2'); setOpenMenu(''); }}>
                  Heading 2
                </button>
                <button type="button" onClick={() => { exec('formatBlock', 'H3'); setOpenMenu(''); }}>
                  Heading 3
                </button>
              </div>
            )}
          </div>

          <div className="rte-dropdown-wrap">
            <button
              type="button"
              className="rte-btn rte-btn-dropdown"
              disabled={disabled}
              title="Font Size"
              onClick={() => setOpenMenu((m) => (m === 'size' ? '' : 'size'))}
            >
              <span className="rte-aa-glyph">AA</span>
              <ChevronDown size={12} />
            </button>
            {openMenu === 'size' && (
              <div className="rte-popover">
                <button type="button" onClick={() => { exec('fontSize', '2'); setOpenMenu(''); }}>
                  Small
                </button>
                <button type="button" onClick={() => { exec('fontSize', '3'); setOpenMenu(''); }}>
                  Normal
                </button>
                <button type="button" onClick={() => { exec('fontSize', '4'); setOpenMenu(''); }}>
                  Medium
                </button>
                <button type="button" onClick={() => { exec('fontSize', '5'); setOpenMenu(''); }}>
                  Large
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="rte-tool-group">
          <button type="button" className="rte-btn" disabled={disabled} title="Bold" onClick={() => exec('bold')}>
            <Bold size={14} />
          </button>
          <button type="button" className="rte-btn" disabled={disabled} title="Italic" onClick={() => exec('italic')}>
            <Italic size={14} />
          </button>
          <button type="button" className="rte-btn" disabled={disabled} title="Underline" onClick={() => exec('underline')}>
            <Underline size={14} />
          </button>
          <button type="button" className="rte-btn" disabled={disabled} title="Strikethrough" onClick={() => exec('strikeThrough')}>
            <Strikethrough size={14} />
          </button>
          <button type="button" className="rte-btn" disabled={disabled} title="Clear Formatting" onClick={() => exec('removeFormat')}>
            <Eraser size={14} />
          </button>
        </div>

        <div className="rte-tool-group">
          <button
            type="button"
            className="rte-btn"
            disabled={disabled}
            title="Highlight Color"
            onClick={() => bgColorRef.current?.click()}
          >
            <PaintBucket size={14} />
          </button>
          <input
            ref={bgColorRef}
            type="color"
            style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
            onChange={(e) => exec('hiliteColor', e.target.value)}
          />
          <button
            type="button"
            className="rte-btn"
            disabled={disabled}
            title="Text Color"
            onClick={() => textColorRef.current?.click()}
          >
            <Highlighter size={14} />
          </button>
          <input
            ref={textColorRef}
            type="color"
            style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
            onChange={(e) => exec('foreColor', e.target.value)}
          />
        </div>

        <div className="rte-tool-group">
          <button
            type="button"
            className="rte-btn"
            disabled={disabled}
            title="Blockquote"
            onClick={() => exec('formatBlock', 'BLOCKQUOTE')}
          >
            <Quote size={14} />
          </button>
          <button
            type="button"
            className="rte-btn"
            disabled={disabled}
            title="Code Block"
            onClick={() => exec('formatBlock', 'PRE')}
          >
            <Code size={14} />
          </button>
        </div>

        <div className="rte-tool-group">
          <button
            type="button"
            className="rte-btn"
            disabled={disabled}
            title="Paragraph Break"
            onClick={() => insertHtml('<p><br></p>')}
          >
            <Pilcrow size={14} />
          </button>
        </div>

        <div className="rte-tool-group">
          <button type="button" className="rte-btn" disabled={disabled} title="Insert Link" onClick={handleLink}>
            <Link2 size={14} />
          </button>
          <button type="button" className="rte-btn" disabled={disabled} title="Insert Image" onClick={handleImage}>
            <ImagePlus size={14} />
          </button>
        </div>

        <div className="rte-tool-group">
          <button
            type="button"
            className="rte-btn"
            disabled={disabled}
            title="Ordered List"
            onClick={() => exec('insertOrderedList')}
          >
            <ListOrdered size={14} />
          </button>
          <button
            type="button"
            className="rte-btn"
            disabled={disabled}
            title="Bullet List"
            onClick={() => exec('insertUnorderedList')}
          >
            <List size={14} />
          </button>
          <button
            type="button"
            className="rte-btn"
            disabled={disabled}
            title="Checklist"
            onClick={() => insertHtml('<ul class="rte-checklist"><li>☐ Item</li></ul>')}
          >
            <ListChecks size={14} />
          </button>
        </div>

        <div className="rte-tool-group">
          <div className="rte-dropdown-wrap">
            <button
              type="button"
              className="rte-btn"
              disabled={disabled}
              title="Align"
              onClick={() => setOpenMenu((m) => (m === 'align' ? '' : 'align'))}
            >
              <AlignLeft size={14} />
            </button>
            {openMenu === 'align' && (
              <div className="rte-popover">
                <button type="button" onClick={() => { exec('justifyLeft'); setOpenMenu(''); }}>
                  Align Left
                </button>
                <button type="button" onClick={() => { exec('justifyCenter'); setOpenMenu(''); }}>
                  Align Center
                </button>
                <button type="button" onClick={() => { exec('justifyRight'); setOpenMenu(''); }}>
                  Align Right
                </button>
                <button type="button" onClick={() => { exec('justifyFull'); setOpenMenu(''); }}>
                  Justify
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="rte-tool-group">
          <button type="button" className="rte-btn" disabled={disabled} title="Outdent" onClick={() => exec('outdent')}>
            <Outdent size={14} />
          </button>
          <button type="button" className="rte-btn" disabled={disabled} title="Indent" onClick={() => exec('indent')}>
            <Indent size={14} />
          </button>
        </div>

        <div className="rte-tool-group" style={{ borderRight: 'none' }}>
          <div className="rte-dropdown-wrap">
            <button
              type="button"
              className="rte-btn rte-btn-dropdown"
              disabled={disabled}
              title="Insert Table"
              onClick={() => setOpenMenu((m) => (m === 'table' ? '' : 'table'))}
            >
              <TableIcon size={14} />
              <span style={{ fontSize: 12, fontWeight: 500 }}>Table</span>
              <ChevronDown size={12} />
            </button>
            {openMenu === 'table' && (
              <div className="rte-popover" style={{ minWidth: 165, padding: 8 }}>
                <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                  <label style={{ fontSize: 11 }}>
                    Rows
                    <input
                      type="number"
                      min={1}
                      max={10}
                      className="form-input"
                      style={{ padding: '4px 6px', height: 28 }}
                      value={tableRows}
                      onChange={(e) => setTableRows(e.target.value)}
                    />
                  </label>
                  <label style={{ fontSize: 11 }}>
                    Cols
                    <input
                      type="number"
                      min={1}
                      max={10}
                      className="form-input"
                      style={{ padding: '4px 6px', height: 28 }}
                      value={tableCols}
                      onChange={(e) => setTableCols(e.target.value)}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ width: '100%' }}
                  onClick={handleInsertTable}
                >
                  Insert Table
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div
        ref={editorRef}
        className="rte-content"
        contentEditable={!disabled}
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={emitChange}
        onBlur={emitChange}
      />
    </div>
  );
}
