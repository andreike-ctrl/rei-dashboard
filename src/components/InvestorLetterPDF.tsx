import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

export interface InvestorLetterData {
  date: string;
  recipient: string;
  subject: string;
  salutation: string;
  body: string;
  closing: string;
  signatory: string;
  includeConfidentialityNotice: boolean;
}

const C = {
  navy: "#0f2f57",
  text: "#172033",
  muted: "#6b7280",
  line: "#d9e0e8",
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 52,
    paddingBottom: 72,
    paddingHorizontal: 68,
    fontFamily: "Times-Roman",
    fontSize: 11,
    lineHeight: 1.46,
    color: C.text,
  },
  letterhead: {
    alignItems: "center",
    marginBottom: 34,
  },
  logo: {
    width: 118,
    objectFit: "contain",
  },
  metadata: {
    gap: 8,
    marginBottom: 18,
  },
  metadataRow: {
    flexDirection: "row",
  },
  metadataLabel: {
    width: 58,
    fontFamily: "Helvetica-Bold",
    color: C.navy,
    fontSize: 9,
    letterSpacing: 0.35,
  },
  metadataValue: {
    flex: 1,
    fontSize: 10.5,
  },
  salutation: {
    marginBottom: 12,
  },
  paragraph: {
    textAlign: "justify",
  },
  closing: {
    marginTop: 8,
    marginBottom: 18,
  },
  signatory: {
    fontFamily: "Times-Bold",
    color: C.navy,
  },
  footer: {
    position: "absolute",
    left: 68,
    right: 68,
    bottom: 24,
    paddingTop: 7,
    borderTopWidth: 0.7,
    borderTopColor: C.line,
    textAlign: "center",
    fontFamily: "Helvetica",
    fontSize: 6.5,
    lineHeight: 1.3,
    color: C.muted,
  },
  continuationBody: {
    paddingTop: 52,
  },
});

function formatLetterDate(value: string): string {
  if (!value) return "";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

type BodyBlock =
  | { type: "paragraph"; text: string }
  | { type: "spacer"; lines: number };

function isPageBreakMarker(line: string): boolean {
  const marker = line.trim().toUpperCase();
  return marker === "--- PAGE BREAK ---" || marker === "[[PAGE BREAK]]";
}

function bodyBlocks(body: string): BodyBlock[] {
  const blocks: BodyBlock[] = [];
  let paragraphLines: string[] = [];
  let blankLines = 0;

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    blocks.push({ type: "paragraph", text: paragraphLines.join("\n") });
    paragraphLines = [];
  };

  for (const line of body.replace(/\r\n/g, "\n").split("\n")) {
    if (line.trim() === "") {
      flushParagraph();
      if (blocks.length > 0) blankLines += 1;
      continue;
    }

    if (blankLines > 0) {
      blocks.push({ type: "spacer", lines: blankLines });
      blankLines = 0;
    }
    paragraphLines.push(line);
  }

  flushParagraph();
  return blocks;
}

function bodySections(body: string): BodyBlock[][] {
  const sections: string[] = [""];
  for (const line of body.replace(/\r\n/g, "\n").split("\n")) {
    if (isPageBreakMarker(line)) {
      sections.push("");
      continue;
    }
    const lastIndex = sections.length - 1;
    sections[lastIndex] += `${sections[lastIndex] ? "\n" : ""}${line}`;
  }
  return sections.map(bodyBlocks);
}

function LetterBody({ blocks }: { blocks: BodyBlock[] }) {
  return blocks.map((block, index) => {
    if (block.type === "spacer") {
      return <View key={`spacer-${index}`} style={{ height: block.lines * 10 }} />;
    }
    return (
      <Text key={`paragraph-${index}`} style={styles.paragraph}>
        {block.text}
      </Text>
    );
  });
}

function LetterFooter({ includeConfidentialityNotice }: { includeConfidentialityNotice: boolean }) {
  return (
    <>
      {includeConfidentialityNotice ? (
        <Text style={styles.footer}>
          This letter is confidential and intended solely for the named recipient. It may contain proprietary, non-public information. Please do not copy, forward, or distribute it without authorization.
        </Text>
      ) : null}
    </>
  );
}

export function InvestorLetterPDF({ data, logoSrc = "/vo2-logo.png" }: { data: InvestorLetterData; logoSrc?: string }) {
  const sections = bodySections(data.body);

  return (
    <Document
      title={data.subject || "Investor Letter"}
      author="VO2 Alternatives"
      subject={data.subject || "Investor communication"}
    >
      {sections.map((blocks, sectionIndex) => (
        <Page key={`section-${sectionIndex}`} size="LETTER" style={styles.page} wrap>
          {sectionIndex === 0 ? (
            <>
              <View style={styles.letterhead}>
                <Image src={logoSrc} style={styles.logo} />
              </View>
              <View style={styles.metadata}>
                <View style={styles.metadataRow}>
                  <Text style={styles.metadataLabel}>TO:</Text>
                  <Text style={styles.metadataValue}>{data.recipient}</Text>
                </View>
                <View style={styles.metadataRow}>
                  <Text style={styles.metadataLabel}>DATE:</Text>
                  <Text style={styles.metadataValue}>{formatLetterDate(data.date)}</Text>
                </View>
                <View style={styles.metadataRow}>
                  <Text style={styles.metadataLabel}>SUBJECT:</Text>
                  <Text style={styles.metadataValue}>{data.subject}</Text>
                </View>
              </View>
              <Text style={styles.salutation}>{data.salutation}</Text>
            </>
          ) : null}

          <View style={sectionIndex > 0 ? styles.continuationBody : undefined}>
            <LetterBody blocks={blocks} />

            {sectionIndex === sections.length - 1 ? (
              <View wrap={false}>
                <Text style={styles.closing}>{data.closing}</Text>
                <Text style={styles.signatory}>{data.signatory}</Text>
              </View>
            ) : null}
          </View>

          <LetterFooter includeConfidentialityNotice={data.includeConfidentialityNotice} />
        </Page>
      ))}
    </Document>
  );
}
