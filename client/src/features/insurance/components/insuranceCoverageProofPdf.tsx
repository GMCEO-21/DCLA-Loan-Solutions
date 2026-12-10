import {
  Document,
  Image,
  Page,
  pdf,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import {
  DCLA_DOCUMENT_LOGO,
  DCLA_DOCUMENT_WATERMARK,
  DCLA_DOCUMENT_WATERMARK_OPACITY,
  DCLA_INSURANCE_ISSUER,
  DCLA_INSURANCE_PROGRAM_NAME,
} from "@components/export/dclaDocumentBrand";

const title = "Insurance coverage proof";
const styles = StyleSheet.create({
  page: {
    padding: 34,
    fontFamily: "Helvetica",
    color: "#171717",
  },
  card: {
    position: "relative",
    width: 378,
    minHeight: 196,
    borderWidth: 0.75,
    borderColor: "#303030",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  watermark: {
    position: "absolute",
    top: 67,
    left: 78,
    width: 220,
    color: "#000",
    opacity: DCLA_DOCUMENT_WATERMARK_OPACITY,
    fontSize: 58,
    fontWeight: "bold",
    textAlign: "center",
    transform: "rotate(45deg)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 0.75,
    borderBottomColor: "#444",
    paddingBottom: 8,
    marginBottom: 4,
  },
  logo: {
    width: 60,
    height: 45,
    objectFit: "contain",
    flexShrink: 0,
  },
  heading: {
    flex: 1,
    minWidth: 0,
  },
  issuer: {
    fontSize: 13,
    fontWeight: "bold",
    marginBottom: 3,
  },
  program: {
    fontSize: 9,
    marginBottom: 6,
  },
  title: {
    fontSize: 11,
    fontWeight: "bold",
  },
  row: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 5,
    fontSize: 10,
    lineHeight: 1.2,
  },
  divider: {
    borderBottomWidth: 0.5,
    borderBottomColor: "#888",
  },
  label: {
    width: 108,
    flexShrink: 0,
    fontWeight: "bold",
  },
  value: {
    flex: 1,
    minWidth: 0,
  },
});

export function generateInsuranceCoverageProofPdf(
  fields: ReadonlyArray<readonly [string, string]>,
): Promise<Blob> {
  return pdf(
    <Document title={title} author={DCLA_INSURANCE_ISSUER}>
      <Page size="A4" style={styles.page}>
        <View style={styles.card} wrap={false}>
          <Text style={styles.watermark}>{DCLA_DOCUMENT_WATERMARK}</Text>
          <View style={styles.header}>
            <Image src={DCLA_DOCUMENT_LOGO} style={styles.logo} />
            <View style={styles.heading}>
              <Text style={styles.issuer}>{DCLA_INSURANCE_ISSUER}</Text>
              <Text style={styles.program}>{DCLA_INSURANCE_PROGRAM_NAME}</Text>
              <Text style={styles.title}>{title}</Text>
            </View>
          </View>
          {fields.map(([label, value], index) => (
            <View
              key={label}
              style={
                index < fields.length - 1
                  ? [styles.row, styles.divider]
                  : styles.row
              }
            >
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.value}>{value}</Text>
            </View>
          ))}
        </View>
      </Page>
    </Document>,
  ).toBlob();
}
