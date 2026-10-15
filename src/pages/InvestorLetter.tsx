import { useDeferredValue, useMemo, useRef, useState } from "react";
import { PDFDownloadLink, PDFViewer } from "@react-pdf/renderer";
import { Download, FilePlus2 } from "lucide-react";
import { InvestorLetterPDF, type InvestorLetterData } from "@/components/InvestorLetterPDF";

const SUBJECT_OPTIONS = [
  "Important Investment Update",
  "Notice to Investors",
  "Property Update",
  "Capital Event Update",
  "Administrative Notice",
  "Custom",
] as const;

const DEFAULT_BODY = `We are writing to provide an important update regarding your investment.

Paste the full letter text here. Use a blank line between paragraphs so the PDF preserves the intended spacing.`;

const PAGE_BREAK_MARKER = "--- PAGE BREAK ---";

function todayForInput(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function safeFilePart(value: string): string {
  return value
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 80);
}

export function InvestorLetter() {
  const [date, setDate] = useState(todayForInput);
  const [recipient, setRecipient] = useState("Investors");
  const [subjectOption, setSubjectOption] = useState<(typeof SUBJECT_OPTIONS)[number]>(SUBJECT_OPTIONS[0]);
  const [customSubject, setCustomSubject] = useState("");
  const [salutation, setSalutation] = useState("Dear Investors,");
  const [body, setBody] = useState(DEFAULT_BODY);
  const [closing, setClosing] = useState("Sincerely,");
  const [signatory, setSignatory] = useState("VO2 Alternatives");
  const [includeConfidentialityNotice, setIncludeConfidentialityNotice] = useState(true);
  const bodyInputRef = useRef<HTMLTextAreaElement>(null);

  function insertPageBreak() {
    const input = bodyInputRef.current;
    const start = input?.selectionStart ?? body.length;
    const end = input?.selectionEnd ?? start;
    const before = body.slice(0, start);
    const after = body.slice(end);
    const leadingBreaks = before.length > 0 && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const trailingBreaks = after.length > 0 && !after.startsWith("\n\n") ? (after.startsWith("\n") ? "\n" : "\n\n") : "";
    const insertion = `${leadingBreaks}${PAGE_BREAK_MARKER}${trailingBreaks}`;
    const cursorPosition = start + insertion.length;

    setBody(`${before}${insertion}${after}`);
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(cursorPosition, cursorPosition);
    });
  }

  const subject = subjectOption === "Custom" ? customSubject.trim() : subjectOption;
  const data = useMemo<InvestorLetterData>(
    () => ({ date, recipient, subject, salutation, body, closing, signatory, includeConfidentialityNotice }),
    [date, recipient, subject, salutation, body, closing, signatory, includeConfidentialityNotice]
  );
  const previewData = useDeferredValue(data);
  const isReady = Boolean(date && recipient.trim() && subject && body.trim() && signatory.trim());
  const fileName = `VO2 Letter - ${safeFilePart(subject || "Investor Update")} - ${date}.pdf`;

  return (
    <div className="flex flex-col gap-6">
      <div className="border border-border bg-background p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-foreground">Investor Letter Builder</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Create a formal, letterhead PDF for one-off or important investor communications.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1.5 lg:col-span-2">
            <label htmlFor="letter-recipient" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              To
            </label>
            <input
              id="letter-recipient"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              placeholder="e.g. Investors in Oak Street Apartments"
              className="h-9 w-full border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="letter-date" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Date
            </label>
            <input
              id="letter-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="h-9 w-full border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground opacity-0 select-none" aria-hidden="true">
              Download
            </label>
            {isReady ? (
              <PDFDownloadLink document={<InvestorLetterPDF data={data} />} fileName={fileName}>
                {({ loading }) => (
                  <button
                    type="button"
                    disabled={loading}
                    className="flex h-9 w-full items-center justify-center gap-2 bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
                  >
                    <Download className="h-4 w-4" />
                    {loading ? "Preparing…" : "Download PDF"}
                  </button>
                )}
              </PDFDownloadLink>
            ) : (
              <button type="button" disabled className="flex h-9 w-full items-center justify-center gap-2 bg-foreground px-4 text-sm font-semibold text-background opacity-30">
                <Download className="h-4 w-4" />
                Download PDF
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="letter-subject-option" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Subject
            </label>
            <select
              id="letter-subject-option"
              value={subjectOption}
              onChange={(event) => setSubjectOption(event.target.value as (typeof SUBJECT_OPTIONS)[number])}
              className="h-9 w-full border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {SUBJECT_OPTIONS.map((option) => <option key={option}>{option}</option>)}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="letter-custom-subject" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Custom subject {subjectOption !== "Custom" ? <span className="normal-case font-normal">(select Custom to use)</span> : null}
            </label>
            <input
              id="letter-custom-subject"
              value={customSubject}
              onChange={(event) => setCustomSubject(event.target.value)}
              disabled={subjectOption !== "Custom"}
              placeholder="Enter the letter subject"
              className="h-9 w-full border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-muted/40 disabled:text-muted-foreground"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-1.5">
          <label htmlFor="letter-salutation" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Salutation
          </label>
          <input
            id="letter-salutation"
            value={salutation}
            onChange={(event) => setSalutation(event.target.value)}
            className="h-9 w-full border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="mt-4 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="letter-body" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Letter text
            </label>
            <button
              type="button"
              onClick={insertPageBreak}
              className="flex items-center gap-1.5 border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/50"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              Insert page break
            </button>
          </div>
          <textarea
            ref={bodyInputRef}
            id="letter-body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={16}
            placeholder="Paste the letter text here. Separate paragraphs with a blank line."
            className="w-full resize-y border border-border bg-background px-3 py-2 text-sm leading-6 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <p className="text-xs text-muted-foreground">
            Blank lines are preserved. Use <span className="font-medium text-foreground">Insert page break</span> to force everything after the marker onto a new page.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="letter-closing" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Closing</label>
            <input id="letter-closing" value={closing} onChange={(event) => setClosing(event.target.value)} className="h-9 w-full border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="letter-signatory" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Signatory</label>
            <input id="letter-signatory" value={signatory} onChange={(event) => setSignatory(event.target.value)} className="h-9 w-full border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
        </div>

        <label className="mt-4 flex items-start gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={includeConfidentialityNotice}
            onChange={(event) => setIncludeConfidentialityNotice(event.target.checked)}
            className="mt-0.5 h-4 w-4 border-border text-blue-700 focus:ring-2 focus:ring-ring"
          />
          <span>
            Include confidentiality notice
            <span className="block text-xs text-muted-foreground">Printed in the footer on every page.</span>
          </span>
        </label>
      </div>

      <div className="overflow-hidden border border-border">
        {isReady ? (
          <PDFViewer width="100%" height={760} showToolbar={false} style={{ border: "none" }}>
            <InvestorLetterPDF data={previewData} />
          </PDFViewer>
        ) : (
          <div className="flex h-[760px] items-center justify-center bg-muted/20 px-6 text-center">
            <p className="text-sm text-muted-foreground">Complete the recipient, date, subject, letter text, and signatory to preview the letter.</p>
          </div>
        )}
      </div>
    </div>
  );
}
