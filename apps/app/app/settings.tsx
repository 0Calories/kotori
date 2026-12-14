import type { Language, Profile } from "@kotori/contracts"
import { useRouter } from "expo-router"
import { useState } from "react"
import { View } from "react-native"
import { apiUrl } from "../src/api/config.ts"
import { useHealth } from "../src/api/queries.ts"
import { DeleteAccount, SignInMethods } from "../src/components/AccountSettings.tsx"
import { Button } from "../src/components/Button.tsx"
import { Card } from "../src/components/Card.tsx"
import { ConfirmEmail } from "../src/components/ConfirmEmail.tsx"
import { Drawer } from "../src/components/Drawer.tsx"
import { Icon } from "../src/components/Icon.tsx"
import { LegalLinks } from "../src/components/LegalLinks.tsx"
import { Mascot } from "../src/components/Mascot.tsx"
import { Section } from "../src/components/Screen.tsx"
import { Segmented } from "../src/components/Segmented.tsx"
import { Skeleton, SkeletonGroup } from "../src/components/Skeleton.tsx"
import { Text } from "../src/components/Text.tsx"
import { FURIGANA_MODES, type FuriganaMode, readingPlacement } from "../src/lib/furigana.ts"
import { canHover } from "../src/lib/pointer.ts"
import { useFuriganaMode } from "../src/session/preferences.ts"
import { useSession } from "../src/session/SessionProvider.tsx"
import { useTheme, useThemeName } from "../src/theme/ThemeProvider.tsx"
import type { ThemeName } from "../src/theme/tokens.ts"

/** Who is signed in: the first thing in settings, so a learner with two accounts can tell which this is. */
const Identity = ({ profile }: { readonly profile: Profile }) => {
  const { color } = useTheme()
  const { t } = useSession()
  const name = profile.displayName ?? profile.email
  // Beside the address, wherever that is written: on its own line under a name, or as the name.
  const confirmed = profile.emailVerified ? (
    <View accessible accessibilityRole="image" accessibilityLabel={t.pending.confirmed}>
      <Icon name="check_circle" filled size={16} color={color.primaryDark} />
    </View>
  ) : null
  const line = { flexDirection: "row", alignItems: "center", gap: 5 } as const
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: color.primaryTint
        }}
      >
        <Text variant="heading" style={{ color: color.primaryDeep }}>
          {Array.from(name)[0]?.toUpperCase()}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={line}>
          <Text variant="strong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {name}
          </Text>
          {profile.displayName === null ? confirmed : null}
        </View>
        {profile.displayName === null ? null : (
          <View style={line}>
            <Text variant="small" color="textMuted" numberOfLines={1} style={{ flexShrink: 1 }}>
              {profile.email}
            </Text>
            {confirmed}
          </View>
        )}
      </View>
    </Card>
  )
}

const Feature = ({ label, on }: { readonly label: string; readonly on: boolean }) => {
  const { color } = useTheme()
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Icon
        name={on ? "check_circle" : "radio_button_unchecked"}
        filled={on}
        size={20}
        color={on ? color.primaryDark : color.textFaint}
      />
      <Text variant="small">{label}</Text>
    </View>
  )
}

/**
 * Which server the app talks to and which of its providers are set up. For development only:
 * learners have no use for the address or the providers' names.
 */
const ServerDiagnostics = () => {
  const theme = useTheme()
  const { t } = useSession()
  const health = useHealth()
  return (
    <Card style={{ gap: theme.space.sm }}>
      <Text variant="label" color="textMuted">
        {t.settings.server.toUpperCase()}
      </Text>
      <Text variant="caption" color="textMuted">
        {apiUrl}
      </Text>
      {health.data ? (
        <>
          <Feature label={`${t.tabs.check} · ${t.tabs.say} (Claude)`} on={health.data.features.coach} />
          <Feature label={`${t.nuance.formality} (Jev)`} on={health.data.features.formality} />
          <Feature label={`${t.common.listen} (ElevenLabs)`} on={health.data.features.audio} />
          <Text variant="caption" color="textFaint">
            JMDict · {health.data.dictionary.entries.toLocaleString()}
          </Text>
        </>
      ) : health.isPending ? (
        // The rows' own heights, so the card doesn't grow when the server answers.
        <SkeletonGroup style={{ gap: theme.space.sm }}>
          <Skeleton width="62%" height={20} />
          <Skeleton width="44%" height={20} />
          <Skeleton width="56%" height={20} />
          <Skeleton width="34%" height={17} />
        </SkeletonGroup>
      ) : null}
    </Card>
  )
}

export default function SettingsScreen() {
  const theme = useTheme()
  const router = useRouter()
  const { t, profile, updateProfile, signOut } = useSession()
  const [furigana, setFurigana, furiganaLoaded] = useFuriganaMode()
  // Without a pointer the hover mode is worked by tapping, and says so.
  const tap = (mode: FuriganaMode) => readingPlacement(mode, false).pinnable && !canHover
  const [themeName, setThemeName] = useThemeName()
  // Asked for only when settings opens unconfirmed; it then stays to say the address is confirmed.
  const [confirming] = useState(profile?.emailVerified === false)
  if (profile === null) return null

  return (
    <Drawer title={t.settings.title} onClosed={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
      <Identity profile={profile} />
      {confirming ? <ConfirmEmail /> : null}

      {profile.targetLanguage === "ja" ? (
        <Section title={t.settings.furigana}>
          <Card style={{ gap: theme.space.md }}>
            {furiganaLoaded ? (
              <>
                <Segmented<FuriganaMode>
                  value={furigana}
                  onChange={setFurigana}
                  options={FURIGANA_MODES.map((mode) => ({
                    value: mode,
                    label: tap(mode) ? t.settings.furiganaTap.label : t.settings.furiganaMode[mode]
                  }))}
                />
                <Text variant="small" color="textMuted">
                  {tap(furigana) ? t.settings.furiganaTap.hint : t.settings.furiganaHint[furigana]}
                </Text>
              </>
            ) : (
              // The stored choice is still being read; showing the default first would flash the wrong one.
              <SkeletonGroup style={{ gap: theme.space.md }}>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Skeleton width={84} height={36} />
                  <Skeleton width={84} height={36} />
                  <Skeleton width={56} height={36} />
                </View>
                <Skeleton width="70%" height={19} />
              </SkeletonGroup>
            )}
          </Card>
        </Section>
      ) : null}

      <Section title={t.settings.theme}>
        <Card>
          <Segmented<ThemeName>
            value={themeName}
            onChange={setThemeName}
            options={[
              { value: "sora", label: t.settings.sora },
              { value: "wakatake", label: t.settings.wakatake }
            ]}
          />
        </Card>
      </Section>

      <Section title={t.settings.account}>
        <Card style={{ gap: theme.space.md }}>
          <SignInMethods />
          <Button label={t.settings.signOut} variant="secondary" icon="logout" onPress={() => void signOut()} />
        </Card>
      </Section>

      <Section title={t.settings.about}>
        <Card style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <Mascot size={56} mood="happy" />
          <Text variant="small" color="textMuted" style={{ flex: 1 }}>
            {t.settings.aboutBody}
          </Text>
        </Card>
        <LegalLinks />
      </Section>

      {/* Switching which language is being learned is for trying the app both ways, not something a learner does. */}
      {__DEV__ || profile.role === "admin" ? (
        <Section title={t.settings.developer}>
          <Card style={{ gap: theme.space.md }}>
            <Text variant="label" color="textMuted">
              {t.settings.learning.toUpperCase()}
            </Text>
            <Segmented<Language>
              value={profile.targetLanguage}
              onChange={(target) => updateProfile({ nativeLanguage: target === "ja" ? "en" : "ja" })}
              options={[
                { value: "ja", label: t.settings.japanese },
                { value: "en", label: t.settings.english }
              ]}
            />
          </Card>
          {__DEV__ ? <ServerDiagnostics /> : null}
        </Section>
      ) : null}

      <DeleteAccount />
    </Drawer>
  )
}
