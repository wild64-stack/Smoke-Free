import { Linking, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { HeroCard } from '@/components/HeroCard';
import { Screen } from '@/components/Screen';

export default function CessationSupportScreen() {
  return (
    <Screen>
      <HeroCard>
        <AppText variant="caption" color="heroAccent" style={styles.eyebrow}>
          EVIDENCE-INFORMED SUPPORT
        </AppText>
        <AppText variant="heading" color="heroText">
          You don&apos;t have to quit alone
        </AppText>
        <AppText color="heroTextMuted">
          Research consistently shows that combining behavioural support with professional
          healthcare guidance increases the chances of quitting for good.
        </AppText>
      </HeroCard>

      <Card>
        <AppText variant="heading">Professional support in Nigeria</AppText>
        <AppText color="textMuted">
          • Speak with a licensed doctor, family physician, or pharmacist at a primary healthcare
          centre or teaching hospital for personalised cessation advice.
        </AppText>
        <AppText color="textMuted">
          • Ask your healthcare provider about local tobacco cessation clinics or counselling
          programmes available in your state.
        </AppText>
        <AppText color="textMuted">
          • The World Health Organization (WHO) also provides free evidence-based quitting guides
          online.
        </AppText>
        <Button
          label="Open WHO Quit Tobacco Guide"
          variant="secondary"
          icon="open-outline"
          onPress={() => {
            Linking.openURL('https://www.who.int/campaigns/world-no-tobacco-day/2021/quitting-toolkit').catch(
              () => {}
            );
          }}
        />
      </Card>

      <Card>
        <AppText variant="heading">About Nicotine Replacement Therapy (NRT)</AppText>
        <AppText color="textMuted">
          Nicotine Replacement Therapy supplies small, controlled amounts of nicotine without the
          harmful smoke and tar of cigarettes, which can help ease withdrawal symptoms while you
          break smoking routines.
        </AppText>
        <AppText color="textMuted">
          Common forms include nicotine patches, gum, lozenges, inhalers, and mouth sprays. Some
          people use a steady-release form (such as a patch) alongside a fast-acting option under
          clinical guidance.
        </AppText>
      </Card>

      <Card variant="coral">
        <AppText variant="label" color="onCoralSoft">
          Important medical safety note
        </AppText>
        <AppText variant="caption" color="onCoralSoft">
          SmokeFree provides general educational information only and does not prescribe
          medications or dosages. Always consult a qualified doctor or pharmacist before starting
          NRT or any cessation medication, especially if you are pregnant, breastfeeding, under 18,
          or have cardiovascular or other medical conditions.
        </AppText>
      </Card>

      <Card variant="tinted">
        <AppText variant="label" color="onPrimarySoft">
          About gradual reduction vs quitting completely
        </AppText>
        <AppText variant="caption" color="onPrimarySoft">
          Cutting down your daily cigarettes can build confidence and lower immediate exposure,
          making it a helpful stepping stone. However, gradual reduction is not medically
          equivalent to quitting — stopping smoking completely delivers the largest long-term
          health benefits.
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    letterSpacing: 1.1,
  },
});
