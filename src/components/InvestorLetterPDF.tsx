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
    fontFamily: "Helvetica",
    fontSize: 10.5,
    lineHeight: 1.48,
    color: C.text,
  },
  letterhead: {
    alignItems: "center",
    marginBottom: 28,
  },
  logo: {
    width: 118,
    objectFit: "contain",
  },
  accent: {
    width: 150,
    height: 1.5,
    backgroundColor: C.navy,
    marginTop: 12,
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
  },
  salutation: {
    marginBottom: 12,
  },
  paragraph: {
    marginBottom: 10,
    textAlign: "justify",
  },
  closing: {
    marginTop: 8,
    marginBottom: 18,
  },
  signatory: {
    fontFamily: "Helvetica-Bold",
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
    fontSize: 6.5,
    lineHeight: 1.3,
    color: C.muted,
  },
  pageNumber: {
    position: "absolute",
    right: 26,
    bottom: 25,
    fontSize: 7,
    color: C.muted,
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

function paragraphs(body: string): string[] {
  return body
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\n/g, " ").trim())
    .filter(Boolean);
}

export function InvestorLetterPDF({ data, logoSrc = "/vo2-logo.png" }: { data: InvestorLetterData; logoSrc?: string }) {
  return (
    <Document
      title={data.subject || "Investor Letter"}
      author="VO2 Alternatives"
      subject={data.subject || "Investor communication"}
    >
      <Page size="LETTER" style={styles.page} wrap>
        <View style={styles.letterhead}>
          <Image src={logoSrc} style={styles.logo} />
          <View style={styles.accent} />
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

        {paragraphs(data.body).map((paragraph, index) => (
          <Text key={`${index}-${paragraph.slice(0, 20)}`} style={styles.paragraph}>
            {paragraph}
          </Text>
        ))}

        <View wrap={false}>
          <Text style={styles.closing}>{data.closing}</Text>
          <Text style={styles.signatory}>{data.signatory}</Text>
        </View>

        {data.includeConfidentialityNotice ? (
          <Text style={styles.footer} fixed>
            This letter is confidential and intended solely for the named recipient. It may contain proprietary, non-public information. Please do not copy, forward, or distribute it without authorization.
          </Text>
        ) : null}

        <Text
          style={styles.pageNumber}
          render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`}
          fixed
        />
      </Page>
    </Document>
  );
}
