import React, {createContext, useCallback, useContext, useEffect, useRef, useState} from 'react';
import {Check, RotateCcw, X} from 'lucide-react';

interface EditableTextContextValue {
  isAdmin: boolean;
  texts: Record<string, string>;
  saveText: (id: string, next: string) => void;
  deleteText?: (id: string) => void;
}

const EditableTextContext = createContext<EditableTextContextValue>({
  isAdmin: false,
  texts: {},
  saveText: () => {},
});

const SKIP_TAGS = new Set([
  'INPUT',
  'TEXTAREA',
  'SELECT',
  'OPTION',
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'CODE',
  'PRE',
  'CANVAS',
  'SVG',
  'PATH',
]);

const ONLY_SYMBOLS_RE = /^[\d\s:.,/%+\-()[\]{}·•!?—–×÷#@*<>="'’“”]+$/;

function hashTextKey(raw: string): string {
  const normalized = raw.replace(/\s+/g, ' ').trim();
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `tx_${(h >>> 0).toString(36)}_${normalized.length.toString(36)}`;
}

function isEligibleText(raw: string): boolean {
  const trimmed = raw.replace(/\s+/g, ' ').trim();
  if (trimmed.length < 2 || trimmed.length > 220) return false;
  if (ONLY_SYMBOLS_RE.test(trimmed)) return false;
  return true;
}

function shouldSkipElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    const htmlEl = cur as HTMLElement;
    if (htmlEl.isContentEditable) return true;
    if (
      cur.hasAttribute('data-editable-handled') ||
      cur.hasAttribute('data-no-auto-edit') ||
      cur.hasAttribute('data-inline-editor-ui')
    ) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

function collectLeafTextNode(target: Element): Text | null {
  if (shouldSkipElement(target)) return null;
  for (const node of Array.from(target.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE && isEligibleText(node.nodeValue || '')) {
      return node as Text;
    }
  }
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  let cur = walker.nextNode();
  while (cur) {
    if (!shouldSkipElement(cur.parentElement) && isEligibleText(cur.nodeValue || '')) {
      return cur as Text;
    }
    cur = walker.nextNode();
  }
  return null;
}

interface FloatingEditorState {
  keyId: string;
  originalText: string;
  currentText: string;
  hasOverride: boolean;
  top: number;
  left: number;
  multiline: boolean;
}

export const EditableTextProvider: React.FC<{
  isAdmin: boolean;
  texts: Record<string, string>;
  saveText: (id: string, next: string) => void;
  deleteText?: (id: string) => void;
  children: React.ReactNode;
}> = ({isAdmin, texts, saveText, deleteText, children}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const origTextMapRef = useRef<WeakMap<Text, string>>(new WeakMap());
  const textsRef = useRef<Record<string, string>>(texts);
  const rafRef = useRef<number | null>(null);

  const [floatingEditor, setFloatingEditor] = useState<FloatingEditorState | null>(null);
  const [floatingDraft, setFloatingDraft] = useState('');
  const floatingInputRef = useRef<HTMLInputElement | null>(null);
  const floatingAreaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    textsRef.current = texts;
  }, [texts]);

  const applyOverrides = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const currentTexts = textsRef.current;
    const hasAutoKeys = Object.keys(currentTexts).some((k) => k.startsWith('tx_'));
    const origMap = origTextMapRef.current;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      const textNode = node as Text;
      const parent = textNode.parentElement;
      if (parent && !shouldSkipElement(parent)) {
        const raw = textNode.nodeValue ?? '';
        const hadOrig = origMap.has(textNode);
        if (!hadOrig && isEligibleText(raw)) {
          if (hasAutoKeys) {
            origMap.set(textNode, raw);
          }
        }
        const orig = origMap.get(textNode);
        if (orig !== undefined) {
          const leading = orig.match(/^\s*/)?.[0] ?? '';
          const trailing = orig.match(/\s*$/)?.[0] ?? '';
          const key = hashTextKey(orig);
          const override = currentTexts[key];
          const desired = override !== undefined ? `${leading}${override}${trailing}` : orig;
          if (textNode.nodeValue !== desired) {
            textNode.nodeValue = desired;
          }
        }
      }
      node = walker.nextNode();
    }
  }, []);

  useEffect(() => {
    applyOverrides();
  }, [texts, applyOverrides]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const schedule = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        applyOverrides();
      });
    };
    const observer = new MutationObserver(() => {
      if (Object.keys(textsRef.current).some((k) => k.startsWith('tx_'))) {
        schedule();
      }
    });
    observer.observe(root, {childList: true, subtree: true, characterData: false});
    return () => {
      observer.disconnect();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [applyOverrides]);

  useEffect(() => {
    if (!floatingEditor) return;
    const timer = window.setTimeout(() => {
      if (floatingEditor.multiline && floatingAreaRef.current) {
        floatingAreaRef.current.focus();
        floatingAreaRef.current.select();
      } else if (floatingInputRef.current) {
        floatingInputRef.current.focus();
        floatingInputRef.current.select();
      }
    }, 10);
    return () => window.clearTimeout(timer);
  }, [floatingEditor]);

  const handleGlobalDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isAdmin) return;
    const target = e.target as Element | null;
    if (!target || shouldSkipElement(target)) return;

    const textNode = collectLeafTextNode(target);
    if (!textNode) return;

    const currentRaw = textNode.nodeValue ?? '';
    const origMap = origTextMapRef.current;
    if (!origMap.has(textNode)) {
      origMap.set(textNode, currentRaw);
    }
    const origRaw = origMap.get(textNode) ?? currentRaw;
    const origTrimmed = origRaw.replace(/\s+/g, ' ').trim();
    if (!isEligibleText(origTrimmed)) return;

    const keyId = hashTextKey(origTrimmed);
    const hasOverride = typeof textsRef.current[keyId] === 'string';
    const currentText = hasOverride ? textsRef.current[keyId] : origTrimmed;

    const rect = target.getBoundingClientRect();
    const width = 320;
    const clampedLeft = Math.max(12, Math.min(window.innerWidth - width - 12, rect.left));
    const clampedTop =
      rect.bottom + 140 < window.innerHeight
        ? Math.max(12, rect.bottom + 8)
        : Math.max(12, rect.top - 150);

    e.preventDefault();
    e.stopPropagation();

    setFloatingDraft(currentText);
    setFloatingEditor({
      keyId,
      originalText: origTrimmed,
      currentText,
      hasOverride,
      top: clampedTop,
      left: clampedLeft,
      multiline: currentText.length > 52 || origTrimmed.length > 52,
    });
  };

  const commitFloating = () => {
    if (!floatingEditor) return;
    const trimmed = floatingDraft.trim().slice(0, 800);
    const {keyId, currentText} = floatingEditor;
    setFloatingEditor(null);
    if (trimmed && trimmed !== currentText) {
      saveText(keyId, trimmed);
    }
  };

  const resetFloating = () => {
    if (!floatingEditor) return;
    const {keyId} = floatingEditor;
    setFloatingEditor(null);
    if (deleteText) {
      deleteText(keyId);
    }
  };

  return (
    <EditableTextContext.Provider value={{isAdmin, texts, saveText, deleteText}}>
      <div
        ref={rootRef}
        className="contents"
        onDoubleClickCapture={handleGlobalDoubleClick}
      >
        {children}
      </div>

      {isAdmin && floatingEditor && (
        <div
          data-inline-editor-ui="true"
          className="fixed inset-0 z-[120]"
          onClick={() => setFloatingEditor(null)}
        >
          <div
            data-inline-editor-ui="true"
            className="wood-panel fixed w-[min(320px,calc(100vw-24px))] overflow-hidden"
            style={{
              top: floatingEditor.top,
              left: floatingEditor.left,
              color: 'var(--station-text)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="wood-header flex items-center justify-between gap-2 px-3 py-2">
              <span
                className="font-pixel truncate text-[10px] font-bold"
                style={{color: 'var(--station-accent)'}}
              >
                Edit Teks (Atmin)
              </span>
              <button
                type="button"
                onClick={() => setFloatingEditor(null)}
                className="wood-icon-btn flex h-6 w-6 items-center justify-center"
                style={{backgroundColor: 'var(--station-panel)', color: 'var(--station-text)'}}
                aria-label="Tutup editor teks"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2 p-3">
              {floatingEditor.multiline ? (
                <textarea
                  ref={floatingAreaRef}
                  rows={3}
                  maxLength={800}
                  value={floatingDraft}
                  onChange={(e) => setFloatingDraft(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Escape') {
                      setFloatingEditor(null);
                    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      commitFloating();
                    }
                  }}
                  className="w-full rounded px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--station-surface)',
                    color: 'var(--station-text)',
                    border: '1.5px solid var(--station-border)',
                  }}
                />
              ) : (
                <input
                  ref={floatingInputRef}
                  type="text"
                  maxLength={800}
                  value={floatingDraft}
                  onChange={(e) => setFloatingDraft(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Escape') {
                      setFloatingEditor(null);
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      commitFloating();
                    }
                  }}
                  className="w-full rounded px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--station-surface)',
                    color: 'var(--station-text)',
                    border: '1.5px solid var(--station-border)',
                  }}
                />
              )}
              <div className="truncate text-[10px]" style={{color: 'var(--station-muted)'}}>
                Asli: {floatingEditor.originalText}
              </div>
              <div className="flex items-center justify-between gap-1.5">
                {floatingEditor.hasOverride && deleteText ? (
                  <button
                    type="button"
                    onClick={resetFloating}
                    className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold"
                    style={{backgroundColor: 'var(--station-surface)', color: 'var(--station-text)'}}
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                ) : (
                  <span className="text-[10px]" style={{color: 'var(--station-muted)'}}>
                    Enter simpan
                  </span>
                )}
                <button
                  type="button"
                  onClick={commitFloating}
                  className="pixel-btn inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--station-accent)',
                    color: 'var(--station-accent-ink)',
                  }}
                >
                  <Check className="h-3 w-3" />
                  Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </EditableTextContext.Provider>
  );
};

export function useEditableTextValue(id: string, fallback: string): string {
  const {texts} = useContext(EditableTextContext);
  return texts[id] ?? fallback;
}

interface EditableTextProps {
  id: string;
  fallback: string;
  as?: 'span' | 'p' | 'div' | 'h1' | 'h2' | 'h3';
  multiline?: boolean;
  maxLength?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const EditableText: React.FC<EditableTextProps> = ({
  id,
  fallback,
  as: Tag = 'span',
  multiline = false,
  maxLength = 800,
  className = '',
  style,
}) => {
  const {isAdmin, texts, saveText} = useContext(EditableTextContext);
  const currentValue = texts[id] ?? fallback;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(currentValue);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!editing) setDraft(currentValue);
  }, [currentValue, editing]);

  useEffect(() => {
    if (!editing) return;
    if (multiline && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    } else if (inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing, multiline]);

  if (!isAdmin) {
    return (
      <Tag className={className} style={style}>
        {currentValue}
      </Tag>
    );
  }

  const commit = () => {
    const trimmed = draft.trim().slice(0, maxLength);
    setEditing(false);
    if (trimmed && trimmed !== currentValue) {
      saveText(id, trimmed);
    } else {
      setDraft(currentValue);
    }
  };

  if (editing) {
    const commonProps = {
      value: draft,
      maxLength,
      'data-editable-handled': 'true',
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(e.target.value),
      onClick: (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
      },
      onDoubleClick: (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
      },
      onBlur: commit,
    };

    if (multiline) {
      return (
        <textarea
          ref={textareaRef}
          rows={Math.min(6, Math.max(2, Math.ceil(draft.length / 48)))}
          {...commonProps}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') {
              e.preventDefault();
              setDraft(currentValue);
              setEditing(false);
            } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              commit();
            }
          }}
          className={`w-full rounded px-2 py-1 text-inherit outline-none ring-2 ${className}`}
          style={{
            ...style,
            backgroundColor: 'var(--station-surface)',
            color: 'var(--station-text)',
          }}
        />
      );
    }

    return (
      <input
        ref={inputRef}
        type="text"
        {...commonProps}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            setDraft(currentValue);
            setEditing(false);
          }
        }}
        className={`rounded px-1.5 py-0.5 text-inherit outline-none ring-2 ${className}`}
        style={{
          ...style,
          backgroundColor: 'var(--station-surface)',
          color: 'var(--station-text)',
          width: `${Math.min(34, Math.max(8, draft.length + 2))}ch`,
        }}
      />
    );
  }

  return (
    <Tag
      data-editable-handled="true"
      className={`cursor-text decoration-dashed underline-offset-4 hover:underline ${className}`}
      style={style}
      title="Klik 2x untuk edit teks (Atmin)"
      onDoubleClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDraft(currentValue);
        setEditing(true);
      }}
    >
      {currentValue}
    </Tag>
  );
};
