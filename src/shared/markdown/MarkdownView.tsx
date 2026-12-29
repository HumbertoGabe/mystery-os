import { createContext, useContext } from "react";
import { parseInline, parseLinks, parseMarkdown, type Block } from "./markdown.ts";

const FollowLink = createContext<((address: string) => void) | undefined>(undefined);

function InlineText({ text }: { text: string }) {
  const follow = useContext(FollowLink);
  if (!follow) return <StyledText text={text} />;
  return parseLinks(text).map((part, index) =>
    typeof part === "string" ? (
      <StyledText key={index} text={part} />
    ) : (
      <button
        key={index}
        type="button"
        role="link"
        title={part.address}
        onClick={() => {
          follow(part.address);
        }}
        className="inline cursor-pointer text-left font-semibold text-[#1f5f9e] underline"
      >
        {part.text}
      </button>
    ),
  );
}

function StyledText({ text }: { text: string }) {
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

type MarkdownViewProps = {
  text: string;
  /** Makes links work. Without it they are plain text. */
  onFollow?: (address: string) => void;
};

export function MarkdownView({ text, onFollow }: MarkdownViewProps) {
  return (
    <FollowLink value={onFollow}>
      <article className="mx-auto flex max-w-[70ch] flex-col gap-3 p-6 text-sm leading-6 wrap-anywhere select-text">
      {parseMarkdown(text).map((block, index) => (
        <MarkdownBlock key={index} block={block} />
      ))}
      </article>
    </FollowLink>
  );
}
