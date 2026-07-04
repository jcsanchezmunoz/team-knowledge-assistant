import React from "react";

function inlineParts(text) {
  const parts = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) parts.push(text.slice(lastIndex, match.index));
    const token = match[0];
    if (token.startsWith("**")) {
      parts.push(<strong key={`${match.index}-b`}>{token.slice(2, -2)}</strong>);
    } else {
      parts.push(<code key={`${match.index}-c`}>{token.slice(1, -1)}</code>);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

export function MarkdownPreview({ content }) {
  const lines = String(content || "").replace(/\r/g, "").split("\n");
  const nodes = [];
  let list = null;
  let code = null;

  function flushList() {
    if (!list) return;
    const Tag = list.type;
    nodes.push(
      <Tag key={`list-${nodes.length}`}>
        {list.items.map((item, index) => (
          <li key={`${item}-${index}`}>{inlineParts(item)}</li>
        ))}
      </Tag>
    );
    list = null;
  }

  function flushCode() {
    if (!code) return;
    nodes.push(
      <pre key={`code-${nodes.length}`}>
        <code>{code.join("\n")}</code>
      </pre>
    );
    code = null;
  }

  lines.forEach((line, index) => {
    if (line.trim().startsWith("```")) {
      if (code) {
        flushCode();
      } else {
        flushList();
        code = [];
      }
      return;
    }

    if (code) {
      code.push(line);
      return;
    }

    if (!line.trim()) {
      flushList();
      return;
    }

    const bullet = line.match(/^\s*[-*]\s+(.+)/);
    if (bullet) {
      if (!list || list.type !== "ul") {
        flushList();
        list = { type: "ul", items: [] };
      }
      list.items.push(bullet[1]);
      return;
    }

    const ordered = line.match(/^\s*\d+\.\s+(.+)/);
    if (ordered) {
      if (!list || list.type !== "ol") {
        flushList();
        list = { type: "ol", items: [] };
      }
      list.items.push(ordered[1]);
      return;
    }

    flushList();

    if (line.startsWith("### ")) {
      nodes.push(<h3 key={index}>{inlineParts(line.slice(4))}</h3>);
    } else if (line.startsWith("## ")) {
      nodes.push(<h2 key={index}>{inlineParts(line.slice(3))}</h2>);
    } else if (line.startsWith("# ")) {
      nodes.push(<h1 key={index}>{inlineParts(line.slice(2))}</h1>);
    } else if (line.startsWith("> ")) {
      nodes.push(<blockquote key={index}>{inlineParts(line.slice(2))}</blockquote>);
    } else {
      nodes.push(<p key={index}>{inlineParts(line)}</p>);
    }
  });

  flushList();
  flushCode();

  return <div className="markdown-preview">{nodes.length ? nodes : <p>Sin contenido.</p>}</div>;
}
