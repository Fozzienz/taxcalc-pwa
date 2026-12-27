"use client";

import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { Camera, ImagePlus } from "lucide-react";
import { buttonClass, cx } from "@/components/ui";

const FILE_ACCEPT =
  "image/*,.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function ReceiptAttach({
  compressing,
  hasFile,
  preview,
  onFile,
  onRemove,
}: {
  compressing: boolean;
  hasFile: boolean;
  preview?: ReactNode;
  onFile: (file: File) => void;
  onRemove: () => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  const dragDepth = useRef(0);

  function take(file: File | undefined) {
    if (file) onFile(file);
  }

  return (
    <div
      className={cx("mt-4 rounded-xl border p-3", dragOver ? "border-dashed border-mint" : "border-line")}
      onDragEnter={(event) => {
        event.preventDefault();
        dragDepth.current += 1;
        setDragOver(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        dragDepth.current -= 1;
        if (dragDepth.current <= 0) {
          dragDepth.current = 0;
          setDragOver(false);
        }
      }}
      onDrop={(event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        dragDepth.current = 0;
        setDragOver(false);
        take(event.dataTransfer.files?.[0]);
      }}
    >
      <p className="text-sm font-medium">Receipt or invoice</p>
      <p className="mt-1 text-xs leading-5 text-fog">
        On a phone, Take photo opens the camera. A photo, PDF, or Word file can also be attached. It is encrypted with your records before upload, and it travels with a backup.
      </p>
      {dragOver ? <p className="mt-2 text-sm text-mint">Drop the file to attach it</p> : null}
      {preview}
      <div className="mt-3 flex flex-wrap gap-2">
        <label className={cx(buttonClass.ghost, "cursor-pointer md:hidden", compressing && "opacity-50")}>
          <Camera size={16} /> Take photo
          <input
            className="sr-only"
            type="file"
            accept="image/*"
            capture="environment"
            disabled={compressing}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              take(file);
            }}
          />
        </label>
        <label className={cx(buttonClass.ghost, "cursor-pointer", compressing && "opacity-50")}>
          <ImagePlus size={16} /> {compressing ? "Preparing file…" : hasFile ? "Replace file" : "Attach file"}
          <input
            className="sr-only"
            type="file"
            accept={FILE_ACCEPT}
            disabled={compressing}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              take(file);
            }}
          />
        </label>
        {hasFile ? (
          <button type="button" className={buttonClass.ghost} onClick={onRemove}>
            Remove file
          </button>
        ) : null}
      </div>
    </div>
  );
}
