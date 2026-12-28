import { parseInline, parseMarkdown, type Block } from "./markdown.ts";

function InlineText({ text }: { text: string }) {
  return parseInline(text).map(({ style, text: part }, index) => {
    if (style === "strong") return <strong key={index}>{part}</strong>;
    if (style === "emphasis") return <em key={index}>{part}</em>;
    if (style === "code") {
      return (
        <code key={index} className="rounded bg-elevated px-1">
          {part}
        </code>
      );
    }
    return part;
  });
}

const headingSizes = ["text-xl", "text-lg", "text-base"];

function MarkdownBlock({ block }: { block: Block }) {
  switch (block.type) {
    case "heading":
      return (
        <p
          role="heading"
          aria-level={block.level + 2}
          className={`font-semibold ${headingSizes[block.level - 1] ?? "text-sm"}`}
        >
          <InlineText text={block.text} />
        </p>
      );
    case "list": {
      const List = block.isOrdered ? "ol" : "ul";
      return (
        <List className={`pl-6 ${block.isOrdered ? "list-decimal" : "list-disc"}`}>
          {block.items.map((item, index) => (
            <li key={index}>
              <InlineText text={item} />
            </li>
          ))}
        </List>
      );
    }
    case "quote":
      return (
        <blockquote className="border-l-2 border-border pl-4 whitespace-pre-wrap text-text-secondary">
          <InlineText text={block.text} />
        </blockquote>
      );
    case "code":
      return <pre className="overflow-auto rounded bg-background p-3">{block.text}</pre>;
    case "rule":
      return <hr className="border-border" />;
    case "paragraph":
      return (
        <p className="whitespace-pre-wrap">
          <InlineText text={block.text} />
        </p>
      );
  }
}

export function MarkdownView({ text }: { text: string }) {
  return (
    <div className="h-full overflow-auto p-6 select-text">
      <article className="mx-auto flex max-w-[70ch] flex-col gap-3 text-sm leading-6 wrap-anywhere">
        {parseMarkdown(text).map((block, index) => (
          <MarkdownBlock key={index} block={block} />
        ))}
      </article>
    </div>
  );
}
