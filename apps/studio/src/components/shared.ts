import { Component, Input, signal } from "@angular/core";
import { VqButton } from "velqora-ui";
import type { CardPreviewProps } from "../types.js";
import { renderPreview } from "../lib/preview.js";

@Component({
  selector: "sigil-preview",
  template: `<img
    class="mx-auto block max-w-full"
    [src]="src"
    [alt]="card.card + ' card for ' + snapshot.login"
  />`,
})
export class Preview {
  @Input({ required: true }) card!: CardPreviewProps["card"];
  @Input({ required: true }) snapshot!: CardPreviewProps["snapshot"];
  @Input({ required: true }) theme!: CardPreviewProps["theme"];
  src = "";
  ngOnChanges() {
    this.src =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(
        renderPreview({ card: this.card, snapshot: this.snapshot, theme: this.theme }),
      );
  }
}

export function download(filename: string, content: string, type = "text/plain;charset=utf-8") {
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([content], { type }));
  link.href = url;
  link.download = filename;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
@Component({
  selector: "sigil-code",
  imports: [VqButton],
  template: ` <div class="flex flex-wrap items-center justify-between gap-2 my-2">
      <span class="notebook-kicker">{{ label }}</span>
      <vq-button shape="pill" variant="outline" [ariaLabel]="'Copy ' + label" (pressed)="copy()"
        >Copy</vq-button
      >
    </div>
    <span role="status">{{ last() === code ? message() : "" }}</span>
    <pre
      class="notebook-code max-h-96 overflow-auto"
      tabindex="0"
      [attr.aria-label]="label"
    ><code>{{code}}</code></pre>`,
})
export class CodeBlock {
  @Input({ required: true }) code!: string;
  @Input({ required: true }) label!: string;
  message = signal("");
  last = signal("");
  timer?: number;
  async copy() {
    const text = this.code;
    this.last.set(text);
    try {
      await navigator.clipboard.writeText(text);
      this.message.set("Copied");
    } catch {
      this.message.set("Copy failed. Select the text and copy it manually.");
    }
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.message.set(""), 3000);
  }
  ngOnDestroy() {
    clearTimeout(this.timer);
  }
}
