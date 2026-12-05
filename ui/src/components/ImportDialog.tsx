import { useRef, useState } from "react";
import { ClipboardPaste, FileText, Download } from "lucide-react";
import { setUi, useApp } from "../store";
import { importClipboard, importText } from "../store/actions";
import { useT } from "../i18n";
import { Dialog } from "./ui/Dialog";
import { Button, IconButton } from "./ui/Button";
import { Textarea } from "./ui/Input";

const SCHEMES = ["vless", "vmess", "trojan", "ss", "hysteria2", "socks", "https", "json"];

export function ImportDialog() {
  const t = useT();
  const open = useApp((s) => s.importOpen);
  const close = () => setUi({ importOpen: false });
  return (
    <Dialog open={open} onClose={close} title={t("import.title")}>
      {open && <ImportForm onDone={close} />}
    </Dialog>
  );
}

function ImportForm({ onDone }: { onDone: () => void }) {
  const t = useT();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"text" | "clip" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).length;

  const submit = async () => {
    setBusy("text");
    const ok = await importText(text);
    setBusy(null);
    if (ok) onDone();
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Textarea
          rows={7}
          data-autofocus
          aria-label={t("import.subtitle")}
          title={t("import.subtitle")}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("import.placeholder")}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void submit();
            }
          }}
        />
        {lines > 0 && <span className="tabular absolute right-4 bottom-3 text-[11px] text-ink-3">{lines}</span>}
      </div>
      <div className="flex flex-wrap gap-x-2 gap-y-0.5 px-1 text-[11px] text-ink-3" aria-label={t("import.supported")}>
        {SCHEMES.map((s) => (
          <span key={s}>{s}</span>
        ))}
      </div>
      <div className="flex items-center gap-1">
        <IconButton
          label={t("import.fromClipboard")}
          filled
          disabled={busy === "clip"}
          onClick={async () => {
            setBusy("clip");
            const ok = await importClipboard();
            setBusy(null);
            if (ok) onDone();
          }}
        >
          <ClipboardPaste />
        </IconButton>
        <IconButton label={t("import.fromFile")} filled onClick={() => fileRef.current?.click()}>
          <FileText />
        </IconButton>
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.json,.conf,.yaml,.yml,text/plain,application/json"
          multiple
          hidden
          onChange={async (e) => {
            const files = Array.from(e.target.files ?? []);
            const texts = await Promise.all(files.map((f) => f.text()));
            setText((prev) => [prev.trim(), ...texts].filter(Boolean).join("\n"));
            e.target.value = "";
          }}
        />
        <div className="flex-1" />
        <Button variant="primary" icon={<Download />} disabled={!text.trim()} loading={busy === "text"} onClick={submit}>
          {t("import.submit")}
        </Button>
      </div>
    </div>
  );
}
