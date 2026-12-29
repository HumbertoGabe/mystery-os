import { useRef, type CSSProperties, type KeyboardEvent, type PointerEventHandler } from "react";
import { useLeaving } from "../../desktop/leave.ts";
import type { Card, Mark, PersonCard } from "../../services/board/board.ts";
import { sizeOf } from "../../services/board/geometry.ts";
import { EvidencePicture } from "../evidence/EvidencePicture.tsx";
import { markLabels, titleOf, type EvidenceById } from "./labels.ts";

const markColors: Record<Mark, string> = {
  none: "",
  suspect: "bg-[#a5434f] text-white",
  victim: "bg-[#4c3f63] text-white",
  witness: "bg-[#2f5d6b] text-white",
  cleared: "bg-[#3d6b4c] text-white",
};

const initialsOf = (name: string) => {
  const words = name.trim().split(/\s+/);
  const letters = [words[0], words.length > 1 ? words.at(-1) : ""].map((word) =>
    Array.from(word ?? "")[0]?.toLocaleUpperCase("pt-BR"),
  );
  return letters.join("") || "?";
};

/** The picture that the player chose, or a figure with the initials. */
export function Portrait(props: { card: PersonCard; evidence: EvidenceById; className: string }) {
  const { card, evidence, className } = props;
  const item = card.photo && evidence.get(card.photo.evidenceId);
  const crop = card.photo?.crop === undefined ? undefined : item?.crops?.[card.photo.crop];
  if (crop) {
    return (
      <img
        src={crop.image}
        alt=""
        draggable={false}
        className={`bg-[#33413f] object-cover ${className}`}
      />
    );
  }
  if (item) return <EvidencePicture key={item.id} item={item} className={className} />;
  return (
    <span
      className={`relative grid place-content-center overflow-hidden bg-[#8fa7a2] ${className}`}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 size-full">
        <circle cx="50" cy="40" r="19" fill="#4c5f69" />
        <path d="M12 104q0-40 38-40t38 40z" fill="#4c5f69" />
      </svg>
      <span className="absolute right-1.5 bottom-0.5 font-serif text-xl font-bold text-[#f0ead8]">
        {initialsOf(card.name)}
      </span>
    </span>
  );
}

function Face({ card, evidence }: { card: Card; evidence: EvidenceById }) {
  if (card.kind === "note") {
    return (
      <span className="block h-full overflow-hidden bg-[#ecd98f] px-3 pt-6 pb-2 text-left text-sm leading-5 whitespace-pre-wrap text-[#3a3116] sheet wrap-anywhere">
        {card.text || <span className="italic opacity-75">Escreva aqui o que está pensando</span>}
      </span>
    );
  }
  if (card.kind === "evidence") {
    const item = evidence.get(card.evidenceId);
    return (
      <span className="flex h-full flex-col bg-[#f7f0e2] p-2 text-left text-[#2b3230] sheet">
        {item && <EvidencePicture item={item} className="min-h-0 w-full flex-1" />}
        <span className="mt-1.5 text-xs font-bold text-[#96323f]">Evidência {item?.number}</span>
        <span className="line-clamp-2 min-h-8 text-xs leading-4 font-semibold wrap-anywhere">
          {item?.title}
        </span>
      </span>
    );
  }
  return (
    <span className="flex h-full flex-col bg-[#f7f0e2] p-2 text-left text-[#2b3230] sheet">
      <Portrait card={card} evidence={evidence} className="min-h-0 w-full flex-1" />
      <span className="mt-1.5 line-clamp-1 font-serif text-base leading-5 font-bold wrap-anywhere">
        {titleOf(card, evidence)}
      </span>
      <span className="line-clamp-2 min-h-8 text-xs leading-4 text-[#565c52] wrap-anywhere">
        {card.role || "O que faz?"}
      </span>
      {card.mark !== "none" && (
        <span
          className={`absolute top-3 -right-2 rotate-3 rounded-sm px-2 text-xs leading-5 font-bold shadow-md shadow-black/40 ${markColors[card.mark]}`}
        >
          {markLabels[card.mark]}
        </span>
      )}
    </span>
  );
}

/** The same card always hangs the same way. */
const tiltOf = (id: string) =>
  ((Array.from(id).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 5) - 2) * 0.6;

type Handlers = {
  onPointerDown: PointerEventHandler;
  onPointerMove: PointerEventHandler;
  onPointerUp: PointerEventHandler;
  onLostPointerCapture: PointerEventHandler;
};

type BoardCardProps = {
  card: Card;
  evidence: EvidenceById;
  isSelected: boolean;
  isDimmed: boolean;
  isReadOnly: boolean;
  /** In the hand of the player. */
  isLifted: boolean;
  /** The thread would end here. */
  isTarget: boolean;
  /** Cards that arrive together come one after the other. */
  order: number;
  /** True once the card is no longer on the board. */
  isGone: () => boolean;
  drag: Handlers;
  pinDrag: Handlers;
  onSelect: () => void;
  onOpen: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
};

const kindNames = { person: "Pessoa", evidence: "Evidência", note: "Anotação" };

export function BoardCard(props: BoardCardProps) {
  const { card, evidence, isSelected, isDimmed, isReadOnly, isLifted, isTarget, order } = props;
  const ref = useRef<HTMLDivElement>(null);
  useLeaving(ref, "card-out", props.isGone, { isAbsolute: true });
  const { width, height } = sizeOf(card);
  const style: CSSProperties = {
    left: `${String(card.x)}rem`,
    top: `${String(card.y)}rem`,
    width: `${String(width)}rem`,
    height: `${String(height)}rem`,
    rotate: `${String(isLifted ? 0 : tiltOf(card.id))}deg`,
    animationDelay: `${String(Math.min(order, 8) * 45)}ms`,
  };
  return (
    <div
      ref={ref}
      data-card={card.id}
      data-lifted={isLifted || undefined}
      style={style}
      className={`board-card absolute ${isDimmed ? "opacity-35" : ""} ${isLifted ? "z-3" : isSelected ? "z-2" : "z-1"}`}
    >
      <button
        type="button"
        aria-label={`${kindNames[card.kind]}: ${titleOf(card, evidence)}`}
        aria-pressed={isSelected}
        onClick={props.onSelect}
        onDoubleClick={props.onOpen}
        onKeyDown={props.onKeyDown}
        {...props.drag}
        className={`relative block size-full cursor-grab touch-none outline-offset-4 active:cursor-grabbing aria-pressed:outline-3 aria-pressed:outline-accent ${isTarget ? "outline-3 outline-[#f0e3cf]" : ""}`}
      >
        <Face card={card} evidence={evidence} />
      </button>
      {/* The mouse pulls a thread from the pin. The panel does the same with the keyboard. */}
      <span
        aria-hidden="true"
        data-pin={card.id}
        title={isReadOnly ? undefined : "Puxe um fio daqui até outro cartão"}
        {...(isReadOnly ? {} : props.pinDrag)}
        className={`absolute -top-3 left-1/2 grid size-8 -translate-x-1/2 touch-none place-content-center ${isReadOnly ? "pointer-events-none" : "group cursor-crosshair"}`}
      >
        <span className="size-4.5 rounded-full bg-[radial-gradient(circle_at_35%_30%,#ef9a9f,#a5434f_55%,#6f2631)] shadow-md shadow-black/60 transition-transform group-hover:scale-135" />
      </span>
    </div>
  );
}
