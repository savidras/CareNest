/** Help and support (62). */
import { useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronDown, ChevronUp, CircleHelp, Flag, MessageCircle, Phone } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { CareText } from "@/components/care-text";
import { EmergencyBar, Group, HeaderBar, Loading, Row, Screen, SectionTitle } from "@/components/kit";
import { useCareTeam } from "@/lib/support";

const c = theme.colors;

export default function Help() {
  const { t } = useTranslation();
  const router = useRouter();
  const { support, call } = useCareTeam();
  const [open, setOpen] = useState<number | null>(null);

  return (
    <Screen header={<HeaderBar title={t("profile.help")} />}>
      <EmergencyBar />
      {!support ? (
        <Loading />
      ) : (
        <>
          <Group>
            <Row
              first
              title={t("help.callCareTeam")}
              subtitle={support.hours}
              left={<Phone size={24} color={c.primary} strokeWidth={1.8} />}
              chevron={false}
              onPress={call}
            />
            <Row
              title={t("help.whatsapp")}
              subtitle={support.whatsappReply}
              left={<MessageCircle size={24} color={c.primary} strokeWidth={1.8} />}
              chevron={false}
              onPress={() => void Linking.openURL(`https://wa.me/${support.whatsappNumber.replace(/\D/g, "")}`)}
            />
            <Row
              title={t("visit.report")}
              left={<Flag size={24} color={c.error} strokeWidth={1.8} />}
              onPress={() => router.push("/report")}
            />
          </Group>
          <SectionTitle>{t("help.questions")}</SectionTitle>
          {support.faqs.map((faq, index) => (
            <View key={faq.q} style={styles.faq}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open === index }}
                onPress={() => setOpen(open === index ? null : index)}
                style={styles.faqHead}
              >
                <CircleHelp size={22} color={c.text} strokeWidth={1.8} />
                <CareText weight="semibold" style={styles.question}>
                  {faq.q}
                </CareText>
                {open === index ? <ChevronUp size={22} color={c.text} /> : <ChevronDown size={22} color={c.text} />}
              </Pressable>
              {open === index && <CareText style={styles.answer}>{faq.a}</CareText>}
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  faq: { paddingHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  faqHead: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 },
  question: { flex: 1, fontSize: 16, lineHeight: 22, color: c.text },
  answer: { fontSize: 15.5, lineHeight: 23, color: c.muted, paddingBottom: 16 },
});
