import { useState } from "react";
import { storedId } from "../../case-engine/ids.ts";
import { typeOfName } from "../../desktop/entries.tsx";
import type { EvidenceItem } from "../../services/evidence/types.ts";
import { CabinetObject, GlobeObject, InterviewObject, LetterObject, PhoneObject } from "../../shared/components/objects.tsx";
import { useImageUrl } from "../use-image.ts";

/** The photo itself, or an object that says what kind of thing the evidence is. */
export function EvidencePicture({ item, className }: { item: EvidenceItem; className: string }) {
  const { source, caseId, title } = item;
  const [hasFailed, setHasFailed] = useState(false);
  const url = useImageUrl(storedId(caseId, source.itemId), source.kind === "file" ? title : "");
  if (url !== undefined && !hasFailed) {
    return (
      <img
        src={url}
        alt=""
        draggable={false}
        onError={() => {
          setHasFailed(true);
        }}
        className={`object-cover ${className}`}
      />
    );
  }
  const Icon =
    source.kind === "mail"
      ? LetterObject
      : source.kind === "message"
        ? PhoneObject
        : source.kind === "statement"
          ? InterviewObject
          : source.kind === "page"
            ? GlobeObject
            : source.kind === "record"
              ? CabinetObject
          : typeOfName(title).icon;
  return (
    <span className={`grid place-content-center bg-black/15 ${className}`}>
      <Icon className="size-16" />
    </span>
  );
}
